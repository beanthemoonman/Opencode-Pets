# Custom pets

Each `.json` file in this folder is a pet for the OpenCode sidebar. OpenCode Pets created this folder and this README. It won't overwrite your changes to either.

## Add a pet

1. Save the example below as `blob.json` in this folder.
2. In OpenCode, run `/pet`. The command rereads this folder, so you don't need to restart.
3. Pick one of the colorways listed under **Blob**.

If a file has a mistake, OpenCode shows a warning that names the file and the problem, and the other pets keep working.

```json
{
  "name": "Blob",
  "petted": "♥ wobbling",
  "colorways": {
    "Slime": { "b": "#6fcf5f", "k": "#173315" },
    "Jam": { "b": "#d6457f", "k": "#3a0d20" }
  },
  "actions": {
    "rest": {
      "labels": ["resting", "resting.", "resting.."],
      "fps": 2,
      "seconds": [5, 12],
      "frames": [
        [
          "........",
          "..bbbb..",
          ".bkbbkb.",
          "bbbbbbbb"
        ],
        [
          "........",
          "........",
          ".bkbbkb.",
          "bbbbbbbb"
        ]
      ]
    },
    "slide": {
      "labels": ["sliding"],
      "fps": 6,
      "seconds": [3, 8],
      "move": true,
      "frames": [
        [
          "........",
          "...bbbb.",
          "..bbkbkb",
          "bbbbbbbb"
        ]
      ]
    }
  }
}
```

## Fields

| Field | Meaning |
| --- | --- |
| `name` | The heading in the `/pet` list. |
| `petted` | The text shown for two seconds after you click the pet. |
| `sound` | Optional. The name of a WAV file in this folder, such as `"blob.wav"`, played when you click the pet. Restart OpenCode after replacing a sound that has already played. |
| `colorways` | One or more named palettes. Each maps a single letter to a `#rrggbb` color. Every colorway must define every letter the frames use. |
| `actions` | One or more named animations. The pet starts with the first one, then switches between them at random. |

Each action has these fields:

| Field | Meaning |
| --- | --- |
| `labels` | Text under the pet. With several entries, it moves to the next one on every frame. |
| `fps` | Frames per second, a whole number from 1 to 30. |
| `seconds` | The shortest and longest time the action lasts. |
| `move` | Optional. With `true`, the pet walks back and forth across the sidebar. |
| `frames` | The animation, played in order and repeated. |

A frame is a list of rows with one letter per pixel, and `.` is transparent. Draw the pet facing right; the plugin mirrors it when it walks left. All frames of a pet must be the same size, at most 38 pixels wide and 28 pixels high, with an even height. The built-in pets are 16x12. A pet hides when the terminal has fewer rows than 18 plus half its height, so a 12-pixel pet needs 24 rows and a 28-pixel pet needs 32.

A custom pet with the same file name as a built-in one replaces it: `cat.json`, `dog.json`, `alien.json`, `horse.json`, `knight.json`, `hamster.json` or `gecko.json`.
