export type Status = "" | "snooze" | "settle";
export type Preference = { status: Status; snoozeUntil?: number; prs: string[] };

export function morning(day: "tomorrow" | "monday", now: Date) {
  const date = new Date(now);
  const days = day === "tomorrow" ? 1 : (8 - now.getDay()) % 7 || 7;
  date.setDate(date.getDate() + days);
  date.setHours(8, 0, 0, 0);
  return date.getTime();
}

export function customTime(input: string, now: Date) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(input.trim());
  if (!parts) return;
  const [year, month, day, hour, minute] = parts.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date <= now
  )
    return;
  return date.getTime();
}

export function wakeExpired(entries: Record<string, Preference>, now: number) {
  for (const entry of Object.values(entries)) {
    if (entry.status === "snooze" && entry.snoozeUntil !== undefined && entry.snoozeUntil <= now) {
      entry.status = "";
      delete entry.snoozeUntil;
    }
  }
}

export function duration(from: number, to: number, precision: "minute" | "second" = "minute") {
  const span = Math.max(0, to - from);
  const minutes = Math.floor(span / 60_000);
  if (minutes < 1) return precision === "second" ? `${Math.floor(span / 1000)}s` : "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

const graphemes = new Intl.Segmenter();
const ellipsis = "…";

export function truncateEnd(text: string, width: number) {
  if (Bun.stringWidth(text) <= width) return text;
  let kept = "";
  let room = width - Bun.stringWidth(ellipsis);
  for (const { segment } of graphemes.segment(text)) {
    room -= Bun.stringWidth(segment);
    if (room < 0) break;
    kept += segment;
  }
  return kept.trimEnd() + ellipsis;
}

export function isCreate(command: unknown) {
  return (
    typeof command === "string" &&
    /^\s*(?:\S+\/)?gh\s+(?:(?:-R|--repo)\s+\S+\s+)?(?:pr\s+)?create(?:\s|$)/.test(command)
  );
}

export function createdPull(output: string) {
  return output.match(/^[ \t]*(https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+)\/?[ \t]*$/im)?.[1];
}

export function pullRef(ref: string) {
  const match =
    /^(?:https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/|([\w.-]+\/[\w.-]+)#|#?)(\d+)\/?(?:[?#].*)?$/i.exec(
      ref,
    );
  if (match) return { repo: (match[1] ?? match[2])?.toLowerCase(), number: match[3] };
}

export type PullChange = { repo?: string; number?: string; branch?: string };

export function pullChange(command: string, output: string): PullChange | undefined {
  const match =
    /^\s*(?:\S+\/)?gh\s+(?:(?:-R|--repo)[=\s]+(\S+)\s+)?pr\s+(?:merge|close|reopen|ready)(?:\s+([\s\S]*))?$/.exec(
      command,
    );
  if (!match) return;
  const args = (match[2] ?? "").match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  let repo: string | undefined = match[1];
  let selector: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") return;
    if (arg === "--repo" || arg === "-R") repo = args[++i];
    else if (arg.startsWith("--repo=")) repo = arg.slice(7);
    else if (/^(-[AbFtc]|--(author-email|body|body-file|subject|comment|match-head-commit))$/.test(arg)) i++;
    else if (!arg.startsWith("-")) {
      if (selector) return;
      selector = arg.replace(/^['"]|['"]$/g, "");
    }
  }
  if (repo) {
    repo = repo.replace(/^['"]|['"]$/g, "").replace(/^github\.com\//i, "").toLowerCase();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return;
  }
  const explicit = selector ? pullRef(selector) : undefined;
  const reported = output.match(
    /(?:pull request\s+|^)\s*(https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+|[\w.-]+\/[\w.-]+#\d+|#\d+)\b/im,
  );
  const result = reported ? pullRef(reported[1]) : undefined;
  if (explicit && result && result.number !== explicit.number) return;
  if (explicit?.repo && repo && explicit.repo !== repo) return;
  repo = explicit?.repo ?? repo;
  if (repo && result?.repo && result.repo !== repo) return;
  const number = explicit?.number ?? result?.number;
  if (number) return { number, repo: repo ?? result?.repo };
  if (selector && !/^[\w./][\w./:-]*$/.test(selector)) return;
  return { repo, branch: selector };
}

export function reviewStatus(decision: string | null) {
  switch (decision) {
    case "APPROVED":
      return "Approved";
    case "CHANGES_REQUESTED":
      return "Changes requested";
    case "REVIEW_REQUIRED":
      return "Review required";
    default:
      return "No decision";
  }
}

type Check = { status?: string; conclusion?: string; state?: string };
const failed = new Set(["FAILURE", "ERROR", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE", "STALE"]);
const pending = new Set(["PENDING", "EXPECTED", "QUEUED", "IN_PROGRESS", "WAITING", "REQUESTED"]);

export function checkStatus(checks: Check[] | null) {
  if (!checks) return "Unavailable";
  if (!checks.length) return "No checks";
  const states = checks.map((check) => check.state || check.conclusion || check.status || "");
  if (states.some((state) => failed.has(state))) return "Failed";
  if (states.includes("CANCELLED")) return "Cancelled";
  if (states.some((state) => pending.has(state))) return "Pending";
  if (!states.every((state) => state === "SUCCESS" || state === "NEUTRAL" || state === "SKIPPED"))
    return "Unavailable";
  if (states.includes("SUCCESS")) return "Passed";
  return states.includes("NEUTRAL") ? "Neutral" : "Skipped";
}
