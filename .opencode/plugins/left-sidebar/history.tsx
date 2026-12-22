import type { Plugin } from "@opencode/plugin/tui";
import { createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { createStore } from "solid-js/store";

type Session = NonNullable<ReturnType<Plugin.Context["data"]["session"]["get"]>>;
type InputIndex = Record<string, { updated: number; input: number }>;

export function sessionHistory(ctx: Plugin.Context) {
  const { session } = ctx.data;
  const [history, setHistory] = createSignal(new Map<string, Session>());
  const [inputTime, setInputTime] = createStore<Record<string, number>>({});
  const [index, saveIndex] = ctx.storage.store<InputIndex>("last-input", { initial: {} });
  const deleted = new Set<string>();
  let disposed = false;
  onCleanup(() => {
    disposed = true;
  });

  const recordInput = (id: string, time: number) =>
    setInputTime(id, (previous) => Math.max(previous ?? 0, time));
  onCleanup(
    ctx.data.on("session.inbox.enqueued", ({ created, data }) => {
      if (data.item.type === "user") recordInput(data.sessionID, created);
    }),
  );
  onCleanup(
    ctx.data.on("session.shell.started", ({ data }) => {
      recordInput(data.sessionID, data.shell.time.started);
    }),
  );

  const [runStart, setRunStart] = createStore<Record<string, number>>({});
  onCleanup(
    ctx.data.on("session.execution.started", ({ created, data }) => {
      setRunStart(data.sessionID, created);
    }),
  );

  async function loadInputTimes(sessions: Map<string, Session>) {
    const latest = async (sessionID: string, type: "user" | "shell") => {
      const query = { sessionID, type, order: "desc" as const, limit: 1 };
      const page = await ctx.client.message.list(query);
      return page.data[0]?.time.created ?? 0;
    };
    const queue = [...sessions.values()]
      .filter(({ id, time }) => index[id]?.updated !== time.updated)
      .values();
    const times: InputIndex = {};
    let incomplete = false;
    async function worker() {
      for (const { id, time } of queue) {
        if (disposed) return;
        try {
          const [user, shell] = await Promise.all([latest(id, "user"), latest(id, "shell")]);
          times[id] = { updated: time.updated, input: Math.max(user, shell) };
        } catch {
          if (!deleted.has(id)) incomplete = true;
        }
      }
    }
    await Promise.all(Array.from({ length: 3 }, worker));
    if (disposed) return;
    if (incomplete)
      ctx.ui.toast.show({ message: "Some sessions could not be sorted by latest input", variant: "warning" });
    if (!Object.keys(times).length) return;
    await saveIndex((draft) => {
      for (const [id, item] of Object.entries(times)) {
        if (!deleted.has(id) && !(draft[id]?.updated > item.updated)) draft[id] = item;
      }
    }).catch(() => {
      if (!disposed) for (const [id, item] of Object.entries(times)) recordInput(id, item.input);
    });
  }

  const running = new Set<string>();
  createEffect(() => {
    const active = session.list().filter((info) => session.status(info.id) === "running");
    for (const { id } of active) {
      if (running.has(id)) continue;
      void Promise.allSettled([session.permission.sync(id), session.form.sync(id), session.pending.sync(id)]);
    }
    running.clear();
    for (const { id } of active) running.add(id);
  });

  onMount(async () => {
    const sessions = new Map<string, Session>();
    let cursor: string | undefined;
    try {
      do {
        const query = cursor
          ? { cursor, limit: 100 }
          : { parentID: null, archived: false, order: "desc" as const, limit: 100 };
        const page = await ctx.client.session.list(query);
        if (disposed) return;
        for (const info of page.data) {
          if (!deleted.has(info.id)) sessions.set(info.id, info);
        }
        cursor = page.cursor.next ?? undefined;
      } while (cursor);
    } catch {
      if (!disposed)
        ctx.ui.toast.show({ message: "Could not load the full session history", variant: "warning" });
    }
    if (disposed) return;
    setHistory(sessions);
    await loadInputTimes(sessions);
  });

  onCleanup(
    ctx.data.on("session.deleted", ({ data }) => {
      deleted.add(data.sessionID);
      setHistory((previous) => {
        const next = new Map(previous);
        next.delete(data.sessionID);
        return next;
      });
    }),
  );
  const changes = new Set(["session.renamed", "session.moved", "session.archived", "session.unarchived"]);
  onCleanup(
    ctx.data.listen(({ details }) => {
      if (!changes.has(details.type) || !("sessionID" in details.data)) return;
      const id = details.data.sessionID;
      if (!id || session.get(id)) return;
      void session.sync(id).catch(() => {
        if (!deleted.has(id)) ctx.ui.toast.show({ message: "Could not refresh session", variant: "warning" });
      });
    }),
  );

  const get = (id: string) => session.get(id) ?? history().get(id);
  const lastInput = (id: string) => Math.max(inputTime[id] ?? 0, index[id]?.input ?? 0);
  const ids = createMemo(() => {
    const all = new Map(history());
    for (const info of session.list()) all.set(info.id, info);
    return [...all.values()]
      .filter((info) => !info.parentID && !info.time.archived && !deleted.has(info.id))
      .sort((a, b) => lastInput(b.id) - lastInput(a.id) || b.time.created - a.time.created)
      .map((info) => info.id);
  });
  const inactiveSince = (id: string) => {
    const time = get(id)?.time;
    return Math.max(lastInput(id), time?.idle ?? 0, time?.created ?? 0);
  };
  const runningSince = (id: string) => {
    const started = runStart[id] ?? 0;
    return started > (get(id)?.time.idle ?? 0) ? started : inactiveSince(id);
  };
  return { ids, get, inactiveSince, runningSince };
}
