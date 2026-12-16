import assert from "node:assert/strict"
import { test } from "node:test"
import { COLORS, FRAMES, mirror, START, step, WIDTH } from "./cat.ts"

test("every frame is 16x12 and uses known colors", () => {
  for (const frame of Object.values(FRAMES).flat()) {
    assert.equal(frame.length, 12)
    for (const row of frame) {
      assert.equal(row.length, WIDTH, row)
      for (const pixel of row) assert.ok(pixel === "." || COLORS[pixel], `unknown pixel ${pixel}`)
    }
  }
})

test("the cat does everything, never repeats an action, and stays in range", () => {
  const seen = new Set<string>()
  let cat = START
  for (let tick = 0; tick < 20_000; tick++) {
    const next = step(cat, 22)
    assert.ok(next.ticks >= 1)
    assert.ok(next.x >= 0 && next.x <= 22)
    assert.ok(Math.abs(next.x - cat.x) <= 1)
    if (cat.ticks <= 1) assert.notEqual(next.action, cat.action)
    else assert.equal(next.action, cat.action)
    seen.add(next.action)
    cat = next
  }
  assert.deepEqual([...seen].sort(), Object.keys(FRAMES).sort())
})

test("mirror flips each row", () => assert.deepEqual(mirror(["ab.", "..c"]), [".ba", "c.."]))
