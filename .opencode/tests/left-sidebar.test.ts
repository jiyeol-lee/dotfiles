import assert from "node:assert/strict";
import test from "node:test";
import {
  checkStatus,
  createdPull,
  customTime,
  duration,
  isCreate,
  morning,
  pullChange,
  reviewStatus,
  truncateEnd,
  wakeExpired,
} from "../plugins/left-sidebar/rules.ts";

test("PR changes identify the affected repository and number, not mentions or option values", () => {
  const expected = { repo: "owner/repo", number: "42" };
  assert.deepEqual(pullChange("gh pr merge", "✓ Merged pull request Owner/Repo#42 (title)"), expected);
  assert.deepEqual(pullChange("gh pr merge --auto 42 -R owner/repo", ""), expected);
  assert.deepEqual(pullChange("gh pr close https://github.com/owner/repo/pull/42", ""), expected);
  assert.deepEqual(pullChange("gh --repo owner/repo pr reopen --comment 'fix #1' 42", ""), expected);
  assert.deepEqual(pullChange("gh pr ready 42 --undo --repo=Owner/Repo", ""), expected);
  assert.deepEqual(pullChange("gh pr merge --squash topic", ""), { repo: undefined, branch: "topic" });
  assert.equal(pullChange("gh pr close 42", "Closed pull request owner/repo#43"), undefined);
  assert.equal(pullChange("gh pr ready 42 -R a/b", "Ready pull request owner/repo#42"), undefined);
  assert.equal(pullChange("echo gh pr merge 42", ""), undefined);
  assert.equal(pullChange("gh pr view 42", ""), undefined);
  assert.equal(pullChange("gh pr merge --help", ""), undefined);
});

test("PR review reflects GitHub's decision, including when none has been made", () => {
  assert.equal(reviewStatus("APPROVED"), "Approved");
  assert.equal(reviewStatus("REVIEW_REQUIRED"), "Review required");
  assert.equal(reviewStatus("CHANGES_REQUESTED"), "Changes requested");
  assert.equal(reviewStatus(""), "No decision");
});

test("GitHub checks combine check runs with commit statuses without masking failures", () => {
  const passed = { status: "COMPLETED", conclusion: "SUCCESS" };
  const running = { status: "IN_PROGRESS", conclusion: "" };
  const skipped = { status: "COMPLETED", conclusion: "SKIPPED" };
  assert.equal(checkStatus([passed, skipped, { state: "SUCCESS" }]), "Passed");
  assert.equal(checkStatus([passed, running]), "Pending");
  assert.equal(checkStatus([passed, { state: "PENDING" }]), "Pending");
  assert.equal(checkStatus([running, { state: "ERROR" }]), "Failed");
  assert.equal(checkStatus([passed, { conclusion: "TIMED_OUT" }]), "Failed");
  assert.equal(checkStatus([{ conclusion: "CANCELLED" }]), "Cancelled");
  assert.equal(checkStatus([skipped]), "Skipped");
  assert.equal(checkStatus([passed, { status: "COMPLETED" }]), "Unavailable");
  assert.equal(checkStatus([]), "No checks");
  assert.equal(checkStatus(null), "Unavailable");
});

test("morning shortcuts use local calendar days and Monday means the following Monday", () => {
  const beforeDST = new Date(2026, 2, 7, 23, 50);
  assert.equal(morning("tomorrow", beforeDST), new Date(2026, 2, 8, 8).getTime());
  assert.equal(morning("monday", beforeDST), new Date(2026, 2, 9, 8).getTime());
  assert.equal(morning("monday", new Date(2026, 2, 9, 7)), new Date(2026, 2, 16, 8).getTime());
});

test("custom snooze requires a real, future local minute", () => {
  const now = new Date(2026, 0, 10, 12);
  assert.equal(customTime("2026-01-10 12:01", now), new Date(2026, 0, 10, 12, 1).getTime());
  for (const value of ["today", "2026-01-10 12:00", "2026-02-30 09:00", "2026-02-01 24:00"]) {
    assert.equal(customTime(value, now), undefined);
  }
});

test("a duration reads as whole minutes, then hours, then days", () => {
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  assert.equal(duration(0, minute - 1), "now");
  assert.equal(duration(0, minute), "1m");
  assert.equal(duration(0, hour - 1), "59m");
  assert.equal(duration(0, hour), "1h");
  assert.equal(duration(0, day - 1), "23h");
  assert.equal(duration(0, day), "1d");
  assert.equal(duration(0, 40 * day), "40d");
  assert.equal(duration(minute, 0), "now");
});

test("a duration counted to the second shows seconds only for its first minute", () => {
  const minute = 60_000;
  assert.equal(duration(0, 999, "second"), "0s");
  assert.equal(duration(0, 42_500, "second"), "42s");
  assert.equal(duration(0, minute - 1, "second"), "59s");
  assert.equal(duration(0, minute, "second"), "1m");
  assert.equal(duration(minute, 0, "second"), "0s");
});

test("text too wide for its space ends with an ellipsis instead of losing its middle", () => {
  const title = "this is test title and this title is very long";
  assert.equal(truncateEnd(title, 46), title);
  assert.equal(truncateEnd(title, 34), "this is test title and this title…");
  assert.equal(truncateEnd(title, 24), "this is test title and…");
  assert.equal(truncateEnd("한글 제목 테스트", 16), "한글 제목 테스트");
  assert.equal(truncateEnd("한글 제목 테스트", 8), "한글 제…");
});

test("waking one session preserves linked PRs, later snoozes and settled sessions", () => {
  const prefs = {
    due: { status: "snooze" as const, snoozeUntil: 42, prs: ["repo#1"] },
    later: { status: "snooze" as const, snoozeUntil: 43, prs: [] },
    hidden: { status: "settle" as const, prs: [] },
  };
  wakeExpired(prefs, 42);
  assert.deepEqual(prefs.due, { status: "", prs: ["repo#1"] });
  assert.deepEqual(prefs.later, { status: "snooze", snoozeUntil: 43, prs: [] });
  assert.equal(prefs.hidden.status, "settle");
});

test("only link a created PR, not a mention in a prompt or a view command", () => {
  const url = "https://github.com/owner/repo/pull/42";
  assert.ok(isCreate("gh pr create --draft"));
  assert.ok(isCreate("/usr/bin/gh --repo owner/repo pr create"));
  assert.ok(!isCreate("echo 'gh pr create'"));
  assert.ok(!isCreate("gh pr view 42"));
  assert.equal(createdPull(`Creating pull request\n${url}\n`), url);
  assert.equal(createdPull(`See ${url} for details`), undefined);
  assert.equal(createdPull("https://github.com/owner/repo/issues/42"), undefined);
});
