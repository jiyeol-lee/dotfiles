import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "@opencode/plugin/tui";
import { testRender, useRenderer, type JSX } from "@opentui/solid";
import { createSignal } from "solid-js";
import type { Pull } from "../plugins/left-sidebar/monitor";
import { PullDialog } from "../plugins/left-sidebar/pulls";
import type { Preference } from "../plugins/left-sidebar/rules";
import { Sessions } from "../plugins/left-sidebar/sessions";

const theme = {
  text: { base: "white", muted: "gray" },
  background: { raised: { base: "black", high: "gray", max: "blue" } },
  hue: { interactive: { 200: "blue" }, accent: { 200: "yellow" } },
  border: { base: "gray" },
};

async function sidebar(height: number, titles = ["First", "Second", "Third", "Later"]) {
  const items = titles.map((id, index) => ({
    id,
    title: id,
    location: { directory: "/project" },
    time: { created: titles.length - index },
  }));
  const [route, navigate] = createSignal({ type: "session", sessionID: "First" });
  const [modal, setModal] = createSignal<() => JSX.Element>();
  const show = (render: () => JSX.Element) => setModal(() => render);
  const layers: Parameters<Plugin.Context["keymap"]["layer"]>[0][] = [];
  const command = (bind: string) =>
    layers.flatMap((layer) => layer().commands ?? []).find((item) => item.bind === bind);
  const empty = { list: () => [] };
  const sessions: Record<string, Preference> = {
    First: { status: "", prs: ["first-ref"] },
    Second: { status: "", prs: ["second-ref"] },
    Later: { status: "snooze", prs: [] },
  };
  const ctx = {
    data: {
      session: {
        list: () => items,
        get: (id: string) => items.find((item) => item.id === id),
        root: (id: string) => id,
        family: () => [],
        status: () => "idle",
        form: empty,
        permission: empty,
        pending: empty,
      },
      on: () => () => {},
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
  return { ...screen, command, route, sessions };
}

test("session borders sit outside the highlight with no extra blank line between cards", async (t) => {
  const ui = await sidebar(24);
  t.after(() => ui.renderer.destroy());
  const { lines } = ui.captureSpans();
  const title = lines[1].spans.find((span) => span.text.includes("First"))!;
  const border = lines[0].spans[0].bg;
  assert.ok(!title.bg.equals(border));
  assert.ok(lines[1].spans[0].bg.equals(border));
  assert.ok(lines[3].spans[0].bg.equals(border));
  assert.match(ui.captureCharFrame(), /└─+┘ *\n┌─+┐ *\n│ 2 +Second/);
});

test("leader followed by 1 through 9 and 0 selects the ten numbered sessions", async (t) => {
  const titles = Array.from({ length: 10 }, (_, index) => `Session ${index + 1}`);
  const ui = await sidebar(40, titles);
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
  const ui = await sidebar(13);
  t.after(() => ui.renderer.destroy());
  assert.match(ui.captureCharFrame(), /⌄ Snooze \(1\)[\s\S]*3 ☾ Later/);
  await ui.mockMouse.click(4, 8);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /3 +Third[\s\S]*› Snooze \(1\)/);
  assert.doesNotMatch(ui.captureCharFrame(), /Later/);
  ui.command("<leader>3")!.run();
  assert.equal(ui.route().sessionID, "Third");
  await ui.flush();
  await ui.mockMouse.click(4, 12);
  await ui.flush();
  assert.match(ui.captureCharFrame(), /1 +Second[\s\S]*2 +Third[\s\S]*3 ☾ Later/);
  ui.command("<leader>3")!.run();
  assert.equal(ui.route().sessionID, "Later");
  await ui.command("<leader>z")!.run();
  await ui.flush();
  assert.match(ui.captureCharFrame(), /Snooze session/);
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
