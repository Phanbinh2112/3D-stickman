# Cartoon YouTube Shorts

To make a new Short, open Claude in this folder and type `/cartoon-short` followed by your idea.

| Folder | What it holds |
|---|---|
| `experiments/cartoon_test/` | The cartoon project. Finished videos are in its `out` folder |
| `stories/` | Scripts, sources and character pictures |
| `assets/models/` | The Kokoro voice (needed) |
| `assets/music/` | Background music and the credit text to paste into YouTube |
| `scripts/` | Voice helpers (`common.py` is needed) |
| `.claude/skills/cartoon-short/` | The skill and a backup copy of the working code |

`node_modules` inside the cartoon project is large, but previews and videos do not work without it. If it is deleted, run `npm install` there to get it back.
