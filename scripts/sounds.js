// Synthesizes the built-in pets' WAV files into src/pets. Run `node scripts/sounds.js` after changing a recipe.
import { writeFileSync } from "node:fs"

const RATE = 22050
const { sin, PI, min, max, exp } = Math

// A seeded generator keeps the files byte-identical between runs.
let seed = 1
const noise = () => {
  seed = (seed * 48271) % 2147483647
  return (seed / 2147483647) * 2 - 1
}
// Linear interpolation through evenly spaced points, for t from 0 to 1.
const curve = (points, t) => {
  const at = min(max(t, 0), 1) * (points.length - 1)
  const i = min(Math.floor(at), points.length - 2)
  return points[i] + (points[i + 1] - points[i]) * (at - i)
}

// Adds one voice: harmonics of a gliding pitch, weighted towards a gliding formant, plus breath noise.
function voice(out, { at, length, pitch, volume = [0, 1, 0], formant = [1000], harmonics = 1, vibrato = [0, 0], breath = 0 }) {
  let phase = 0
  let low = 0
  const samples = Math.floor(length * RATE)
  for (let i = 0; i < samples; i++) {
    const t = i / samples
    const base = curve(pitch, t) * (1 + vibrato[1] * sin((2 * PI * vibrato[0] * i) / RATE))
    phase += base / RATE
    let sample = 0
    for (let n = 1; n <= harmonics && n * base < RATE / 2; n++) {
      const weight = harmonics === 1 ? 1 : exp(-(((n * base - curve([...formant, formant.at(-1)], t)) / 700) ** 2)) + 0.25 / n
      sample += weight * sin(2 * PI * phase * n)
    }
    low += 0.35 * (noise() - low)
    const index = Math.floor(at * RATE) + i
    out[index] = (out[index] ?? 0) + (sample + breath * low * 3) * curve(volume, t)
  }
}

const repeat = (count, every, make) => Array.from({ length: count }, (_, i) => ({ ...make(i), at: i * every }))

const recipes = {
  // "Meow": the formant opens from "ee" to "ah" and closes to "oo".
  cat: [{ at: 0, length: 0.6, pitch: [520, 720, 690, 600, 430], formant: [900, 2100, 1500, 900], harmonics: 10, volume: [0, 0.8, 1, 0.7, 0], vibrato: [6, 0.015], breath: 0.1 }],
  // Two short barks.
  dog: repeat(2, 0.24, () => ({ length: 0.15, pitch: [300, 420, 190], formant: [700, 1100, 600], harmonics: 14, volume: [0, 1, 0.6, 0.15, 0], breath: 0.4 })),
  // Theremin sweep answered by computer bleeps.
  alien: [
    { at: 0, length: 0.5, pitch: [500, 1300, 700], volume: [0, 0.8, 0.8, 0], vibrato: [14, 0.08] },
    ...[1200, 1800, 1500].map((hz, i) => ({ at: 0.5 + i * 0.08, length: 0.06, pitch: [hz, hz], volume: [0, 0.7, 0.7, 0] })),
  ],
  // Whinny: a falling pitch with a strong, fast tremble.
  horse: [{ at: 0, length: 1.0, pitch: [700, 1150, 1000, 750, 420], formant: [1500, 1900, 1200], harmonics: 10, volume: [0, 1, 0.9, 0.6, 0], vibrato: [13, 0.13], breath: 0.35 }],
  // Two sword strikes: inharmonic partials ringing out.
  knight: [0, 1].flatMap((hit) =>
    [1310, 2090, 3370, 4720].map((hz, n) => ({ at: hit * 0.22, length: 0.5 - n * 0.08, pitch: [hz * (1 + hit * 0.12), hz * (1 + hit * 0.12)], volume: [1, 0.35, 0.12, 0.04, 0], breath: n === 0 ? 0.15 : 0 })),
  ),
  // Three quick squeaks.
  hamster: repeat(3, 0.11, (i) => ({ length: 0.07, pitch: [2300 + i * 150, 3300 + i * 150, 2600], volume: [0, 1, 0.8, 0] })),
  // "Geck-o, geck-o": a rising click followed by a lower croak.
  gecko: [0, 0.36].flatMap((at) => [
    { at, length: 0.08, pitch: [900, 1500], formant: [1800], harmonics: 6, volume: [0, 1, 0], breath: 0.5 },
    { at: at + 0.11, length: 0.15, pitch: [620, 480], formant: [900], harmonics: 8, volume: [0, 0.9, 0.7, 0], vibrato: [45, 0.12], breath: 0.3 },
  ]),
}

for (const [id, voices] of Object.entries(recipes)) {
  const out = []
  for (const item of voices) voice(out, item)
  // Array.from fills the gaps between voices, which are holes, with undefined.
  const samples = Array.from(out, (value) => value ?? 0)
  const peak = samples.reduce((top, value) => max(top, Math.abs(value)), 0)
  const wav = Buffer.alloc(44 + samples.length * 2)
  wav.write("RIFF", 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write("WAVEfmt ", 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20) // PCM
  wav.writeUInt16LE(1, 22) // mono
  wav.writeUInt32LE(RATE, 24)
  wav.writeUInt32LE(RATE * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write("data", 36)
  wav.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((value, i) => wav.writeInt16LE(Math.round((value / peak) * 0.6 * 32767), 44 + i * 2))
  writeFileSync(new URL(`../src/pets/${id}.wav`, import.meta.url), wav)
}
