# Craft guide: story, camera, acting (all frame counts at 30 fps)

Taken from the Rick kit's guides and its two PDFs, converted from 24 fps. The story numbers were measured on 31 Shorts from one channel: good defaults, not proof of what gets views. In that study the look, pace and loudness were the same in hits and flops; topic, first sentence and title were what differed.

## Story
- **Idea test:** (1) a true event; (2) one physical act with a specific object, sayable in 20 words; (3) a hidden reason explainable in 2 plain sentences; (4) one picture where that reason pays off. If one is missing, say so when pitching. True stories did better than made-up ones (median 9.9M against 3.9M views).
- **First sentence:** "He/They/A man [did a strange thing] with [an object]." 20 words at most, about 12 words inside 3 s, speech from the first frame. Not a question, not "you".
- **Beats, % of the length:** act 0-5, people laugh or doubt 5-12, "You see," and the stakes 12-30, it gets worse 30-60, the turn 60-70, the reason 70-92 (often a second "You see,"), payoff 92-99.
- 200-245 words, 3.6-3.8 words a second, 55-66 s, 1-5 exact numbers. Dialogue is quoted in the narrator's voice.
- **Ending:** the last word is the payoff and the last picture shows it happening. Then 0.5-0.95 s of moving picture and stop.
- **Title:** 4-7 words, no question mark: "The [Object] That [Did Something]" or "Why [Group] [Did an Odd Thing]". Avoid "The Science Behind", "Actually Work", "Every...", "Would You".
- **Frame 0 is the picture people see in the feed:** the hero in the middle of the act, the key object large, the place readable, the first caption word showing.

## Shot list (write it before building)
For each line: the subject, shot size, the word the camera lands on, the gag, what else moves.
- A new framing about every 2 s (20-28 a minute), none over 6 s. A long line needs two framings.
- Mix: full bodies 35%, waist up 30%, a readable prop close-up 16%, chest up 8%, wide aerial 6%, face 3%.
- The viewer sees what the voice is naming. One idea per shot. The subject fills 25-50% of the height and still reads at 64 px tall.
- 6 or more places, 2-3 colour palettes, and the light changes with the story (day, then storm or sunset, then night or warm indoors).
- Average brightness 130-170 and colour strength 95-130 out of 255. Shadows blue or violet, no pure black except ink.
- Story words belong on objects (signs, letters, labels), at least 5% of the height, on screen 1 s + 0.3 s a word, never under 2 s. At most 5 things in a diagram, added one at a time.
- Backgrounds stay busy: extras, birds, smoke, flags, all slower than the main action.

## Camera
- **Move, land, hold.** Land 8-15 frames before the key word or payoff, easing out over at least 15 frames. Then stay almost still through the payoff and the reaction.
- A push-in ends where something can be read, usually waist up or a prop, and holds 0.5-3.5 s.
- Speed in frame widths a second: holds drift 0.02-0.08, normal moves up to 0.3, a fast swoop up to 0.6. Zoom at most 8% a second, 25% in a fast pull-out.
- Two moves in a row are one curve, or overlap by 25-50%. Stopping dead and starting again looks like a hitch.
- **Out and back:** pull off the subject to show the whole place on the big noun, hold, come back.
- **Time passing:** lock the frame and change the light, clouds and objects inside it.
- A new place opens wide with something moving toward the camera. Change place with a cut on an action, a move, or an object crossing the lens. No crossfades.

## Acting (helpers in `src/acting.ts`)
| Rule | Numbers | Helper |
|---|---|---|
| Nobody ever freezes: breathing, blinks, head drift, a different seed each | blink every 2-5 s | `alive(pose, f, seed)` |
| A character speaking their own line moves their mouth | from `mouth.json` | `talking(pose, track, f, from, to)` |
| Wind up the other way before a big action, then overshoot | 5-10 frames, 10-20 for a big one | `windUp(f, at)` |
| Surprise: squash, stretch with huge eyes, settle | 5 / 9 / 9 frames | `take(pose, f, at)` |
| Props never switch on in one frame | 12 frames | `popIn(f, at)` |

- One key pose per idea, landing 3-5 frames before the stressed word and held at least 15. Change pose in 8-15 frames, never more than 3 a second.
- Parts do not stop together: body, then head 3 frames later, then hat or held prop 3-5 frames after that.
- Push poses 1.5-2 times past real. Arms clear of the body, and never both doing the same thing.
- Landings squash 10-25% for 3-5 frames. Faces change in 2-3 frames.
- Walks: legs driven by distance travelled, not time, about 15 frames a step (brisk 10-12, tired 20).
- **Double take:** glance, look away 8-12 frames, snap back, take.
- **Gag timing:** setup held 1 s or more, a still beat of 8-15 frames, payoff in 5-12, reaction held 25-45. Make the gag prop absurdly big. Nothing else moves faster than the gag.

## Sound
- Voice about -14 LUFS, peak about -2 dB. One quiet effect per visible action, on its exact frame, well under the voice.
- The studied Shorts nearly all had one calm music bed about 17 dB under the voice, a little louder at the reveal. Use `scripts/music.py` (see SKILL.md, step 7). Never download another track without the user's OK.

## Changing a version the user has seen
Make the smallest change that fixes each note, leave the rest alone, and render to a new name (`_v2`), never over the old file.
