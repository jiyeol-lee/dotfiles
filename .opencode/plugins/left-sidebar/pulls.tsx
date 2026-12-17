import type { Plugin } from "@opencode/plugin/tui";
import { CliRenderEvents, TextAttributes, type KeyEvent, type ScrollBoxRenderable } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from "solid-js";
import type { Pull, State } from "./monitor";
import { pullRef } from "./rules";

const colors = {
  open: "#3fb950",
  draft: "#8b949e",
  merged: "#a371f7",
  closed: "#f85149",
  unknown: "#d29922",
};
const states = Object.keys(colors) as State[];

function Icon(props: { state: State }) {
  return <span style={{ fg: colors[props.state] }}>{props.state === "unknown" ? "?" : ""}</span>;
}

function statusColor(status: Pull["review"] | Pull["checks"]) {
  switch (status) {
    case "Approved":
    case "Passed":
      return colors.open;
    case "Changes requested":
    case "Failed":
    case "Cancelled":
      return colors.closed;
    case "Review required":
    case "Pending":
      return colors.unknown;
    default:
      return colors.draft;
  }
}

export function PullCounts(props: { pulls: Pull[] }) {
  const counts = createMemo(() =>
    states
      .map((state) => ({
        state,
        count: props.pulls.filter((pull) => pull.state === state).length,
      }))
      .filter(({ count }) => count),
  );
  return (
    <text height={1} flexShrink={0} wrapMode="none" visible={counts().length > 0}>
      <For each={counts()}>
        {({ state, count }) => (
          <span style={{ fg: colors[state] }}>
            {"  "}
            <Icon state={state} />
            {` ${count}`}
          </span>
        )}
      </For>
    </text>
  );
}

export function PullDialog(props: {
  ctx: Plugin.Context;
  session?: { id: string; title: string; pulls: Pull[] };
  onOpen: (url: string) => void;
}) {
  const dimensions = useTerminalDimensions();
  const { theme, renderer } = props.ctx;
  const sessionID = createMemo(() => props.session?.id);
  const pulls = createMemo(() => props.session?.pulls ?? []);
  const [cursor, setCursor] = createSignal(0);
  const selected = () => Math.min(cursor(), pulls().length - 1);
  let scroll!: ScrollBoxRenderable;

  createEffect(on(sessionID, () => setCursor(0)));
  createEffect(() => {
    const index = selected();
    if (index < 0) return;
    dimensions();
    const reveal = () => scroll.scrollChildIntoView(`pull-${index}`);
    renderer.once(CliRenderEvents.FRAME, reveal);
    renderer.requestRender();
    onCleanup(() => renderer.off(CliRenderEvents.FRAME, reveal));
  });

  function keyDown(key: KeyEvent) {
    if (key.ctrl || key.meta || key.shift || key.super || key.option) return;
    if (key.name !== "j" && key.name !== "k" && key.name !== "return") return;
    key.preventDefault();
    key.stopPropagation();
    const index = selected();
    if (index < 0) return;
    if (key.name === "j") return setCursor(Math.min(index + 1, pulls().length - 1));
    if (key.name === "k") return setCursor(Math.max(0, index - 1));
    if (key.repeated) return;
    const pull = pulls()[index];
    const pr = pullRef(pull.url ?? pull.ref);
    if (pr?.repo) return props.onOpen(`https://github.com/${pr.repo}/pull/${pr.number}`);
    props.ctx.ui.toast.show({
      message: pull.loading ? "PR link is loading" : "PR link unavailable",
      variant: "warning",
    });
  }

  return (
    <box paddingX={2} paddingBottom={1} gap={1}>
      <box>
        <box flexDirection="row" justifyContent="space-between">
          <text attributes={TextAttributes.BOLD} fg={theme.text.base}>
            {`Pull requests (${pulls().length})`}
          </text>
          <text fg={theme.text.muted} wrapMode="none" truncate>
            {pulls().length ? "j/k move   enter open   esc" : "esc"}
          </text>
        </box>
        <text height={1} truncate wrapMode="none" fg={theme.text.muted}>
          {props.session?.title ?? "No session focused"}
        </text>
      </box>
      <scrollbox
        ref={scroll}
        focused
        onKeyDown={keyDown}
        scrollX={false}
        scrollY
        maxHeight={Math.max(1, dimensions().height - 10)}
        contentOptions={{ gap: 1, minHeight: 0 }}
      >
        <For each={pulls()} fallback={<text fg={theme.text.muted}>No pull requests for this session.</text>}>
          {(pull, index) => (
            <box
              id={`pull-${index()}`}
              flexShrink={0}
              border={["left"]}
              borderColor={colors[pull.state]}
              backgroundColor={selected() === index() ? theme.background.raised.high : "transparent"}
              paddingLeft={1}
            >
              <text fg={theme.text.base} attributes={TextAttributes.BOLD} wrapMode="word">
                {selected() === index() ? "› " : "  "}
                {pull.loading ? "Loading…" : pull.title ?? "Unavailable"}
              </text>
              <text fg={theme.text.muted} wrapMode="none" truncate>
                <Icon state={pull.state} />
                <span style={{ fg: colors[pull.state] }}>{` ${pull.state}  `}</span>
                <Show when={pull.url} fallback={pull.ref}>
                  {(url) => (
                    <a href={url()}>{url().replace(/^https:\/\/github\.com\/(.+)\/pull\/(\d+)$/, "$1#$2")}</a>
                  )}
                </Show>
              </text>
              <Show when={pull.review && pull.checks}>
                <text fg={theme.text.muted} wrapMode="word">
                  {"Review: "}
                  <span style={{ fg: statusColor(pull.review) }}>{pull.review}</span>
                  {"  ·  Checks: "}
                  <span style={{ fg: statusColor(pull.checks) }}>{pull.checks}</span>
                </text>
              </Show>
            </box>
          )}
        </For>
      </scrollbox>
    </box>
  );
}
