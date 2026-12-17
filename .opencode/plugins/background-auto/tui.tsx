import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createRoot } from "solid-js";
import { backgroundAuto } from "./approvals";

export default Plugin.define({
  id: "background-auto",
  setup(ctx) {
    const update = backgroundAuto(ctx, process.argv.slice(2));
    if (!update) return;
    return createRoot((dispose) => {
      createEffect(update);
      return dispose;
    });
  },
});
