/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui"
import { onAnimationTick, useTerminalDimensions } from "@opentui/solid"
import { createMemo, createSignal, Index, onCleanup, Show } from "solid-js"
import { COLORS, FPS, FRAMES, mirror, START, step, WIDTH, type Action } from "./cat.ts"

// The sidebar is 42 columns with 2 of padding on each side.
const RANGE = 38 - WIDTH
const LABEL: Record<Action, string> = { nap: "napping", walk: "exploring", sit: "sitting" }

function cell(top: string, bottom: string) {
  if (top === "." && bottom === ".") return { char: " " }
  if (top === ".") return { char: "▄", fg: COLORS[bottom] }
  if (bottom === ".") return { char: "▀", fg: COLORS[top] }
  return { char: "▀", fg: COLORS[top], bg: COLORS[bottom] }
}

function Cat(props: { context: Plugin.Context }) {
  const theme = props.context.theme
  const dimensions = useTerminalDimensions()
  const [cat, setCat] = createSignal(START)
  const [petted, setPetted] = createSignal(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  // The footer never shrinks, so on short terminals the cat would squeeze out the rest of the sidebar.
  const visible = () => dimensions().height >= 24

  onAnimationTick(
    () => (props.context.options.animate === false || !visible() ? undefined : FPS[cat().action]),
    (_delta, ticks) => {
      for (let i = 0; i < ticks; i++) setCat((value) => step(value, RANGE))
    },
  )

  const rows = createMemo(() => {
    const frames = FRAMES[cat().action]
    const frame = frames[cat().ticks % frames.length]
    const pixels = cat().left ? mirror(frame) : frame
    return Array.from({ length: pixels.length / 2 }, (_, row) =>
      [...pixels[row * 2]].map((top, column) => cell(top, pixels[row * 2 + 1][column])),
    )
  })
  const label = () => {
    if (petted()) return "♥ purring"
    const { action, ticks } = cat()
    return action === "nap" ? `${LABEL.nap} ${"z".repeat(3 - (ticks % 3))}` : LABEL[action]
  }
  const pet = () => {
    setPetted(true)
    clearTimeout(timer)
    timer = setTimeout(() => setPetted(false), 2000)
  }

  return (
    <Show when={visible()}>
      <box flexShrink={0} onMouseDown={pet}>
        <box marginLeft={cat().x} width={WIDTH}>
          <Index each={rows()}>
            {(row) => (
              <text selectable={false}>
                <Index each={row()}>
                  {(item) => <span style={{ fg: item().fg, bg: item().bg }}>{item().char}</span>}
                </Index>
              </text>
            )}
          </Index>
        </box>
        <text selectable={false} fg={theme.text.muted}>
          {label()}
        </text>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: "sidebar-cat",
  setup(context) {
    context.ui.slot({
      prepend: "sidebar.footer",
      render: () => <Cat context={context} />,
    })
  },
})
