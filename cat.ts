export type Action = "nap" | "walk" | "sit"

export const WIDTH = 16

export const COLORS: Record<string, string> = {
  o: "#e8954a",
  d: "#b5652a",
  w: "#fff1dc",
  k: "#2b1d16",
  p: "#f29aa5",
}

// One character per pixel, "." is transparent. Two pixel rows share one terminal row.
const walkBody = [
  "...........o..o.",
  "o..........oooo.",
  "o.........oooooo",
  "o.........okooko",
  "oo........ooopoo",
  ".oodoodoooowwww.",
  "..odoodooooooo..",
  "..ooooooooooww..",
  "..oooooooooowo..",
  "..oowwwwwwwooo..",
]

const sitTop = ["....o....o......", "....oo..oo......", "....oooooo......"]
const sitMiddle = ["....ooppoo......", "....wwwwww......", ".....oooo.......", "....oooooo......", "....oowwoo......"]
const eyesOpen = "....okooko......"
const eyesClosed = "....odoodo......"
const tailUp = ["o...oowwoo......", "oo..oowwoo......", ".ooowwoowwo....."]
const tailDown = ["....oowwoo......", "....oowwoo......", "oooowwoowwo....."]

export const FRAMES: Record<Action, string[][]> = {
  nap: [
    [
      "................",
      "................",
      "................",
      "................",
      "................",
      "...........o..o.",
      "....ooooo..oooo.",
      "..oodoodoooooooo",
      ".ooodoodookkokko",
      ".ooooooooooopooo",
      ".ooooooooowwwww.",
      "..wwdddooooooo..",
    ],
  ],
  walk: [
    [...walkBody, "..oo.oo..oo.oo..", "..w...w..w...w.."],
    [...walkBody, "...ooo....ooo...", "...w.w....w.w..."],
  ],
  sit: [
    [...sitTop, eyesOpen, ...sitMiddle, ...tailUp],
    [...sitTop, eyesOpen, ...sitMiddle, ...tailDown],
    [...sitTop, eyesOpen, ...sitMiddle, ...tailUp],
    [...sitTop, eyesClosed, ...sitMiddle, ...tailUp],
  ],
}

export function mirror(frame: string[]) {
  return frame.map((row) => [...row].reverse().join(""))
}

export const FPS: Record<Action, number> = { nap: 1, walk: 6, sit: 2 }
// Shortest and longest duration of each action, in seconds.
const SECONDS: Record<Action, [number, number]> = { nap: [8, 20], walk: [4, 12], sit: [5, 12] }

export type Cat = { action: Action; ticks: number; x: number; left: boolean }

export const START: Cat = { action: "nap", ticks: 3, x: 0, left: false }

// Advances one tick; when the current action runs out, picks a different one at random.
export function step(cat: Cat, range: number, random = Math.random): Cat {
  if (cat.ticks <= 1) {
    const others = (Object.keys(FRAMES) as Action[]).filter((action) => action !== cat.action)
    const action = others[Math.floor(random() * others.length)]
    const [min, max] = SECONDS[action]
    const ticks = Math.round((min + random() * (max - min)) * FPS[action])
    return { ...cat, action, ticks, left: action === "walk" ? random() < 0.5 : cat.left }
  }
  const next = { ...cat, ticks: cat.ticks - 1 }
  if (cat.action !== "walk") return next
  const left = cat.x <= 0 ? false : cat.x >= range ? true : cat.left
  return { ...next, left, x: cat.x + (left ? -1 : 1) }
}
