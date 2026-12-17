import assert from "node:assert/strict";
import { afterEach, jest, test } from "bun:test";
import type { Plugin } from "@opencode/plugin/tui";
import { createRoot, createSignal } from "solid-js";
import { watchPullCommands } from "../plugins/left-sidebar/commands";
import { pullRequests, type Pull } from "../plugins/left-sidebar/monitor";

afterEach(() => {
  jest.useRealTimers();
});

function monitor(fetchPull: Parameters<typeof pullRequests>[1]) {
  const [ids, track] = createSignal(["active", "other", "later"]);
  const [current, focus] = createSignal("active");
  const [inspecting, inspect] = createSignal(false);
  const options = {
    ids,
    current,
    inspecting,
    snoozed: (id: string) => id === "later",
    targets: (id: string) => [{ ref: id, directory: "/project" }],
  };
  return createRoot((dispose) => ({
    ...pullRequests(options, fetchPull),
    track,
    focus,
    inspect,
    dispose,
  }));
}

test("state polling keeps merged and closed PRs on the 1/5/10 minute schedules until settled", async () => {
  jest.useFakeTimers();
  const calls: string[] = [];
  const ui = monitor(async ({ ref }, details) => {
    calls.push(`${ref}:${details ? "full" : "state"}`);
    return { ref, state: ref === "later" ? "closed" : "merged" };
  });
  try {
    await Promise.resolve();
    assert.deepEqual(calls.splice(0).sort(), ["active:state", "later:state", "other:state"]);
    for (let minute = 1; minute <= 10; minute++) {
      jest.advanceTimersByTime(59_999);
      assert.deepEqual(calls, []);
      jest.advanceTimersByTime(1);
      await Promise.resolve();
      const expected = ["active:state"];
      if (minute % 5 === 0) expected.push("other:state");
      if (minute === 10) expected.push("later:state");
      assert.deepEqual(calls.splice(0).sort(), expected.sort());
    }
    ui.focus("other");
    jest.advanceTimersByTime(60_000);
    await Promise.resolve();
    assert.deepEqual(calls.splice(0), ["other:state"]);
    ui.track(["active", "later"]);
    jest.advanceTimersByTime(60_000);
    assert.deepEqual(calls, []);
  } finally {
    ui.dispose();
  }
});

test("each modal visit fetches fresh details only for the displayed session", async () => {
  jest.useFakeTimers();
  const requests: string[] = [];
  const ui = monitor(async ({ ref }, details) => {
    if (details) requests.push(ref);
    return { ref, state: "open", title: details ? `Visit ${requests.length}` : undefined };
  });
  try {
    await Promise.resolve();
    ui.inspect(true);
    assert.equal(ui.list("active")[0].loading, true);
    await Promise.resolve();
    assert.equal(ui.list("active")[0].title, "Visit 1");
    jest.advanceTimersByTime(60_000);
    await Promise.resolve();
    assert.equal(ui.list("active")[0].title, "Visit 1");
    ui.focus("other");
    await Promise.resolve();
    ui.inspect(false);
    ui.inspect(true);
    assert.equal(ui.list("other")[0].loading, true);
    await Promise.resolve();
    assert.equal(ui.list("other")[0].title, "Visit 3");
    assert.deepEqual(requests, ["active", "other", "other"]);
  } finally {
    ui.dispose();
  }
});

test("a late response from a closed dialog cannot replace a newer result", async () => {
  const first = Promise.withResolvers<Pull>();
  let visits = 0;
  const ui = monitor(async ({ ref }, details) => {
    if (details && ++visits === 1) return first.promise;
    return { ref, state: "open", title: "New" };
  });
  try {
    await Promise.resolve();
    ui.inspect(true);
    ui.inspect(false);
    ui.inspect(true);
    await Promise.resolve();
    first.resolve({ ref: "active", state: "closed", title: "Old" });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(ui.list("active")[0].title, "New");
    assert.equal(ui.list("active")[0].state, "open");
  } finally {
    ui.dispose();
  }
});

test("a change during modal loading rechecks state without repeating or losing the detail request", async () => {
  const pending = Promise.withResolvers<Pull>();
  const calls: boolean[] = [];
  const [inspecting, inspect] = createSignal(false);
  const ui = createRoot((dispose) => {
    const monitor = pullRequests(
      {
        ids: () => ["active"],
        current: () => "active",
        inspecting,
        snoozed: () => false,
        targets: () => [{ ref: "owner/repo#42", directory: "/project" }],
      },
      async ({ ref }, full) => {
        calls.push(full);
        if (full) return pending.promise;
        return { ref, state: calls.length === 1 ? "open" : "merged" };
      },
    );
    return { ...monitor, dispose };
  });
  try {
    await Promise.resolve();
    inspect(true);
    await ui.refresh("active", { repo: "owner/repo", number: "42" });
    pending.resolve({ ref: "owner/repo#42", state: "open", title: "Fix" });
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(calls, [false, true, false]);
    assert.equal(ui.list("active")[0].title, "Fix");
    assert.equal(ui.list("active")[0].state, "merged");
  } finally {
    ui.dispose();
  }
});

test("only successful PR mutations in the focused family refresh a matching tracked PR", async () => {
  const events = new Map<string, (event: unknown) => void>();
  const emit = (name: string, data: unknown) => events.get(name)!({ data });
  const ctx = {
    data: {
      on: (name: string, handler: (event: unknown) => void) => {
        events.set(name, handler);
        return () => events.delete(name);
      },
      session: { root: (id: string) => (id === "child" ? "active" : id) },
    },
  } as unknown as Plugin.Context;
  const calls: string[] = [];
  const ui = createRoot((dispose) => {
    const monitor = pullRequests(
      {
        ids: () => ["active", "other"],
        current: () => "active",
        inspecting: () => false,
        snoozed: () => false,
        targets: (id) => [{ ref: `https://github.com/owner/${id}/pull/42`, directory: "/project" }],
      },
      async ({ ref }, details) => {
        calls.push(`${ref}:${details}`);
        return { ref, state: "open" };
      },
    );
    watchPullCommands(ctx, () => assert.fail("should not link new PRs"), monitor.refresh);
    return { ...monitor, dispose };
  });
  const shell = (sessionID: string, command: string, exit = 0) =>
    emit("session.shell.ended", { sessionID, shell: { command, exit }, output: { output: "" } });
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  try {
    await tick();
    calls.length = 0;
    shell("other", "gh pr merge 42 -R owner/other");
    shell("active", "gh pr close 42 -R owner/other");
    shell("active", "gh pr close 43 -R owner/active");
    shell("active", "gh pr merge 42 -R owner/active", 1);
    await tick();
    assert.deepEqual(calls, []);
    const expected = ["https://github.com/owner/active/pull/42:false"];
    shell("child", "gh pr merge 42 --auto -R owner/active");
    await tick();
    assert.deepEqual(calls.splice(0), expected);
    assert.equal(ui.list("active")[0].state, "open");
    const call = { sessionID: "active", assistantMessageID: "msg", id: "tool" };
    emit("session.tool.called", { ...call, input: { command: "gh pr close 42" } });
    emit("session.tool.success", {
      ...call,
      metadata: { exit: 0 },
      content: [{ type: "text", text: "Closed pull request owner/active#42" }],
    });
    await tick();
    assert.deepEqual(calls.splice(0), expected);
    emit("session.inbox.enqueued", {
      sessionID: "active",
      item: {
        type: "synthetic",
        payload: { metadata: { source: "shell", exit: 0 }, description: "gh pr reopen 42 -R owner/active", text: "" },
      },
    });
    await tick();
    assert.deepEqual(calls, expected);
  } finally {
    ui.dispose();
  }
});
