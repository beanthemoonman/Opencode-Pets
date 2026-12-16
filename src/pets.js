import { access, copyFile, constants, mkdir, readdir, readFile } from "node:fs/promises"
import { homedir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const builtinFolder = fileURLToPath(new URL("./pets", import.meta.url))
const guide = fileURLToPath(new URL("./custom-pets.md", import.meta.url))

// The sidebar is 42 columns with 2 of padding on each side.
export const SIDEBAR_WIDTH = 38
const MAX_HEIGHT = 28

// The same lookup OpenCode uses for its own config folder.
export function customFolder(env = process.env) {
  const config = env.OPENCODE_CONFIG_DIR || path.join(env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "opencode")
  return path.join(config, "pets")
}

export async function prepareFolder(folder) {
  await mkdir(folder, { recursive: true })
  try {
    // Never replace a README the user may have edited.
    await copyFile(guide, path.join(folder, "README.md"), constants.COPYFILE_EXCL)
  } catch (error) {
    if (error.code !== "EEXIST") throw error
  }
}

function check(condition, message) {
  if (!condition) throw Error(message)
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isText = (value) => typeof value === "string" && value.trim() !== ""
const isList = (value) => Array.isArray(value) && value.length > 0

export function parsePet(text) {
  // Some Windows tools save UTF-8 with a byte order mark, which JSON.parse rejects.
  const pet = JSON.parse(text.replace(/^\uFEFF/, ""))
  check(isObject(pet), "the file must contain a JSON object")
  check(isText(pet.name), '"name" must be text')
  check(isText(pet.petted), '"petted" must be text')
  check(
    pet.sound === undefined || (isText(pet.sound) && !/[\\/]/.test(pet.sound)),
    '"sound" must be the name of a file next to the pet file',
  )

  check(isObject(pet.colorways) && Object.keys(pet.colorways).length > 0, '"colorways" needs at least one colorway')
  for (const [name, colors] of Object.entries(pet.colorways)) {
    check(isObject(colors), `colorway "${name}" must map letters to colors`)
    for (const [letter, color] of Object.entries(colors))
      check(/^#[0-9a-f]{6}$/i.test(color), `colorway "${name}": color "${letter}" must look like #e8954a`)
  }

  check(isObject(pet.actions) && Object.keys(pet.actions).length > 0, '"actions" needs at least one action')
  let size
  for (const [name, action] of Object.entries(pet.actions)) {
    const where = `action "${name}"`
    check(isObject(action), `${where} must be an object`)
    check(isList(action.labels) && action.labels.every(isText), `${where}: "labels" must be a list of text`)
    check(Number.isInteger(action.fps) && action.fps >= 1 && action.fps <= 30, `${where}: "fps" must be 1 to 30`)
    check(
      Array.isArray(action.seconds) &&
        action.seconds.length === 2 &&
        action.seconds.every(Number.isFinite) &&
        action.seconds[0] > 0 &&
        action.seconds[0] <= action.seconds[1],
      `${where}: "seconds" must be [shortest, longest]`,
    )
    check(action.move === undefined || typeof action.move === "boolean", `${where}: "move" must be true or false`)
    check(isList(action.frames), `${where}: "frames" needs at least one frame`)
    for (const [index, frame] of action.frames.entries()) {
      const at = `${where}, frame ${index + 1}`
      check(isList(frame) && frame.every(isText), `${at} must be a list of pixel rows`)
      size ??= { width: [...frame[0]].length, height: frame.length }
      check(
        frame.length === size.height && frame.every((row) => [...row].length === size.width),
        `${at}: every frame must be ${size.width}x${size.height} pixels, like the first one`,
      )
      for (const letter of new Set(frame.join("")))
        for (const [colorway, colors] of Object.entries(pet.colorways))
          check(letter === "." || Object.hasOwn(colors, letter), `${at}: colorway "${colorway}" has no color "${letter}"`)
    }
  }
  check(size.width <= SIDEBAR_WIDTH, `frames can be at most ${SIDEBAR_WIDTH} pixels wide`)
  check(size.height % 2 === 0 && size.height <= MAX_HEIGHT, `frames need an even height of at most ${MAX_HEIGHT} pixels`)
  return { ...pet, ...size }
}

// Reads both folders. A custom pet replaces a built-in one with the same file name, and a broken file is reported
// without hiding the others.
export async function loadPets(folder) {
  const pets = new Map()
  const errors = []
  for (const directory of [builtinFolder, folder]) {
    let files
    try {
      files = await readdir(directory)
    } catch (error) {
      errors.push(error.message)
      continue
    }
    for (const file of files.filter((name) => name.endsWith(".json")).sort()) {
      try {
        const pet = parsePet(await readFile(path.join(directory, file), "utf8"))
        const sound = pet.sound && path.join(directory, pet.sound)
        if (sound) await access(sound)
        pets.set(path.basename(file, ".json"), { ...pet, sound })
      } catch (error) {
        errors.push(`${file}: ${error.message}`)
      }
    }
  }
  return { pets, errors }
}

// Ticks count down, so the negative index plays the list forwards.
export const atTick = (list, ticks) => list.at(-(ticks % list.length))

export const mirror = (frame) => frame.map((row) => [...row].reverse().join(""))

export const start = (pet) => ({ action: Object.keys(pet.actions)[0], ticks: 3, x: 0, left: false })

// Advances one tick; when the current action runs out, picks a different one at random.
export function step(pet, state, random = Math.random) {
  if (state.ticks <= 1) {
    const names = Object.keys(pet.actions)
    const others = names.length > 1 ? names.filter((name) => name !== state.action) : names
    const action = others[Math.floor(random() * others.length)]
    const { fps, move, seconds } = pet.actions[action]
    const ticks = Math.max(1, Math.round((seconds[0] + random() * (seconds[1] - seconds[0])) * fps))
    return { ...state, action, ticks, left: move ? random() < 0.5 : state.left }
  }
  const next = { ...state, ticks: state.ticks - 1 }
  const range = SIDEBAR_WIDTH - pet.width
  if (!pet.actions[state.action].move || range === 0) return next
  const left = state.x <= 0 ? false : state.x >= range ? true : state.left
  return { ...next, left, x: state.x + (left ? -1 : 1) }
}
