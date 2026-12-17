import type { Plugin } from "@opencode/plugin/tui";
import { CliRenderEvents, TextAttributes, type ScrollBoxRenderable } from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import type { sessionHistory } from "./history";
import type { Pull } from "./monitor";
import { PullCounts } from "./pulls";

type Props = {
  ctx: Plugin.Context;
  history: ReturnType<typeof sessionHistory>;
  current: () => string | undefined;
  normal: () => string[];
  snoozed: () => string[];
  pulls: (id: string) => Pull[];
};

const rowHeight = 4;
const digits = "1234567890";
const frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";

function visibleTitles(ids: string[], offset: number, height: number) {
  const firstTitle = (line: number) => Math.ceil((line - 1) / rowHeight);
  return ids.slice(firstTitle(offset), firstTitle(offset + height));
}

function Spinner() {
  const [frame, setFrame] = createSignal(0);
  const timer = setInterval(() => setFrame((index) => (index + 1) % frames.length), 80);
  onCleanup(() => clearInterval(timer));
  return <span>{frames[frame()]}</span>;
}

export function Groups(props: Props) {
  const { ctx, history, current } = props;
  const dimensions = useTerminalDimensions();
  const [hovered, hover] = createSignal<string>();
  const [expanded, setExpanded] = createSignal(true);
  const [topOffset, setTopOffset] = createSignal(0);
  const [bottomOffset, setBottomOffset] = createSignal(0);
  const heights = createMemo(() => {
    const count = props.snoozed().length;
    const available = Math.max(0, dimensions().height - (count ? 1 : 0));
    const top = props.normal().length * rowHeight;
    const bottom = expanded() ? count * rowHeight : 0;
    const split = Math.min(top, Math.max(Math.ceil(available / 2), available - bottom));
    return { top: split, bottom: Math.min(bottom, available - split) };
  });
  const numbered = createMemo(() =>
    [
      ...visibleTitles(props.normal(), topOffset(), heights().top),
      ...visibleTitles(props.snoozed(), bottomOffset(), heights().bottom),
    ].slice(0, digits.length),
  );
  const select = (sessionID: string) => ctx.ui.router.navigate({ type: "session", sessionID });
  ctx.keymap.layer(() => ({
    mode: "global",
    commands: numbered().map((id, index) => ({
      bind: `<leader>${digits[index]}`,
      run: () => select(id),
    })),
  }));

  function Row({ id, snoozed }: { id: string; snoozed: boolean }) {
    const info = () => history.get(id);
    const active = () => current() === id;
    const indicator = createMemo(() => {
      const session = ctx.data.session;
      const family = session.family(id);
      const members = family.includes(id) ? family : [id, ...family];
      const accent = ctx.theme.hue.accent[200];
      if (members.some((id) => session.permission.list(id)?.length)) return { label: "!", color: accent };
      if (members.some((id) => session.form.list(id)?.length)) return { label: "?", color: accent };
      const busy = members.some(
        (id) =>
          session.status(id) === "running" ||
          session.pending.list(id).some((item) => item.type !== "synthetic"),
      );
      if (busy) return { spinning: true, color: ctx.theme.hue.interactive[200] };
      const root = info();
      const time = root?.time;
      if (time?.idle !== undefined && (time.viewed === undefined || time.idle > time.viewed))
        return {
          label: "•",
          color: root?.outcome === "failed" ? ctx.theme.text.feedback.error.base : accent,
        };
      return { label: snoozed ? "☾" : "", color: accent };
    });
    const background = () => {
      const { raised } = ctx.theme.background;
      if (active()) return raised.high;
      return hovered() === id ? raised.max : raised.base;
    };
    return (
      <box
        id={id}
        height={rowHeight}
        border
        borderColor={active() ? ctx.theme.hue.interactive[200] : ctx.theme.border.base}
        flexShrink={0}
        onMouseOver={() => hover(id)}
        onMouseOut={() => hover(undefined)}
        onMouseUp={() => select(id)}
      >
        <box flexDirection="row" flexGrow={1} backgroundColor={background()}>
          <text width={3} flexShrink={0} fg={ctx.theme.text.muted}>
            {` ${digits[numbered().indexOf(id)] ?? ""}`}
          </text>
          <text width={2} flexShrink={0} fg={indicator().color}>
            <Show when={indicator().spinning} fallback={indicator().label}>
              <Spinner />
            </Show>
          </text>
          <box flexGrow={1} minWidth={0} paddingRight={1}>
            <text
              height={1}
              wrapMode="none"
              truncate
              fg={ctx.theme.text.base}
              attributes={active() ? TextAttributes.BOLD : 0}
            >
              {info()?.title || "New session"}
            </text>
            <box height={1} flexDirection="row" gap={1}>
              <text flexGrow={1} minWidth={0} wrapMode="none" truncate fg={ctx.theme.text.muted}>
                {info()?.location.directory.split("/").pop()}
              </text>
              <PullCounts pulls={props.pulls(id)} />
            </box>
          </box>
        </box>
      </box>
    );
  }

  function List({ ids, bottom }: { ids: () => string[]; bottom: boolean }) {
    let scroll!: ScrollBoxRenderable;
    const setOffset = bottom ? setBottomOffset : setTopOffset;
    function attach(box: ScrollBoxRenderable) {
      scroll = box;
      const sync = () => setOffset(box.scrollTop);
      sync();
      box.verticalScrollBar.on("change", sync);
      onCleanup(() => box.verticalScrollBar.off("change", sync));
    }
    const height = () => (bottom ? heights().bottom : heights().top);
    createEffect(() => {
      const id = current();
      if (!height() || !id || !ids().includes(id)) return;
      const reveal = () => scroll.scrollChildIntoView(id);
      ctx.renderer.once(CliRenderEvents.FRAME, reveal);
      ctx.renderer.requestRender();
      onCleanup(() => ctx.renderer.off(CliRenderEvents.FRAME, reveal));
    });
    return (
      <Show when={height() > 0}>
        <scrollbox
          ref={attach}
          height={height()}
          flexShrink={0}
          scrollX={false}
          stickyScroll={bottom}
          stickyStart="bottom"
        >
          <For each={ids()}>{(id) => <Row id={id} snoozed={bottom} />}</For>
        </scrollbox>
      </Show>
    );
  }

  return (
    <box flexGrow={1} minHeight={0}>
      <List ids={props.normal} bottom={false} />
      <box flexGrow={1} />
      <Show when={props.snoozed().length > 0}>
        <box
          height={1}
          flexShrink={0}
          paddingLeft={1}
          backgroundColor={ctx.theme.background.raised.high}
          onMouseUp={() => setExpanded((open) => !open)}
        >
          <text fg={ctx.theme.text.muted} wrapMode="none">
            {`${expanded() ? "⌄" : "›"} Snooze (${props.snoozed().length})`}
          </text>
        </box>
      </Show>
      <List ids={props.snoozed} bottom={true} />
    </box>
  );
}
