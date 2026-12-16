import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { atTick, customFolder, loadPets, mirror, parsePet, prepareFolder, SIDEBAR_WIDTH, start, step } from "../src/pets.js"
import tui from "../src/tui.js"

async function withFolder(run) {
  const root = await mkdtemp(path.join(tmpdir(), "opencode-pets-"))
  const folder = path.join(root, "opencode", "pets")
  try {
    await prepareFolder(folder)
    await run(folder)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const blob = () => ({
  name: "Blob",
  petted: "♥",
  colorways: { Slime: { b: "#6fcf5f" } },
  actions: { rest: { labels: ["resting"], fps: 2, seconds: [1, 2], frames: [["b.", "bb"]] } },
})

test("the plugin entry has an id and a setup function", () => {
  assert.equal(tui.id, "opencode-pets")
  assert.equal(typeof tui.setup, "function")
})

test("ships seven pets with four colorways, their own animations and their own sound", async () => {
  await withFolder(async (folder) => {
    const { pets, errors } = await loadPets(folder)
    assert.deepEqual(errors, [])
    assert.deepEqual([...pets.keys()], ["alien", "cat", "dog", "gecko", "hamster", "horse", "knight"])
    const frames = new Map()
    const sounds = new Set()
    for (const [id, pet] of pets) {
      assert.equal(Object.keys(pet.colorways).length, 4, id)
      assert.equal(new Set(Object.values(pet.colorways).map((colors) => JSON.stringify(colors))).size, 4, id)
      for (const frame of Object.values(pet.actions).flatMap((action) => action.frames)) {
        const key = frame.join("\n")
        assert.equal(frames.get(key) ?? id, id, `${id} shares a frame with ${frames.get(key)}`)
        frames.set(key, id)
      }
      const sound = await readFile(pet.sound)
      assert.equal(sound.toString("latin1", 0, 4), "RIFF", id)
      sounds.add(sound.toString("base64"))
    }
    assert.equal(sounds.size, pets.size)
  })
})

test("every pet does everything, never repeats an action, and stays in the sidebar", async () => {
  await withFolder(async (folder) => {
    for (const [id, pet] of (await loadPets(folder)).pets) {
      const range = SIDEBAR_WIDTH - pet.width
      const seen = new Set()
      let state = start(pet)
      for (let tick = 0; tick < 20_000; tick++) {
        const next = step(pet, state)
        assert.ok(next.ticks >= 1)
        assert.ok(next.x >= 0 && next.x <= range, id)
        if (state.ticks <= 1) assert.notEqual(next.action, state.action)
        else assert.equal(next.action, state.action)
        seen.add(next.action)
        state = next
      }
      assert.deepEqual([...seen].sort(), Object.keys(pet.actions).sort())
    }
  })
})

test("a pet with one action repeats it, and one as wide as the sidebar stays put", () => {
  const wide = blob()
  wide.actions.rest.move = true
  wide.actions.rest.frames = [["b".repeat(SIDEBAR_WIDTH), "b".repeat(SIDEBAR_WIDTH)]]
  const pet = parsePet(JSON.stringify(wide))
  let state = start(pet)
  for (let tick = 0; tick < 50; tick++) {
    state = step(pet, state)
    assert.equal(state.action, "rest")
    assert.equal(state.x, 0)
  }
})

test("frames play forwards while ticks count down, and mirror flips each row", () => {
  assert.deepEqual([6, 5, 4, 3, 2, 1].map((ticks) => atTick(["a", "b", "c"], ticks)), ["a", "b", "c", "a", "b", "c"])
  assert.deepEqual(mirror(["ab.", "..c"]), [".ba", "c.."])
})

test("finds the pets folder in OpenCode's config folder", () => {
  assert.equal(customFolder({ OPENCODE_CONFIG_DIR: "cfg", XDG_CONFIG_HOME: "xdg" }), path.join("cfg", "pets"))
  assert.equal(customFolder({ XDG_CONFIG_HOME: "xdg" }), path.join("xdg", "opencode", "pets"))
  assert.ok(customFolder({}).endsWith(path.join(".config", "opencode", "pets")))
})

test("creates the custom folder with a README once, and the README's example is a valid pet", async () => {
  await withFolder(async (folder) => {
    const readme = path.join(folder, "README.md")
    const example = (await readFile(readme, "utf8")).match(/```json\r?\n([\s\S]*?)```/)[1]
    await writeFile(path.join(folder, "blob.json"), example)
    const { pets, errors } = await loadPets(folder)
    assert.deepEqual(errors, [])
    assert.equal(pets.get("blob").name, "Blob")

    await writeFile(readme, "my notes")
    await prepareFolder(folder)
    assert.equal(await readFile(readme, "utf8"), "my notes")
  })
})

test("custom pets replace built-in ones, and broken files are reported without hiding the rest", async () => {
  await withFolder(async (folder) => {
    await writeFile(path.join(folder, "cat.json"), JSON.stringify(blob()))
    await writeFile(path.join(folder, "dog.json"), "{")
    await writeFile(path.join(folder, "mute.json"), JSON.stringify({ ...blob(), sound: "missing.wav" }))
    const { pets, errors } = await loadPets(folder)
    assert.equal(pets.get("cat").name, "Blob")
    assert.equal(pets.get("dog").name, "Dog")
    assert.equal(pets.has("mute"), false)
    assert.equal(errors.length, 2)
    assert.match(errors[0], /^dog\.json: /)
    assert.match(errors[1], /^mute\.json: .*missing\.wav/)
  })
})

test("explains what is wrong with a pet file", () => {
  const broken = (change) => {
    const pet = blob()
    change(pet, pet.actions.rest)
    return () => parsePet(JSON.stringify(pet))
  }
  assert.doesNotThrow(broken(() => {}))
  assert.equal(parsePet(`\uFEFF${JSON.stringify(blob())}`).name, "Blob")
  assert.throws(() => parsePet("null"), /JSON object/)
  assert.throws(broken((pet) => delete pet.name), /"name"/)
  assert.throws(broken((pet) => (pet.sound = "../../secret.wav")), /"sound"/)
  assert.throws(broken((pet) => (pet.colorways = {})), /at least one colorway/)
  assert.throws(broken((pet) => (pet.colorways.Slime.b = "green")), /color "b" must look like/)
  assert.throws(broken((pet) => (pet.colorways.Jam = { k: "#000000" })), /"Jam" has no color "b"/)
  assert.throws(broken((pet) => (pet.actions = {})), /at least one action/)
  assert.throws(broken((_, rest) => (rest.labels = "resting")), /"labels"/)
  assert.throws(broken((_, rest) => (rest.fps = 0)), /"fps"/)
  assert.throws(broken((_, rest) => (rest.seconds = [5, 1])), /"seconds"/)
  assert.throws(broken((_, rest) => (rest.frames = [])), /"frames"/)
  assert.throws(broken((_, rest) => rest.frames.push(["b", "b"])), /frame 2: every frame must be 2x2/)
  assert.throws(broken((_, rest) => (rest.frames = [["b", "b", "b"]])), /even height/)
  assert.throws(broken((_, rest) => (rest.frames = [["b".repeat(39), "b".repeat(39)]])), /38 pixels wide/)
})
