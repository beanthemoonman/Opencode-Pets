/** @jsxImportSource @opentui/solid */
import { Audio } from "@opentui/core"
import { onAnimationTick, useTerminalDimensions } from "@opentui/solid"
import { createEffect, createMemo, createSignal, Index, on, onCleanup, Show } from "solid-js"
import { atTick, customFolder, loadPets, mirror, prepareFolder, start, step } from "./pets.js"

function cell(colors, top, bottom) {
  if (top === "." && bottom === ".") return { char: " " }
  if (top === ".") return { char: "▄", fg: colors[bottom] }
  if (bottom === ".") return { char: "▀", fg: colors[top] }
  return { char: "▀", fg: colors[top], bg: colors[bottom] }
}

function createPlayer(onError) {
  let audio
  const sounds = new Map()
  return {
    async play(file) {
      try {
        if (!audio) {
          audio = Audio.create({ autoStart: false })
          // Failed calls return null or false and report the reason here.
          audio.on("error", onError)
        }
        if (!audio.isStarted() && !audio.start()) return
        const sound = sounds.get(file) ?? (await audio.loadSoundFile(file))
        if (sound === null) return
        sounds.set(file, sound)
        audio.play(sound, { volume: 0.5 })
      } catch (error) {
        onError(error)
      }
    },
    dispose: () => audio?.dispose(),
  }
}

function Pet(props) {
  const { context, pet, play } = props
  const dimensions = useTerminalDimensions()
  const [state, setState] = createSignal(start(pet))
  const [petted, setPetted] = createSignal(false)
  let timer
  onCleanup(() => clearTimeout(timer))

  const action = () => pet.actions[state().action]
  // The footer never shrinks, so on short terminals the pet would squeeze out the rest of the sidebar.
  const visible = () => dimensions().height >= 18 + pet.height / 2

  onAnimationTick(
    () => (context.options.animate === false || !visible() ? undefined : action().fps),
    (_delta, ticks) => {
      // After a suspend, ticks covers the whole pause, so catch up in one update.
      setState((value) => {
        for (let i = 0; i < ticks; i++) value = step(pet, value)
        return value
      })
    },
  )

  // One character per pixel, "." is transparent. Two pixel rows share one terminal row.
  const rows = createMemo(() => {
    const frame = atTick(action().frames, state().ticks)
    const pixels = (state().left ? mirror(frame) : frame).map((row) => [...row])
    return Array.from({ length: pet.height / 2 }, (_, row) =>
      pixels[row * 2].map((top, column) => cell(props.colors, top, pixels[row * 2 + 1][column])),
    )
  })
  const onPet = () => {
    setPetted(true)
    clearTimeout(timer)
    timer = setTimeout(() => setPetted(false), 2000)
    if (pet.sound) play(pet.sound)
  }

  return (
    <Show when={visible()}>
      <box flexShrink={0} onMouseDown={onPet}>
        <box marginLeft={state().x} width={pet.width}>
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
        <text selectable={false} fg={context.theme.text.muted}>
          {petted() ? pet.petted : atTick(action().labels, state().ticks)}
        </text>
      </box>
    </Show>
  )
}

export async function setup(context) {
  const folder = customFolder()
  const warn = (message) => context.ui.toast.show({ title: "Pets", message, variant: "warning" })
  const [pets, setPets] = createSignal(new Map())
  const reload = async () => {
    const { pets, errors } = await loadPets(folder)
    setPets(pets)
    if (errors.length > 0) warn(errors.join("\n"))
  }
  try {
    await prepareFolder(folder)
  } catch (error) {
    warn(`Could not set up the custom pets folder: ${error.message}`)
  }
  await reload()

  let soundFailed = false
  const player = createPlayer((error) => {
    // Without an audio device every click fails the same way, so say it once until the next /pet.
    if (!soundFailed) warn(`Could not play the pet's sound: ${error.message}`)
    soundFailed = true
  })

  const [choice, updateChoice] = context.storage.store("choice", { initial: { pet: "cat", colorway: "" } })
  // The chosen pet can disappear when its custom file is removed or broken.
  const pet = () => pets().get(choice.pet) ?? pets().get("cat")
  const colorway = () => (Object.hasOwn(pet().colorways, choice.colorway) ? choice.colorway : Object.keys(pet().colorways)[0])

  const choose = async () => {
    soundFailed = false
    await reload()
    const selected = await context.ui.dialog.select({
      title: "Choose a pet",
      placeholder: "Search pets and colors",
      options: [...pets()].flatMap(([id, { name, colorways }]) =>
        Object.keys(colorways).map((colorway) => ({ title: colorway, category: name, value: { pet: id, colorway } })),
      ),
      current: { pet: pets().has(choice.pet) ? choice.pet : "cat", colorway: colorway() },
    })
    if (!selected) return
    try {
      await updateChoice((draft) => Object.assign(draft, selected))
    } catch (error) {
      warn(`Could not save your choice: ${error.message}`)
    }
  }

  context.keymap.layer(() => ({
    // Slash completion runs in its own input mode, which hides commands of the default one.
    mode: "global",
    commands: [
      {
        id: "opencode-pets.choose",
        title: "Choose a pet",
        description: "Pick the sidebar pet and its colors",
        group: "Pets",
        palette: true,
        slash: { name: "pet" },
        run: choose,
      },
    ],
  }))
  context.ui.slot({
    prepend: "sidebar.footer",
    render: () => {
      // Another window can choose a custom pet that was added after this one read the folder. Tracking only the
      // choice keeps a pet whose file is gone from reloading forever.
      createEffect(on(() => choice.pet, (id) => { if (!pets().has(id)) reload() }))
      return (
        <Show when={pet()} keyed>
          {(current) => (
            <Pet context={context} pet={current} colors={current.colorways[colorway()]} play={player.play} />
          )}
        </Show>
      )
    },
  })
  return player.dispose
}
