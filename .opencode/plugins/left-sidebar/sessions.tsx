import { execFile } from "node:child_process";
import type { Plugin } from "@opencode/plugin/tui";
import { createEffect, createMemo, createSignal, on, onCleanup } from "solid-js";
import { watchPullCommands } from "./commands";
import { Groups } from "./groups";
import { sessionHistory } from "./history";
import { pullRequests } from "./monitor";
import { PullDialog } from "./pulls";
import { customTime, morning, wakeExpired, type Preference, type Status } from "./rules";

export function Sessions({ ctx }: { ctx: Plugin.Context }) {
  const history = sessionHistory(ctx);
  const [prefs, save] = ctx.storage.store<Record<string, Preference>>("sessions", { initial: {} });
  const { router, dialog, toast } = ctx.ui;
  const current = createMemo(() => {
    const route = router.current();
    if (route.type === "session") return ctx.data.session.root(route.sessionID);
  });
  const normal = createMemo(() => history.ids().filter((id) => !prefs[id]?.status));
  const snoozed = createMemo(() =>
    history
      .ids()
      .filter((id) => prefs[id]?.status === "snooze")
      .reverse(),
  );
  const monitored = createMemo(() => [...normal(), ...snoozed()]);
  const [inspecting, setInspecting] = createSignal(false);
  const pulls = pullRequests({
    ids: monitored,
    current,
    inspecting,
    snoozed: (id) => prefs[id]?.status === "snooze",
    targets: (id) => {
      const directory = history.get(id)?.location.directory;
      if (!directory) return [];
      return (prefs[id]?.prs ?? []).map((ref) => ({ ref, directory }));
    },
  });

  function saveError() {
    toast.show({ message: "Could not save sidebar settings", variant: "error" });
  }

  function addPull(id: string, url: string) {
    if (prefs[id]?.prs.includes(url)) return;
    void save((draft) => {
      const entry = (draft[id] ??= { status: "", prs: [] });
      if (!entry.prs.includes(url)) entry.prs.push(url);
    }).catch(saveError);
  }
  watchPullCommands(ctx, addPull, pulls.refresh);

  function statusEditor(id: string) {
    const previous = prefs[id]?.status ?? "";
    const until = prefs[id]?.snoozeUntil;
    return async (status: Status, snoozeUntil?: number) => {
      let changed = false;
      return save((draft) => {
        const entry = (draft[id] ??= { status: "", prs: [] });
        if ((entry.status ?? "") !== previous || entry.snoozeUntil !== until) {
          toast.show({
            message: "Session status changed in another window. Please try again.",
            variant: "warning",
          });
          return;
        }
        entry.status = status;
        if (snoozeUntil !== undefined) entry.snoozeUntil = snoozeUntil;
        else delete entry.snoozeUntil;
        changed = true;
      }).then(
        () => changed,
        () => {
          saveError();
          return false;
        },
      );
    };
  }

  createEffect(
    on(
      current,
      (id) => {
        if (id && prefs[id]?.status === "settle") void statusEditor(id)("");
      },
      { defer: true },
    ),
  );

  createEffect(() => {
    let next = Infinity;
    for (const entry of Object.values(prefs)) {
      if (entry.status === "snooze" && entry.snoozeUntil !== undefined)
        next = Math.min(next, entry.snoozeUntil);
    }
    if (!Number.isFinite(next)) return;
    let timer: ReturnType<typeof setTimeout>;
    let disposed = false;
    function schedule() {
      const remaining = next - Date.now();
      if (remaining > 0) {
        timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
        return;
      }
      void save((draft) => wakeExpired(draft, Date.now())).catch(() => {
        if (disposed) return;
        saveError();
        timer = setTimeout(schedule, 60_000);
      });
    }
    schedule();
    onCleanup(() => {
      disposed = true;
      clearTimeout(timer);
    });
  });

  async function settle() {
    const id = current();
    if (!id) return;
    if ((await statusEditor(id)("settle")) && current() === id) {
      const next = monitored().find((other) => other !== id);
      router.navigate(next ? { type: "session", sessionID: next } : { type: "home" });
    }
  }

  async function snooze() {
    const id = current();
    if (!id) return;
    const apply = statusEditor(id);
    const until = prefs[id]?.snoozeUntil;
    const choice = await dialog.select({
      title: until ? `Snoozed until ${new Date(until).toLocaleString()}` : "Snooze session",
      options: [
        { title: "Tomorrow at 8:00 AM", value: "tomorrow" },
        { title: "Next Monday at 8:00 AM", value: "monday" },
        { title: "Custom date and time", value: "custom" },
        { title: "Reset snooze", value: "reset" },
      ],
    });
    if (!choice) return;
    if (choice === "reset") {
      await apply("");
      return;
    }
    if (choice === "tomorrow" || choice === "monday") {
      await apply("snooze", morning(choice, new Date()));
      return;
    }
    const input = await dialog.prompt({
      title: "Snooze until",
      description: "Local date and time, using a 24-hour clock",
      placeholder: "YYYY-MM-DD HH:mm",
    });
    if (input === undefined) return;
    const time = customTime(input, new Date());
    if (!time) {
      toast.show({ message: "Enter a future date in YYYY-MM-DD HH:mm format", variant: "warning" });
      return;
    }
    await apply("snooze", time);
  }

  function openPull(url: string) {
    execFile("gh", ["pr", "view", url, "--web"], (error) => {
      if (error) toast.show({ message: "Could not open pull request in browser", variant: "error" });
    });
  }

  function showPulls() {
    const focused = () => {
      const id = current();
      return id ? { id, title: history.get(id)?.title || "New session", pulls: pulls.list(id) } : undefined;
    };
    dialog.show(
      () => <PullDialog ctx={ctx} session={focused()} onOpen={openPull} />,
      () => setInspecting(false),
    );
    setInspecting(true);
    const options = { size: "large", centered: true } as const;
    dialog.set(options);
  }

  ctx.keymap.layer(() => ({
    mode: "global",
    commands: [
      {
        id: "left-sidebar.settle",
        title: "Settle session",
        bind: "<leader>d",
        slash: { name: "settle" },
        palette: true,
        enabled: !!current(),
        run: settle,
      },
      {
        id: "left-sidebar.snooze",
        title: "Snooze or wake session",
        bind: "<leader>z",
        enabled: !!current(),
        run: snooze,
      },
      {
        id: "left-sidebar.pulls",
        title: "Show pull requests",
        bind: "<leader>p",
        palette: true,
        run: showPulls,
      },
    ],
  }));
  return (
    <Groups
      ctx={ctx}
      history={history}
      current={current}
      normal={normal}
      snoozed={snoozed}
      wakeAt={(id) => prefs[id]?.snoozeUntil}
      pulls={pulls.list}
    />
  );
}
