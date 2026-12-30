# OpenCode Pets

Animated pixel-art pets for the OpenCode sidebar. Choose from seven pets with four colorways each, or add your own.

![OpenCode session with an orange tabby cat sitting at the bottom of the sidebar](docs/assets/screenshot.png)

| Pet | Colorways | Animations | Sound |
| --- | --- | --- | --- |
| Cat | Orange tabby, Tuxedo, Grey tabby, Siamese | Naps, explores, sits | Meow |
| Dog | Golden retriever, Chocolate lab, Husky, Dalmatian | Wags, trots, digs | Two barks |
| Alien | Little green, Roswell grey, Venusian violet, Martian red | Phones home, hovers in a saucer, collects samples | Theremin sweep and bleeps |
| Horse | Bay, Palomino, Dapple grey, Midnight | Grazes, gallops, rears up | Whinny |
| Knight | Crimson, Azure, Black knight, Golden paladin | Stands guard, marches, swings a sword | Two sword strikes |
| Hamster | Golden, Dwarf grey, Cream, Cinnamon | Nibbles a seed, scurries, runs in a wheel | Three squeaks |
| Gecko | Leopard, Tokay, Day gecko, Crested | Basks on a rock, crawls, licks its eyeball | Two-note call |

## Install locally

Use OpenCode **2.2.3 through 2.7.x**. Add the plugin directory to `~/.config/opencode/cli.json`:

```json
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "plugins": ["C:/development/Opencode-Pets"]
}
```

The plugin has no dependencies to install. To keep the pet still, pass the `animate` option:

```json
{
  "plugins": [{ "package": "C:/development/Opencode-Pets", "options": { "animate": false } }]
}
```

## Use it

1. Open a session in a terminal wide enough to show the sidebar. The pet lives at the bottom of it and hides when the terminal is shorter than 24 rows.
2. Enter `/pet` to choose a pet and colorway. The choice is saved and applies to every open OpenCode window.
3. Click the pet to hear its sound.

## Custom pets

On startup the plugin creates `~/.config/opencode/pets` with a README that explains the file format and includes a working example. Each `.json` file you add there is a pet; run `/pet` to load it. The built-in pets in [`src/pets`](src/pets) use the same format, so you can copy one as a starting point. If you set `OPENCODE_CONFIG_DIR` or `XDG_CONFIG_HOME`, the folder is created in that config folder instead.

## Verify

Run `npm test` for the pet, file format, and folder tests. On Linux, set `PETS_TEST_OPENCODE` to the absolute path of the OpenCode executable to include the integration test, which starts the OpenCode TUI with an isolated config, waits for the cat to appear in the sidebar, then picks a dog with `/pet` and clicks it. CI runs both against OpenCode 2.2.3, 2.4.6, 2.5.1, 2.6.4 and 2.7.0 on every push, and against the latest release on every push and every Monday. A failure on the latest leg is an early warning and doesn't block merges.

The sounds are generated. To change one, edit its recipe in `scripts/sounds.js` and run `node scripts/sounds.js`.
