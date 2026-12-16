import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { stripVTControlCharacters } from "node:util"

const binary = process.env.PETS_TEST_OPENCODE
// The TUI needs a terminal, which util-linux's script provides.
const skip = !binary || process.platform !== "linux"

test("OpenCode loads the plugin, creates the pets folder, and shows the cat in the sidebar", { skip, timeout: 60_000 }, async () => {
  const root = await mkdtemp(path.join(tmpdir(), "pets-opencode-"))
  const env = { ...process.env, HOME: root, PETS_TEST_API_KEY: "local-test", PETS_TEST_OPENCODE: binary, TERM: "xterm-256color" }
  delete env.OPENCODE_CONFIG_DIR
  for (const key of ["DATA", "CONFIG", "STATE", "CACHE"]) env[`XDG_${key}_HOME`] = path.join(root, key.toLowerCase())
  const config = path.join(root, "config", "opencode")
  await mkdir(config, { recursive: true })
  await writeFile(path.join(config, "cli.json"), JSON.stringify({ plugins: [fileURLToPath(new URL("../", import.meta.url))] }))
  // The sidebar only needs a session, so the model may be unreachable.
  await writeFile(
    path.join(root, "opencode.json"),
    JSON.stringify({
      model: "pets-test/test",
      providers: {
        "pets-test": {
          env: ["PETS_TEST_API_KEY"],
          package: "@opencode/ai/providers/openai-compatible",
          settings: { baseURL: "http://127.0.0.1:9/v1" },
          models: { test: { limit: { context: 32768, output: 4096 } } },
        },
      },
    }),
  )

  // A private server avoids the fixed port of the background service, which may already be running.
  const command = 'stty cols 180 rows 45; exec "$PETS_TEST_OPENCODE" --standalone --prompt hello'
  const terminal = spawn("script", ["-qec", command, "/dev/null"], { cwd: root, env })
  const exited = once(terminal, "exit")
  let output = ""
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(`No cat after 45 seconds:\n${stripVTControlCharacters(output).slice(-4000)}`)), 45_000)
      const finish = (settle, value) => {
        clearTimeout(timeout)
        settle(value)
      }
      terminal.stdout.on("data", (data) => {
        output += data
        if (/napping|exploring|sitting/.test(stripVTControlCharacters(output))) finish(resolve)
      })
      exited.then(([code]) => finish(reject, Error(`OpenCode exited: ${code}\n${stripVTControlCharacters(output)}`)), reject)
    })
    await access(path.join(config, "pets", "README.md"))
  } finally {
    terminal.kill()
    await exited
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
})
