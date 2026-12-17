import type { Plugin } from "@opencode/plugin/tui";

function autoEnabled(args: string[]) {
  const flag = args.indexOf("--auto");
  if (flag < 0 || args.slice(0, flag).includes("--") || args.includes("--no-auto")) return false;
  return !/^(false|0|n|no|off)$/i.test(args[flag + 1] ?? "");
}

export function backgroundAuto(ctx: Plugin.Context, args: string[]) {
  if (!autoEnabled(args)) return;
  const { router, tabs, toast } = ctx.ui;
  const { session } = ctx.data;
  // Tab lists are shared across clients. Only carry over work seen running in this TUI.
  const roots = new Set<string>();
  let answered = new Set<string>();

  function active(id: string) {
    return session.status(id) === "running" || session.pending.list(id).some((item) => item.type === "user");
  }

  function approve(sessionID: string, pending: Set<string>) {
    for (const request of session.permission.list(sessionID) ?? []) {
      if (request.metadata?.required === true || request.sessionID !== sessionID) continue;
      pending.add(request.id);
      if (answered.has(request.id)) continue;
      void ctx.client.permission.reply({ sessionID, requestID: request.id, decision: "once" }).catch(() => {
        toast.show({ sessionID, variant: "warning", message: "Could not approve request. Open the session to retry." });
      });
    }
  }

  return () => {
    const route = router.current();
    const selected = route.type === "session" ? route.sessionID : undefined;
    if (selected && session.root(selected) === selected) roots.add(selected);
    const open = tabs.enabled() ? new Set(tabs.list().map((tab) => tab.sessionID)) : undefined;
    const pending = new Set<string>();

    for (const root of roots) {
      const info = session.get(root);
      const members = session.family(root);
      if (!info || info.parentID || info.time.archived || (!active(root) && !members.some(active))) {
        roots.delete(root);
        continue;
      }
      if (selected === root) continue;
      if (open && !open.has(root)) {
        roots.delete(root);
        continue;
      }
      approve(root, pending);
      for (const id of members) {
        if (id !== root && id !== selected && session.root(id) === root) approve(id, pending);
      }
    }
    answered = pending;
  };
}
