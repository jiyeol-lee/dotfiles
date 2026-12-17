import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { createEffect, onCleanup } from "solid-js";
import { createStore } from "solid-js/store";
import { checkStatus, pullRef, reviewStatus, type PullChange } from "./rules";

const run = promisify(execFile);
export type State = "open" | "draft" | "merged" | "closed" | "unknown";
export type Pull = {
  ref: string;
  state: State;
  loading?: boolean;
  title?: string;
  url?: string;
  review?: ReturnType<typeof reviewStatus>;
  checks?: ReturnType<typeof checkStatus>;
};
type Target = { ref: string; directory: string };

function key({ ref, directory }: Target) {
  const pr = pullRef(ref);
  return pr ? JSON.stringify([pr.repo ?? directory, pr.number]) : ref;
}

function pullState(state: string, draft: boolean): State {
  if (state === "OPEN") return draft ? "draft" : "open";
  if (state === "MERGED") return "merged";
  if (state === "CLOSED") return "closed";
  return "unknown";
}

async function lookup({ ref, directory }: Target, details: boolean, signal: AbortSignal): Promise<Pull> {
  const pr = pullRef(ref);
  if (!pr) return { ref, state: "unknown" };
  const { repo, number } = pr;
  const fields = details ? "state,isDraft,title,url,reviewDecision,statusCheckRollup" : "state,isDraft";
  const args = ["pr", "view", number, "--json", fields];
  if (repo) args.push("--repo", repo);
  try {
    const { stdout } = await run("gh", args, {
      cwd: repo ? undefined : directory,
      env: { ...process.env, GH_PROMPT_DISABLED: "1" },
      timeout: 15000,
      signal,
    });
    const data = JSON.parse(stdout);
    const state = pullState(data.state, data.isDraft);
    if (!details) return { ref, state };
    return {
      ref,
      state,
      title: data.title,
      url: data.url,
      review: reviewStatus(data.reviewDecision),
      checks: checkStatus(data.statusCheckRollup),
    };
  } catch {
    return { ref, state: "unknown" };
  }
}

async function identityField(cwd: string, args: string[], field: string) {
  try {
    const { stdout } = await run("gh", [...args, "--json", field, "--jq", `.${field}`], {
      cwd,
      env: { ...process.env, GH_PROMPT_DISABLED: "1" },
      timeout: 15000,
    });
    return stdout.trim().toLowerCase();
  } catch {
    return undefined;
  }
}

async function identify(change: PullChange, cwd: string) {
  if (change.number) {
    const repo = change.repo ?? (await identityField(cwd, ["repo", "view"], "nameWithOwner"));
    return { repo, number: change.number };
  }
  const args = ["pr", "view"];
  if (change.branch) args.push(change.branch);
  if (change.repo) args.push("--repo", change.repo);
  const url = await identityField(cwd, args, "url");
  return url ? pullRef(url) : undefined;
}

type Request = { target: Target; interval: number; view?: string };
type Job = Request & { last: number; detailsDue: boolean; refresh?: boolean; pending?: AbortController };

type Options = {
  ids: () => string[];
  targets: (id: string) => Target[];
  current: () => string | undefined;
  snoozed: (id: string) => boolean;
  inspecting: () => boolean;
};

export function pullRequests(options: Options, fetchPull = lookup) {
  const [states, setState] = createStore<Record<string, State | undefined>>({});
  const [details, setDetails] = createStore<Record<string, Pull | undefined>>({});
  const jobs = new Map<string, Job>();
  let timer: ReturnType<typeof setTimeout>;
  let active = 0;

  function load() {
    clearTimeout(timer);
    const now = Date.now();
    let next = Infinity;
    const priority = (job: Job) => Number(job.detailsDue || !!job.refresh);
    const queue = [...jobs].sort(([, a], [, b]) => priority(b) - priority(a) || a.last - b.last);
    for (const [id, job] of queue) {
      if (active >= 3) return;
      if (job.pending) continue;
      const due = job.last + job.interval;
      if (!job.detailsDue && !job.refresh && due > now) {
        next = Math.min(next, due);
        continue;
      }
      const controller = new AbortController();
      job.pending = controller;
      const full = job.detailsDue;
      job.detailsDue = false;
      job.refresh = false;
      active++;
      void fetchPull(job.target, full, controller.signal).then((pull) => {
        active--;
        if (!controller.signal.aborted) {
          job.pending = undefined;
          job.last = now;
          if (!job.refresh && (!full || pull.state !== "unknown")) setState(id, pull.state);
          if (full) setDetails(id, pull);
        }
        load();
      });
    }
    if (Number.isFinite(next)) timer = setTimeout(load, next - now);
  }

  createEffect(() => {
    const requests = new Map<string, Request>();
    const current = options.current();
    for (const session of options.ids()) {
      const focused = current === session;
      const interval = (focused ? 1 : options.snoozed(session) ? 10 : 5) * 60_000;
      for (const target of options.targets(session)) {
        const id = key(target);
        if ((requests.get(id)?.interval ?? Infinity) > interval) {
          requests.set(id, { target, interval, view: focused && options.inspecting() ? session : undefined });
        }
      }
    }
    for (const [id, job] of jobs) {
      if (requests.has(id)) continue;
      job.pending?.abort();
      jobs.delete(id);
      setState(id, undefined);
      setDetails(id, undefined);
    }
    for (const [id, request] of requests) {
      const job = jobs.get(id);
      if (!job) {
        jobs.set(id, { ...request, last: -Infinity, detailsDue: !!request.view });
        continue;
      }
      if (job.view !== request.view) {
        job.pending?.abort();
        job.pending = undefined;
        job.detailsDue = !!request.view;
        setDetails(id, undefined);
      }
      Object.assign(job, request);
    }
    load();
  });

  onCleanup(() => {
    clearTimeout(timer);
    for (const job of jobs.values()) job.pending?.abort();
    jobs.clear();
  });

  async function refresh(session: string, change: PullChange, directory?: string) {
    if (options.current() !== session || !options.ids().includes(session)) return;
    const targets = options.targets(session);
    if (!targets.length) return;
    if (change.number && !targets.some(({ ref }) => pullRef(ref)?.number === change.number)) return;
    const cwd = resolve(targets[0].directory, directory ?? ".");
    const changed = await identify(change, cwd);
    if (!changed?.repo) return;
    let localRepo: string | undefined;
    if (targets.some(({ ref }) => /^#?\d+$/.test(ref) && pullRef(ref)?.number === changed.number)) {
      localRepo = change.number && !change.repo && cwd === targets[0].directory
        ? changed.repo
        : await identityField(targets[0].directory, ["repo", "view"], "nameWithOwner");
    }
    if (options.current() !== session || !options.ids().includes(session)) return;
    for (const target of options.targets(session)) {
      const pr = pullRef(target.ref);
      if (!pr || pr.number !== changed.number || (pr.repo ?? localRepo) !== changed.repo) continue;
      const job = jobs.get(key(target));
      if (!job) continue;
      job.refresh = true;
      if (!job.view || details[key(target)]) {
        job.pending?.abort();
        job.pending = undefined;
      }
    }
    load();
  }

  return {
    refresh,
    list: (id: string): Pull[] =>
      options.targets(id).map((target) => {
        const k = key(target);
        return {
          ref: target.ref,
          loading: !details[k],
          ...details[k],
          state: states[k] ?? "unknown",
        };
      }),
  };
}
