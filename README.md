<p align="center"><img src="assets/mark.svg" width="74" alt=""></p>

<h1 align="center">MatchCut Studio</h1>

<p align="center"><strong>Turn a script or voiceover into a motion collage reel with Claude.</strong><br>
Get the vertical film and a working editing desk in a single HTML file.</p>

<p align="center"><a href="../../releases/latest/download/MatchCut-Studio.zip"><strong>Download the Claude skill</strong></a> &nbsp; · &nbsp; <a href="../../releases/latest/download/Air-Mail.mp4">Watch the sample</a> &nbsp; · &nbsp; <a href="../../releases/latest/download/Air-Mail.html">Try the studio</a></p>

![MatchCut Studio playing Air Mail with the scene, layers, motion curves, script, mixer and timeline visible](docs/studio.png)

**Start with the demo.** Download `Air-Mail.html` from [Releases](../../releases/latest), open it in desktop Chrome or Edge and press **Showcase**. Scrub through a cut. Hide the plane, change its easing, or solo Sound FX. Choose **Export → Video · MP4** to render your edit. It runs offline.

## Install in Claude

1. Download **MatchCut-Studio.zip** from [the latest release](../../releases/latest). Keep the ZIP intact.
2. With code execution and file creation enabled, go to **Plugins → Add → Upload plugin** and select the ZIP. If your sidebar shows **Customize**, choose **Customize → Skills → + → Create skill → Upload a skill** instead. Check that MatchCut Studio is enabled. See [Claude’s installation guide](https://support.claude.com/en/articles/12512180-use-skills-in-claude).
3. Start a new chat, attach any images or narration, and try a prompt below. Download the resulting HTML and open it locally. Chat previews can block scripts or downloads.

### Claude Code

Extract the release ZIP into `~/.claude/skills/` so the file is at `~/.claude/skills/matchcut-studio/SKILL.md`. For a single project, use `.claude/skills/` there instead. In [Claude Code](https://code.claude.com/docs/en/skills), type `/matchcut-studio` followed by your brief.

## Give it a brief

> Make a 15-second commercial for a night train. Open on a pocket watch, turn its face into a tunnel, then reveal the skyline. Use midnight blue, ivory and signal red. End on “Wake up somewhere new.” Deliver the editable studio and MP4.

> Cut my attached voiceover into a 20-second reel. Keep the spoken words intact. Match the scene changes to the recording, use a different photographic object for each idea and leave space for the final line. Give me the timing sheet too.

Claude plans the beats and prepares artwork using available tools or supplied files. The skill also supports original vector cutouts without an image service. For a voiceover, provide a timed transcript if your environment cannot transcribe audio. The builder adds optional foley. Music and voice need separate recordings or authorized generation tools.

## What moves with the playhead

- **Preview** fills the right side with a 9:16 film. Eight layouts support layered cutouts, headline animation, grain and six incoming transitions.
- **Motion, Layers and Code** show the easing curve, relative movement of each layer and current scene data together.
- **Media bin, script and mixer** connect used assets, line timing, estimated word highlights and independent voice, effects and music controls.
- **Timeline** has scene thumbnails, typography, motion, three waveforms, frame stepping and zoom.

## Run it locally

The HTML builder uses Python 3.9+ and its standard library. From the extracted skill folder or repository root, run the following commands. On systems with `python3`, use that executable.

```sh
python scripts/build.py examples/air-mail.json work/Air-Mail.html
python scripts/build.py examples/espresso.json work/Night-Shift.html
```

Open either generated file in a current desktop browser. No API key, account or server is needed to run the examples. For your own film, follow the [project format](references/project-format.md) and [art direction guide](references/art-direction.md). Change the source project and rebuild for new scenes. In-studio edits stay in the current browser profile.

### Optional command-line export

Use Node.js 20+, npm and an installed desktop Chrome with H.264 and AAC encoding. The optional dependency drives the same browser export as the dashboard. You can set `MATCHCUT_BROWSER` to a compatible browser executable.

```sh
npm ci --ignore-scripts
node scripts/render.cjs work/Air-Mail.html work/Air-Mail.mp4
node scripts/render.cjs work/Air-Mail.html work/Desk.png
node tests/check.cjs work/Air-Mail.html work/Frames.png
```

The renderer reads the original embedded settings in a fresh profile. For edits you have made in the browser, export directly from that tab. MP4 output is 1080 × 1920 at 30 fps. If a chat environment cannot encode video, it can still build the portable studio for local export.

## Privacy and credits

The generated HTML embeds the media used by the project. Anyone with the file can extract that media. Keep private projects out of public repositories and remove sensitive metadata before sharing. Use trusted HTML files and assets you have permission to use. Claude and any optional external media tools have their own data policies.

[MIT license](LICENSE). The original Air Mail illustrations and instrumental music can be reused and modified on the same terms to the extent that the contributors hold rights. Bundled dependencies retain their licenses. Fonts are [Anton](assets/fonts/anton-OFL.txt), [Instrument Serif](assets/fonts/instrument-serif-OFL.txt), [Public Sans](assets/fonts/public-sans-OFL.txt) and [JetBrains Mono](assets/fonts/jetbrains-mono-OFL.txt). Icons come from [Lucide](assets/studio/lucide-LICENSE.txt). Browser export uses [mp4-muxer](assets/studio/muxer-LICENSE.txt).

An independent project for use with Claude.
