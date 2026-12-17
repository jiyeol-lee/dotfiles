import { Plugin } from "@opencode/plugin/tui";
import { BoxRenderable } from "@opentui/core";
import { insert, useTerminalDimensions } from "@opentui/solid";
import { createEffect, onCleanup, onMount } from "solid-js";
import { Sessions } from "./sessions";

const sidebarWidth = 48;
const minContentWidth = 44;

export default Plugin.define({
  id: "left-sidebar",
  setup(ctx) {
    return ctx.ui.slot({
      prepend: "app",
      render() {
        const dimensions = useTerminalDimensions();
        let anchor!: BoxRenderable;
        onMount(() => {
          // OpenCode 2.5 puts the app slot inside the content column, not beside it.
          const content = anchor.parent;
          const row = content?.parent;
          if (content?.primaryAxis !== "column" || row?.primaryAxis !== "row") return;

          const sidebar = new BoxRenderable(ctx.renderer, {
            flexShrink: 0,
            border: ["right"],
            overflow: "hidden",
          });
          row.insertBefore(sidebar, content);
          onCleanup(() => sidebar.destroyRecursively());
          insert(sidebar, <Sessions ctx={ctx} />);
          createEffect(() => {
            const available = dimensions().width - minContentWidth;
            sidebar.visible = available > 0;
            sidebar.width = Math.max(0, Math.min(sidebarWidth, available));
            sidebar.backgroundColor = ctx.theme.background.raised.base;
            sidebar.borderColor = ctx.theme.border.base;
          });
        });
        return <box ref={anchor} visible={false} />;
      },
    });
  },
});
