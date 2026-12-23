import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "@opencode/plugin/tui";
import { parseColor } from "@opentui/core";
import { testRender, useRenderer, type JSX } from "@opentui/solid";
import { createSignal } from "solid-js";
import type { Pull } from "../plugins/left-sidebar/monitor";
import { PullDialog } from "../plugins/left-sidebar/pulls";
import type { Preference } from "../plugins/left-sidebar/rules";
import { Sessions } from "../plugins/left-sidebar/sessions";

const theme = {
  text: {
    base: "white",
    muted: "gray",
    feedback: { success: { base: "#00ff00" }, info: { base: "#3366ff" } },
  },
  background: { raised: { base: "black", high: "gray", max: "blue" } },
  hue: { interactive: { 200: "blue" }, accent: { 200: "yellow" } },
  border: { base: "gray" },
};

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const idleFor = [5 * minute, 3 * hour, 2 * day, 9 * day];
const usedModels: Record<string, { id: string; providerID: string; variant?: string }> = {
  Named: { id: "gpt-6.3-astra-fast", providerID: "openai", variant: "high" },
  Unlisted: { id: "unlisted-model", providerID: "other" },
};
const knownModels = [
  { id: "gpt-6.3-astra", modelID: "gpt-6.3-astra", providerID: "openai", name: "GPT-6.3 Astra" },
  { id: "gpt-6.3-astra-fast", modelID: "gpt-6.3-astra", providerID: "openai", name: "GPT-6.3 Astra Fast" },
];

type Shell = { metadata: { sessionID?: string }; status: string; time: { started: number } };

async function sidebar(
  height: number,
  titles = ["First", "Second", "Third", "Later"],
  alreadyRunning: string[] = [],
  existingShells: Shell[] = [],
) {
  const started = Date.now();
  const [running, setRunning] = createSignal(alreadyRunning);
  const [shells, setShells] = createSignal<Shell[]>([]);
  const handlers: Record<string, (event: unknown) => void> = {};
  const startRun = (sessionID: string, created: number) => {
    setRunning((ids) => [...ids, sessionID]);
    handlers["session.execution.started"]({ created, data: { sessionID } });
  };
  const items = titles.map((id, index) => {
    const idle = started - (idleFor[index] ?? 0);
    return {
      id,
      title: id,
      model: usedModels[id],
      location: { directory: "/project" },
      time: { created: titles.length - index, idle, viewed: id === "Unread" ? undefined : idle },
    };
  });
  const [route, navigate] = createSignal({ type: "session", sessionID: "First" });
  const [modal, setModal] = createSignal<() => JSX.Element>();
  const show = (render: () => JSX.Element) => setModal(() => render);
  const layers: Parameters<Plugin.Context["keymap"]["layer"]>[0][] = [];
  const command = (bind: string) =>
    layers.flatMap((layer) => layer().commands ?? []).find((item) => item.bind === bind);
  const empty = { list: () => [], sync: async () => {} };
  const sessions: Record<string, Preference> = {
    First: { status: "", prs: ["first-ref"] },
    Second: { status: "", prs: ["second-ref"] },
    Later: { status: "snooze", snoozeUntil: started + 2 * hour + 30 * minute, prs: [] },
  };
  const ctx = {
    data: {
      shell: {
        list: ({ directory }: { directory: string }) => (directory === "/project" ? shells() : []),
        sync: async ({ directory }: { directory: string }) => {
          if (directory === "/project") setShells(existingShells);
        },
      },
      session: {
        list: () => items,
        get: (id: string) => items.find((item) => item.id === id),
        root: (id: string) => id,
        family: (id: string) => (id === "Parent" ? ["Child"] : []),
        status: (id: string) => (running().includes(id) ? "running" : "idle"),
        form: empty,
        permission: { ...empty, list: (id: string) => (id === "Asking" ? [{}] : []) },
        pending: empty,
      },
      location: { model: { list: () => knownModels } },
      on: (type: string, handler: (event: unknown) => void) => {
        handlers[type] = handler;
        return () => {};
      },
      listen: () => () => {},
    },
    client: { session: { list: async () => ({ data: [], cursor: {} }) } },
    storage: {
      store: (key: string) =>
        key === "sessions"
          ? [sessions, async (update: (draft: typeof sessions) => void) => update(sessions)]
          : [{}],
    },
    keymap: { layer: (layer: (typeof layers)[number]) => layers.push(layer) },
    ui: {
      router: { current: route, navigate },
      dialog: {
        show,
        set: () => {},
        select: ({ title }: { title: string }) => {
          show(() => <text>{title}</text>);
        },
      },
    },
    theme,
  } as unknown as Plugin.Context;
  const screen = await testRender(
    () => (
      <box backgroundColor="black">
        <Sessions ctx={{ ...ctx, renderer: useRenderer() }} />
        {modal() && (
          <box position="absolute" top={0} width="100%" zIndex={1} backgroundColor="black">
            {modal()?.()}
          </box>
        )}
      </box>
    ),
    { width: 48, height },
  );
  await screen.flush();
  return { ...screen, command, route, sessions, startRun, setShells, setRunning };
}

test("session borders sit outside the highlight with no extra blank line between cards", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  const { lines } = ui.captureSpans();
  const title = lines[2].spans.find((span) => span.text.includes("First"))!;
  const border = lines[0].spans[0].bg;
  assert.ok(!title.bg.equals(border));
  assert.ok(lines[2].spans[0].bg.equals(border));
  assert.ok(lines[4].spans[0].bg.equals(border));
  assert.match(ui.captureCharFrame(), /└─+┘ *\n┌─+┐ *\n│ 2 .*│ *\n│ Second/);
});

test("a card's first row holds its number with idle time at the right edge", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 +5m │ *\n│ First +│ *\n│ project/);
  assert.match(frame, /│ 2 +3h │ *\n│ Second +│/);
  assert.match(frame, /│ 3 +2d │ *\n│ Third +│/);
});

test("a card names its session's model beside the number, without the variant", async (t) => {
  const ui = await sidebar(24, ["Named", "Unlisted"]);
  t.after(() => ui.renderer.destroy());
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 GPT-6\.3 Astra Fast +5m │ *\n│ Named/);
  assert.match(frame, /│ 2 unlisted-model +3h │ *\n│ Unlisted/);
  assert.doesNotMatch(frame, /high/);
  ui.resize(24, 24);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 GPT-6\.3 Astra… +5m │ *\n│ Named/);
});

test("a status icon sits just left of the timer and its icon", async (t) => {
  const ui = await sidebar(24, ["Asking", "Unread"]);
  t.after(() => ui.renderer.destroy());
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 +! \u{f070e} 5m │ *\n│ Asking/u);
  assert.match(frame, /│ 2 +• 3h │ *\n│ Unread/);
});

test("a snoozed session shows a clock with the time left until it wakes", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /│ 4 +\u{f0150} 2h │ *\n│ Later +│/u);
});

test("a running session shows a runner with the time since the run began", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  t.after(() => t.mock.timers.reset());
  const ui = await sidebar(24, ["Waiting", "Idle"]);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /│ 1 +5m │ *\n│ Waiting/);
  ui.startRun("Waiting", Date.now());
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +\u{f070e} 0s │ *\n│ Waiting/u);
  t.mock.timers.tick(42_000);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +\u{f070e} 42s │ *\n│ Waiting/u);
  t.mock.timers.tick(2 * minute - 42_000);
  await ui.flush();
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 +\u{f070e} 2m │ *\n│ Waiting/u);
  assert.match(frame, /│ 2 +3h │ *\n│ Idle/);
});

test("an idle session shows its oldest running shell, including shells started before opening the sidebar", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  t.after(() => t.mock.timers.reset());
  const shell = (age: number): Shell => ({
    metadata: { sessionID: "First" },
    status: "running",
    time: { started: Date.now() - age },
  });
  const older = shell(44 * minute);
  const newer = shell(38_000);
  const ui = await sidebar(24, ["First", "Second"], [], [newer, older]);
  t.after(() => ui.renderer.destroy());
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 +\uf489 44m │ *\n│ First/);
  assert.match(frame, /│ 2 +3h │ *\n│ Second/);
  const timer = ui.captureSpans().lines[1].spans.find((span) => span.text.includes("\uf489 44m"));
  assert.ok(timer?.fg.equals(parseColor(theme.text.feedback.success.base)));
  ui.setShells([{ ...older, status: "exited" }, newer]);
  t.mock.timers.tick(1000);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +\uf489 39s │/);
  ui.setShells([]);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +5m │/);
});

test("shell timers yield to the runner and restore idle and snooze timers on exit", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  t.after(() => t.mock.timers.reset());
  const ui = await sidebar(24, ["Parent", "Later"], ["Parent"]);
  t.after(() => ui.renderer.destroy());
  const shell = { status: "running", time: { started: Date.now() - 7 * minute } };
  ui.setShells(["Child", "Later"].map((sessionID) => ({ ...shell, metadata: { sessionID } })));
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +\u{f070e} 5m │/u);
  assert.match(ui.captureCharFrame(), /│ 2 +\uf489 7m │/);
  ui.setRunning([]);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +\uf489 7m │/);
  ui.setShells([]);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +5m │/);
  assert.match(ui.captureCharFrame(), /│ 2 +\u{f0150} 2h │/u);
});

test("the timer is green while running, blue while snoozed and muted when idle", async (t) => {
  const ui = await sidebar(24, undefined, ["First"]);
  t.after(() => ui.renderer.destroy());
  const spans = ui.captureSpans().lines.flatMap((line) => line.spans);
  const color = (text: string) => spans.find((span) => span.text.includes(text))!.fg;
  assert.ok(color("\u{f070e} 5m").equals(parseColor(theme.text.feedback.success.base)));
  assert.ok(color("\u{f0150} 2h").equals(parseColor(theme.text.feedback.info.base)));
  assert.ok(color("3h").equals(parseColor(theme.text.muted)));
});

test("a session busy without a run of its own counts from its last activity", async (t) => {
  const ui = await sidebar(24, ["Opened mid-run", "Finished earlier"], ["Opened mid-run"]);
  t.after(() => ui.renderer.destroy());
  ui.startRun("Finished earlier", Date.now() - 10 * hour);
  await ui.flush();
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 +\u{f070e} 5m │ *\n│ Opened mid-run/u);
  assert.match(frame, /│ 2 +\u{f070e} 3h │ *\n│ Finished earlier/u);
});

test("idle time advances while the sidebar stays open", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"], now: Date.now() });
  t.after(() => t.mock.timers.reset());
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /│ 1 +5m │/);
  t.mock.timers.tick(2 * minute);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 1 +7m │/);
});

test("a long title is cut at the end and follows the sidebar width", async (t) => {
  const ui = await sidebar(24, ["this is test title and this title is very long"]);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /│ this is test title and this title is very l… │/);
  ui.resize(30, 24);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ this is test title and th… │/);
});

test("leader followed by 1 through 9 and 0 selects the ten numbered sessions", async (t) => {
  const titles = Array.from({ length: 10 }, (_, index) => `Session ${index + 1}`);
  const ui = await sidebar(50, titles);
  t.after(() => ui.renderer.destroy());
  for (const [index, title] of titles.entries()) {
    const digit = (index + 1) % 10;
    assert.equal(ui.command(`alt+${digit}`), undefined);
    assert.equal(ui.command(`ctrl+${digit}`), undefined);
    ui.command(`<leader>${digit}`)!.run();
    assert.equal(ui.route().sessionID, title);
  }
});

test("leader digits follow visible session titles as Snooze collapses and the list scrolls", async (t) => {
  const ui = await sidebar(16);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /⌄ Snooze \(1\)[\s\S]*│ 3 .*\n│ Later/);
  await ui.mockMouse.click(4, 10);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /│ 3 .*\n│ Third[\s\S]*› Snooze \(1\)/);
  assert.doesNotMatch(ui.captureCharFrame(), /Later/);
  ui.command("<leader>3")!.run();
  assert.equal(ui.route().sessionID, "Third");
  await ui.flush();
  await ui.mockMouse.click(4, 15);
  await ui.flush();
  assert.match(
    ui.captureCharFrame(),
    /│ 1 .*\n│ Second[\s\S]*│ 2 .*\n│ Third[\s\S]*│ 3 .*\n│ Later/,
  );
  ui.command("<leader>3")!.run();
  assert.equal(ui.route().sessionID, "Later");
  await ui.command("<leader>z")!.run();
  await ui.flush();
  assert.match(ui.captureCharFrame(), /Snoozed until/);
});

test("a session whose title is cut off by the list edge gets no leader digit", async (t) => {
  const ui = await sidebar(13);
  t.after(() => ui.renderer.destroy());
  const frame = ui.captureCharFrame();
  assert.match(frame, /│ 1 .*\n│ First[\s\S]*│ {3,}3h │ *\n *⌄ Snooze \(1\)[\s\S]*│ 2 .*\n│ Later/);
  assert.doesNotMatch(frame, /Second/);
  ui.command("<leader>2")!.run();
  assert.equal(ui.route().sessionID, "Later");
});

test("leader then d settles the current session and selects the next one", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  await ui.command("<leader>d")!.run();
  assert.equal(ui.sessions.First.status, "settle");
  assert.equal(ui.route().sessionID, "Second");
});

test("leader then p only lists the focused session's PRs, even when its list is empty", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  assert.equal(ui.command("alt+p"), undefined);
  ui.command("<leader>p")!.run();
  await ui.flush();
  assert.match(ui.captureCharFrame(), /Unavailable/);
  assert.doesNotMatch(ui.captureCharFrame(), /Loading…/);
  assert.match(ui.captureCharFrame(), /first-ref/);
  assert.doesNotMatch(ui.captureCharFrame(), /second-ref/);
  ui.command("<leader>3")!.run();
  await ui.flush();
  assert.match(ui.captureCharFrame(), /No pull requests for this session\./);
  assert.doesNotMatch(ui.captureCharFrame(), /first-ref|second-ref/);
});

test("j/k scroll PR focus, and Enter opens only the selected PR as details arrive", async (t) => {
  const opened: string[] = [];
  const pulls: Pull[] = [1, 2, 3, 4].map((n) => ({
    ref: `https://github.com/example/repo/pull/${n}`,
    title: `Change ${n}`,
    state: "open",
  }));
  const [session, setSession] = createSignal({ id: "one", title: "One", pulls });
  const ui = await testRender(
    () => (
      <PullDialog
        ctx={{ theme, renderer: useRenderer() } as unknown as Plugin.Context}
        session={session()}
        onOpen={(url) => opened.push(url)}
      />
    ),
    { width: 60, height: 16 },
  );
  t.after(() => ui.renderer.destroy());
  await ui.flush();
  assert.match(ui.captureCharFrame(), /› Change 1/);
  await ui.mockInput.pressKeys(["k", "j", "j", "j", "j"]);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /› Change 4/);
  ui.mockInput.pressKey("k");
  setSession({ ...session(), pulls: pulls.map((pull) => ({ ...pull, review: "Approved", checks: "Passed" })) });
  await ui.flush();
  assert.match(ui.captureCharFrame(), /› Change 3/);
  ui.mockInput.pressEnter();
  assert.deepEqual(opened, ["https://github.com/example/repo/pull/3"]);
  setSession({ id: "two", title: "Two", pulls: [pulls[3], pulls[1]] });
  await ui.flush();
  assert.match(ui.captureCharFrame(), /› Change 4/);
  setSession({ id: "empty", title: "Empty", pulls: [] });
  await ui.flush();
  await ui.mockInput.pressKeys(["j", "k", "RETURN"]);
  assert.deepEqual(opened, ["https://github.com/example/repo/pull/3"]);
});
