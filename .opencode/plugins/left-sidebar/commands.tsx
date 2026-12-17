import type { Plugin } from "@opencode/plugin/tui";
import { onCleanup } from "solid-js";
import { createdPull, isCreate, pullChange, type PullChange } from "./rules";

export function watchPullCommands(
  ctx: Plugin.Context,
  add: (sessionID: string, url: string) => void,
  refresh: (sessionID: string, change: PullChange, directory?: string) => void,
) {
  const calls = new Map<string, { command: string; directory?: string }>();
  function capture(sessionID: string, command: string, output: string, directory?: string) {
    if (isCreate(command)) {
      const url = createdPull(output);
      if (url) add(ctx.data.session.root(sessionID), url);
      return;
    }
    const change = pullChange(command, output);
    if (change) refresh(ctx.data.session.root(sessionID), change, directory);
  }

  onCleanup(
    ctx.data.on("session.shell.ended", ({ data }) => {
      if (data.shell.exit === 0)
        capture(data.sessionID, data.shell.command, data.output.output, data.shell.cwd);
    }),
  );

  const key = (call: { sessionID: string; assistantMessageID: string; id: string }) =>
    `${call.sessionID}:${call.assistantMessageID}:${call.id}`;
  onCleanup(
    ctx.data.on("session.tool.called", ({ data, location }) => {
      const { command, workdir } = data.input;
      if (typeof command !== "string" || (!isCreate(command) && !pullChange(command, ""))) return;
      calls.set(key(data), { command, directory: typeof workdir === "string" ? workdir : location?.directory });
    }),
  );
  onCleanup(ctx.data.on("session.tool.failed", ({ data }) => calls.delete(key(data))));
  onCleanup(
    ctx.data.on("session.tool.success", ({ data }) => {
      const call = calls.get(key(data));
      calls.delete(key(data));
      if (!call || data.metadata?.exit !== 0) return;
      const output = data.content.flatMap((item) => (item.type === "text" ? [item.text] : [])).join("\n");
      capture(data.sessionID, call.command, output, call.directory);
    }),
  );

  onCleanup(
    ctx.data.on("session.inbox.enqueued", ({ data, location }) => {
      if (data.item.type !== "synthetic") return;
      const { metadata, description, text } = data.item.payload;
      if (metadata?.source === "shell" && metadata.exit === 0 && description) {
        capture(data.sessionID, description, text, location?.directory);
      }
    }),
  );
}
