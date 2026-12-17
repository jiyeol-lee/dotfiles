import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "@opencode/plugin/tui";
import { backgroundAuto } from "../plugins/background-auto/approvals.ts";

function windowWithSharedTabs(args = ["--auto"]) {
  const state = {
    selected: "a",
    tabs: true,
    open: new Set(["a", "b", "other"]),
    running: new Set(["a", "other"]),
    queued: new Set<string>(),
    requests: [] as { sessionID: string; id: string; metadata?: { required: boolean } }[],
    replies: [] as unknown[],
  };
  const ctx = {
    ui: {
      router: { current: () => ({ type: "session", sessionID: state.selected }) },
      tabs: {
        enabled: () => state.tabs,
        list: () => [...state.open].map((sessionID) => ({ sessionID })),
      },
    },
    data: {
      session: {
        get: (id: string) => ({ id, time: {} }),
        family: (id: string) => (id === "a" ? ["a", "child"] : [id]),
        root: (id: string) => (id === "child" ? "a" : id),
        status: (id: string) => (state.running.has(id) ? "running" : "idle"),
        pending: { list: (id: string) => (state.queued.has(id) ? [{ type: "user" }] : []) },
        permission: { list: (id: string) => state.requests.filter((request) => request.sessionID === id) },
      },
    },
    client: { permission: { reply: async (input: unknown) => state.replies.push(input) } },
  } as unknown as Plugin.Context;
  const update = backgroundAuto(ctx, args);
  return Object.assign(state, { refresh: () => update?.() });
}

test("only an explicit --auto flag enables background approvals", () => {
  for (const args of [[], ["--", "--auto"], ["--auto", "false"], ["--no-auto"], ["--prompt=--auto"]]) {
    const win = windowWithSharedTabs(args);
    win.refresh();
    win.selected = "b";
    win.requests.push({ sessionID: "a", id: "manual" });
    win.refresh();
    assert.deepEqual(win.replies, [], JSON.stringify(args));
  }
});

test("approves a background run and its children once, not required or shared requests", () => {
  const win = windowWithSharedTabs(["--standalone", "--auto"]);
  win.requests.push({ sessionID: "a", id: "first" });
  win.refresh();
  assert.deepEqual(win.replies, []);
  win.selected = "b";
  win.refresh();
  win.requests.push(
    { sessionID: "child", id: "second" },
    { sessionID: "a", id: "manual", metadata: { required: true } },
    { sessionID: "other", id: "unrelated" },
  );
  win.refresh();
  win.refresh();
  assert.deepEqual(win.replies, [
    { sessionID: "a", requestID: "first", decision: "once" },
    { sessionID: "child", requestID: "second", decision: "once" },
  ]);
});

test("idle or closed sessions cannot authorize a later run in another window", () => {
  for (const end of ["idle", "close"]) {
    const win = windowWithSharedTabs();
    win.refresh();
    win.selected = "b";
    if (end === "idle") win.running.delete("a");
    else win.open.delete("a");
    win.refresh();
    win.open.add("a");
    win.running.add("a");
    win.requests.push({ sessionID: "a", id: "later" });
    win.refresh();
    assert.deepEqual(win.replies, [], end);
  }
});

test("switching away with tabs disabled keeps a queued turn and its running child in scope", () => {
  const win = windowWithSharedTabs();
  win.tabs = false;
  win.open.clear();
  win.running.delete("a");
  win.queued.add("a");
  win.refresh();
  win.selected = "b";
  win.queued.clear();
  win.running.add("child");
  win.requests.push({ sessionID: "child", id: "nested" });
  win.refresh();
  assert.deepEqual(win.replies, [{ sessionID: "child", requestID: "nested", decision: "once" }]);
});
