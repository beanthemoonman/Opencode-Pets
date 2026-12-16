/** @satisfies {import('@opencode/plugin/tui').Plugin.Definition} */
export default {
  id: "opencode-pets",
  async setup(context) {
    const { setup } = await import("./pet.tsx")
    return setup(context)
  },
}
