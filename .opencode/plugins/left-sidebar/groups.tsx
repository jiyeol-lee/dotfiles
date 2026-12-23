import type { Plugin } from "@opencode/plugin/tui";
import {
  CliRenderEvents,
  TextAttributes,
  type BoxRenderable,
  type ScrollBoxRenderable,
} from "@opentui/core";
import { useTerminalDimensions } from "@opentui/solid";
import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import type { sessionHistory } from "./history";
import type { Pull } from "./monitor";
import { PullCounts } from "./pulls";
import { duration, truncateEnd } from "./rules";

type Props = {
  ctx: Plugin.Context;
  history: ReturnType<typeof sessionHistory>;
  current: () => string | undefined;
  normal: () => string[];
  snoozed: () => string[];
  wakeAt: (id: string) => number | undefined;
  pulls: (id: string) => Pull[];
};

const rowHeight = 5;
const numberLine = 1;
const titleLine = 2;
const clockInterval = 1_000;
const digits = "1234567890";
const runIcon = "\u{f070e}";
const shellIcon = "\uf489";
const clockIcon = "\u{f0150}";

function visibleSessions(ids: string[], offset: number, height: number) {
  const first = Math.ceil((offset - numberLine) / rowHeight);
  const end = Math.ceil((offset + height - titleLine) / rowHeight);
  return ids.slice(first, end);
}

function measured() {
  let box!: BoxRenderable;
  const [width, setWidth] = createSignal(0);
  return {
    width,
    ref: (element: BoxRenderable) => (box = element),
    onSizeChange: () => setWidth(box.width),
  };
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
      ...visibleSessions(props.normal(), topOffset(), heights().top),
      ...visibleSessions(props.snoozed(), bottomOffset(), heights().bottom),
    ].slice(0, digits.length),
  );
  const [now, setNow] = createSignal(Date.now());
  const clock = setInterval(() => setNow(Date.now()), clockInterval);
  onCleanup(() => clearInterval(clock));
  const select = (sessionID: string) => ctx.ui.router.navigate({ type: "session", sessionID });
  ctx.keymap.layer(() => ({
    mode: "global",
    commands: numbered().map((id, index) => ({
      bind: `<leader>${digits[index]}`,
      run: () => select(id),
    })),
  }));

  function Row({ id }: { id: string }) {
    const info = () => history.get(id);
    const active = () => current() === id;
    const { session, shell } = ctx.data;
    const members = createMemo(() => [...new Set([id, ...session.family(id)])]);
    const directories = createMemo(() => {
      const paths = new Set<string>();
      for (const member of members()) {
        const directory = history.get(member)?.location.directory;
        if (directory) paths.add(directory);
      }
      return paths;
    });
    createEffect(() => {
      for (const directory of directories()) {
        void shell.sync({ directory }).catch((error) => console.warn("Could not load shells", directory, error));
      }
    });
    const shellSince = createMemo(() => {
      let oldest = Infinity;
      for (const directory of directories()) {
        for (const item of shell.list({ directory })) {
          if (item.status === "running" && members().includes(item.metadata.sessionID))
            oldest = Math.min(oldest, item.time.started);
        }
      }
      return Number.isFinite(oldest) ? oldest : undefined;
    });
    const indicator = createMemo(() => {
      const accent = ctx.theme.hue.accent[200];
      if (members().some((id) => session.permission.list(id)?.length))
        return { label: "!", color: accent, engaged: true };
      if (members().some((id) => session.form.list(id)?.length))
        return { label: "?", color: accent, engaged: true };
      const busy = members().some(
        (id) =>
          session.status(id) === "running" ||
          session.pending.list(id).some((item) => item.type !== "synthetic"),
      );
      if (busy) return { label: "", color: accent, engaged: true };
      const root = info();
      const time = root?.time;
      if (time?.idle !== undefined && (time.viewed === undefined || time.idle > time.viewed))
        return {
          label: "•",
          color: root?.outcome === "failed" ? ctx.theme.text.feedback.error.base : accent,
        };
      return { label: "", color: accent };
    });
    const timer = createMemo(() => {
      const { text } = ctx.theme;
      if (indicator().engaged) {
        const running = duration(history.runningSince(id), now(), "second");
        return { label: `${runIcon} ${running}`, color: text.feedback.success.base };
      }
      const started = shellSince();
      if (started !== undefined)
        return { label: `${shellIcon} ${duration(started, now(), "second")}`, color: text.feedback.success.base };
      const wakeAt = props.wakeAt(id);
      if (wakeAt !== undefined)
        return { label: `${clockIcon} ${duration(now(), wakeAt)}`, color: text.feedback.info.base };
      return { label: duration(history.inactiveSince(id), now()), color: text.muted };
    });
    const background = () => {
      const { raised } = ctx.theme.background;
      if (active()) return raised.high;
      return hovered() === id ? raised.max : raised.base;
    };
    const model = createMemo(() => {
      const used = info()?.model;
      if (!used) return "";
      const known = ctx.data.location.model
        .list()
        ?.find((item) => item.providerID === used.providerID && item.id === used.id);
      return known?.name ?? used.id;
    });
    const modelBox = measured();
    const titleBox = measured();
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
        <box flexGrow={1} paddingX={1} backgroundColor={background()}>
          <box height={1} flexDirection="row">
            <text width={2} flexShrink={0} fg={ctx.theme.text.muted}>
              {digits[numbered().indexOf(id)] ?? ""}
            </text>
            <box
              ref={modelBox.ref}
              flexGrow={1}
              flexBasis={0}
              minWidth={0}
              onSizeChange={modelBox.onSizeChange}
            >
              <text wrapMode="none" fg={ctx.theme.text.muted}>
                {truncateEnd(model(), modelBox.width())}
              </text>
            </box>
            <Show when={indicator().label}>
              <text flexShrink={0} marginLeft={1} fg={indicator().color}>
                {indicator().label}
              </text>
            </Show>
            <text flexShrink={0} marginLeft={1} fg={timer().color}>
              {timer().label}
            </text>
          </box>
          <box ref={titleBox.ref} height={1} onSizeChange={titleBox.onSizeChange}>
            <text
              wrapMode="none"
              fg={ctx.theme.text.base}
              attributes={active() ? TextAttributes.BOLD : 0}
            >
              {truncateEnd(info()?.title || "New session", titleBox.width())}
            </text>
          </box>
          <box height={1} flexDirection="row" gap={1}>
            <text flexGrow={1} minWidth={0} wrapMode="none" truncate fg={ctx.theme.text.muted}>
              {info()?.location.directory.split("/").pop()}
            </text>
            <PullCounts pulls={props.pulls(id)} />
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
          <For each={ids()}>{(id) => <Row id={id} />}</For>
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
