# Project format

Save UTF-8 JSON beside the source media. Build with `python scripts/build.py project.json Studio.html`. Use a fresh output name or supply `--force` to replace a generated file. Scene durations determine the length of the film. Audio starts at zero and is trimmed at the end of the last frame. Short tracks end in silence.

## Small playable example

```json
{
  "name": "Outbound",
  "poster": 1.05,
  "scenes": [
    {
      "name": "Launch",
      "seconds": 2.5,
      "title": "TAKE OFF",
      "line": "Give that idea some altitude.",
      "kicker": "Today,",
      "layout": "flight",
      "background": "sky",
      "art": ["plane", "cloud"],
      "emotion": "delighted",
      "pause": 0.2
    },
    {
      "name": "Signoff",
      "seconds": 2,
      "layout": "type",
      "background": "desk",
      "title": "WRITE IT.",
      "transition": "paper"
    }
  ]
}
```

## Project fields

| Field | Value |
| --- | --- |
| `name` | Required project title, 1–64 characters. |
| `scenes` | Required ordered list of 1–30 shots. Total length up to 90 seconds. |
| `poster` | Initial preview time in seconds. Pick a settled frame before the end. Play starts at zero. |
| `colors` | Five `#RRGGBB` colors in order of paper, accent, ink, blue or contrast, highlight. |
| `assets` | Object mapping up to 64 unique IDs to file paths or inline illustrations. |
| `audio` | Optional object with `voice`, `music` and/or `sfx` mapped to MP3, WAV, M4A or Ogg paths. Use browser-decodable codecs. |
| `effects` | Boolean. Defaults to true. Synthesizes transition foley if no `sfx` is supplied. |
| `captions` | Boolean. Defaults to false. Shows five-word groups, timed by estimated word length. |

Use local JPEG, PNG or WebP files. Use relative paths within the manifest's folder. The builder follows symlinks and rejects paths resolving outside it. Each media file can contain up to 30 MB, with a combined limit of about 120 MB. Prefer compressed files for smoother playback. Use a portrait background and transparent foreground cutouts. A flattened photo used as a hero retains its rectangular edges.

```json
{
  "assets": {"coffee": "images/cup.webp", "cafe": "images/counter.jpg"},
  "audio": {"voice": "sound/read.mp3", "music": "sound/bed.wav"}
}
```

This is a fragment to merge into a project. Use `"background": "cafe"` and `"art": ["coffee"]` to display these assets. IDs start with a lowercase letter and use up to 28 lowercase ASCII letters, digits, underscores or hyphens. Reserved IDs include the built-ins, `paper`, `type`, `art`, `details`, `constructor` and `prototype`.

For inline art, replace a file path with an array of 1–100 `["#RRGGBB", "path"]` pairs. Each path uses SVG path data up to 8192 characters in a 1000 × 1000 square. Use standard decimal numbers and closed, filled shapes. Layers paint in array order, back to front. Only path data is accepted. For example, this draws a gold diamond with a red facet.

```json
{
  "assets": {
    "gem": [
      ["#ffd84d", "M500 30L955 500L500 970L45 500Z"],
      ["#ff4031", "M500 30L955 500L500 970Z"]
    ]
  }
}
```

Bundled example props are `letter`, `mailbox`, `plane`, `typewriter`, `glider`, `stamp`, `butterfly`, `cloud` and `seal`. The built-in environments are `sky` and `desk`.

## Shot fields

| Field | Meaning |
| --- | --- |
| `title` | Required headline, 1–38 characters. An optional single newline sets the break. Keep each line short. |
| `seconds` | 0.6–15, rounded to a whole number of frames. Defaults to 2.25. |
| `name` | Timeline label up to 32 characters. Defaults to a short version of the title. |
| `art` | An ordered array of IDs. First is the hero, followed by up to four supporting props. Only `type` can omit art. Use each ID once per shot including the background. |
| `background` | An asset ID. Defaults to `sky`. The image fills the frame and drifts behind the objects. |
| `layout` | `cover` for a full-bleed opener, `card` for a taped print, `poster` for a framed color block, `orbit` for satellites, `flight` for a dashed trajectory, `stamp` for impact, `window` for an upper medallion or `type` for oversized text. |
| `transition` | Incoming `push` from the right, `pan` from the left, `rise` from below, circular `iris`, torn `paper` or a single light `flash`. Defaults to push. First shot opens directly. |
| `ease` | `Back`, `Smooth`, `Expo` or `Linear`. Defaults to Back. |
| `kicker` and `note` | Optional italic lead-in up to 44 characters and printed label up to 55. |
| `line` | Spoken line up to 180 characters. Defaults to the headline. |
| `emotion` and `pause` | Delivery direction up to 40 characters and trailing silence in seconds. Leave at least 0.3 s for speech. Defaults to bright and 0.1 s. Affects the timing guide and highlights. Edit recorded audio separately. |
| `sound` | Optional cue description for the inspector, up to 40 characters. Actual audio comes from the tracks and built-in foley. |

## Editing and export

Use the timeline to seek, Space to play, arrows to step, Shift plus arrows to move between scenes, C for captions and F for a focused preview. Click a layer to hide it or open Transform to reposition the scene. Click a channel name to import local recordings. Solo and mute affect video export. Script edits change captions and directions. Change the source JSON and rebuild for new choreography, headline text or timings.

The browser saves working edits locally when storage is available. Imported audio and edits stay in that browser. Exported project data is an inspection snapshot without media. Keep the original source JSON and media for rebuilding. The command-line renderer uses a fresh browser profile and the initial embedded settings. Use the dashboard's Export button to render interactive edits.

The browser exporter needs H.264 and, for sound, AAC encoding. If a browser lacks these codecs, try a current desktop Chrome or Edge installation. `MATCHCUT_BROWSER` can point the optional renderer to an installed compatible browser executable. The included fonts cover Latin text. Check fallback fonts and headline width for other scripts.
