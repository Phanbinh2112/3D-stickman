---
name: cartoon-short
description: Make a complete ~60 s vertical (1080x1920, 30 fps) cartoon YouTube Short in the Remotion + three.js project, from story idea to finished mp4 - hand-inked bean characters in a toon-shaded 3D world, Kokoro narration, one-word captions, synthesised sound effects, live preview. Use when the user asks for a new Short, cartoon video, story video, "another one like the Atlantic letter", or changes to an existing Short.
---

# Cartoon Short (Remotion)

Project: `E:\Project\3D-stickman\experiments\cartoon_test` (called PROJECT below). Finished example: `src/atlantic/` -> `out/atlantic_letter_short.mp4`.
This skill's `template/` holds a copy of that working code, in case the project version is changed or lost. To restore it: copy `template/` to a new folder, run `npm install`, and copy in or regenerate `public/atlantic/` (voice clips and `sfx.wav` are not in the template). `voice.py` always writes to PROJECT and needs the Kokoro files in `E:\Project\3D-stickman\assets\models`.

The user is not a programmer: talk about scenes and times ("at 0:42"), not code. Stop for approval at the two gates.

Read `references/craft.md` before writing the script and again before building. It holds the numbers for story, shots, camera, acting and gag timing.

## 1. Story and script
- Pick a true, odd story with one physical act that fits in a sentence, a hidden reason, and one payoff image. Funny everyday stories are fine too if the user wants them.
- Do not check whether a story has already been used on YouTube or elsewhere, and do not reject or warn about ideas for that reason (the user's choice). When asked for ideas, just give a list with a pick. Still check that the facts are true before scripting.
- 200-235 words, one sentence or beat per line, about 20 lines. At the default speed 232 words came out at 65 s.
- Shape: act in the first 3 seconds -> people mock it -> "You see," stakes -> things get worse -> the clever idea -> "You see," why it worked -> payoff. The last word is the payoff; nothing comes after it.
- Third person ("he"), past tense, short words, few numbers. No real names, no call to action.
- Offer 2-3 titles (4-7 words, no question mark) and say what frame 0 shows, since that is the picture people see in the feed.
- In `E:\Project\3D-stickman\stories\<story>\` save `script.txt` (one line per scene), the character pictures and `SOURCES.md`: a fact -> source table, what is unconfirmed, and what was invented for comedy.

**Gate 1: show the script and character pictures. Wait for approval before recording the voice.**

## 2. Voice and timing
`py -3.12 <skill>/scripts/voice.py <story> <path to script.txt>`
Writes `public/<story>/a01.wav...` and `src/<story>/timing.json` (every word timed, spelling from the script). Options: `--voice am_adam --speed 1.12`. Check that "guessed" is 0 or close to it. Changing any script line means running this again.

Then `py -3.12 <skill>/scripts/mouths.py <story>` writes `src/<story>/mouth.json`: the talking-mouth shape for every spoken frame. Run it again whenever the voice changes.

## 3. Build
Make `src/<story>/` with its own `Story.tsx`, following `src/atlantic/Atlantic.tsx`. Import what is shared; do not copy it:
- `../atlantic/cast`: `Person`, `LOOKS`, prop drawing (`shape`, `line`, `oval`). A new character is a new `Look` (hat, coat, moustache, colours). Units: head radius 1, feet at 4.9, y down.
- `../atlantic/world`: moods (`day june jan storm gold hut`), the sea, island, hut and beach. Put new sets in the story's own file.
- `Card` from `../characters`: any flat drawn object (sign, ship, animal, map).
- `../acting`: `alive`, `talking`, `take`, `windUp`, `popIn`. The Atlantic scenes were made before these existed, so do not copy their frozen poses.

Write the shot list first (see `craft.md`). Each scene is a `Stage` function: `api.cam(set, mood, camera)` first, then `api.put(person, x, z, pose)` and cards. Time everything to words with `W("a04", 1)`, never to typed-in frame numbers. Register the video in `src/index.tsx`.

What makes it work:
- One clear gag per line, landing on its key word. At least 6 places and 2 kinds of light.
- Every character goes through `alive(pose, f, seed)` with its own seed. A character quoted by the narrator also goes through `talking(pose, track, f, from, to)` for just those words; otherwise mouths stay as posed.
- The camera moves, lands before the key word, then holds. A new framing about every 2 s: cut on each new line, and give long lines a second framing.
- Portrait is narrow: at 4 m only about 1.7 m fits across. Keep people within x = +/-0.5 and check edges for cropped hats, sails and signs.
- When the camera looks toward +z (the village), left and right swap.
- Keep `blur` at 1.5-3 and focus on the faces when something matters far behind them.
- Captions sit at y = 1430-1610; keep important things above that.
- Sea waves cover low ground: lower `amp` or raise the beach.

Sound: copy `sfx_atlantic.py` to `sfx_<story>.py` and re-time the effects to the new words. All effects are generated, so there are no licences.

## 4. Live preview
`preview_start` with the name `remotion-preview` (in `E:\Project\3D-stickman\.claude\launch.json`), then open `http://localhost:3123/<CompositionId>`. It updates as files are saved.

## 5. Check stills
From PROJECT: `node stills.mjs 0,60,120 <CompositionId>` (about 1-2 s a frame), then
`py -3.12 <skill>/scripts/sheet.py sheet.png 0,60,120`. Look at 2 or more frames of every scene, at the moment of each gag. Fix, then look again. Also run `npx.cmd tsc --noEmit -p .`

**Gate 2: let the user watch the preview before the final render.**

## 6. Render and check
```
npx.cmd remotion render src/index.tsx <CompositionId> out/<name>.mp4 --gl=angle --codec=h264 --crf=17 --log=error
py -3.12 <skill>/scripts/finish.py out/<name>.mp4 src/<story>/timing.json
py -3.12 <skill>/scripts/measure.py out/<name>.mp4 src/<story>/timing.json
```
`measure.py` compares length, pace, framings, brightness and colour with the guide ranges and lists jerky camera moves. LOOK means look at it, not that it must change. For a version the user has already seen, render to a new name (`_v2`).

Run the render in the background. `finish.py` raises the sound to about -14 LUFS without touching the picture, then reports black, frozen and glitchy frames. Jumps at lightning, stamps and pops are expected; compare each reported frame with the scene code before calling it fine.

## 7. Music
`py -3.12 <skill>/scripts/music.py out/<name>.mp4 E:\Project\3D-stickman\assets\music\Carefree.mp3 out/<name>_music.mp4 --swell <seconds of the reveal>`
Lays one quiet track (-31 LUFS) under the finished sound, 3 dB louder from the reveal, picture untouched, always a new file. Give the user both versions. Tracks and their credit lines are in `E:\Project\3D-stickman\assets\music\CREDITS.txt`: always paste the credit for the user to put in the video description, because the licence requires it. Ask before downloading another track, and add its credit to that file.

## Tell the user honestly
You cannot watch motion or hear sound: ask them to play it once with sound. List unconfirmed facts. Uploading is theirs to do. Remotion is free for individuals and small teams; larger companies need a licence.
