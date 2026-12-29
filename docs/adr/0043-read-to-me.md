# ADR 0043: Read to me, a level's words read aloud on the device

- Status: **Accepted** 2026-12-28, as built: proposed on 2026-12-26 on a branch of its own, and the
  maintainer said yes to it on the page where every idea of those days was shown. Live since
  that day (PR #371, in with #382; released with #400).
- Date: 2026-12-26
- Builds on:
  - [ADR 0022](0022-learn-course.md): a Learn level, its goal, its hints and what its check says;
  - [ADR 0029](0029-languages.md): English and Thai, and blocks that stay English in Thai until they
    are translated;
  - [ADR 0023](0023-make-your-own-level.md): levels made on the page, in their maker's own words.

## Context

A child of 6 to 9 can move blocks and watch a robot before they can read "Go round the road works,
then stop inside the Blue house". Today a grown-up has to sit beside them and read. The site's
pictures carry much of a level, but its goal, its hints and what the check says after a run are
sentences.

Browsers have a voice of their own: the Web Speech API's `speechSynthesis`
([specification](https://webaudio.github.io/web-speech-api/#tts-section),
[MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis)). It needs no download, no
key and no permission. It has one trap: **some of its voices are made on a server**, and then the
text goes there.

## Decision

**D1. A small loudspeaker beside three texts of a Learn level:** the goal, each hint that is open,
and what the run's check says. It reads only when pressed. A second press stops it, and so do Run,
another text's loudspeaker, another language, the blocks' language, another level, leaving the page
and hiding the tab. It is never on by itself, and it is not one of the sound switches: those are
about sounds that come unasked.

**D2. Only a voice on the device, and only when the browser says so truthfully.** Nothing a child
reads or writes here may leave the device.

- A voice is used only with `localService === true`, which "is true for voices supplied by a local
  speech synthesizer, and is false for voices supplied by a remote speech synthesizer service"
  ([specification](https://webaudio.github.io/web-speech-api/#dom-speechsynthesisvoice-localservice)).
- **On Android no browser can say.** Android's own speech engine speaks there and may use the
  network, in Thai too. It must stay on the device only when an app asks for that
  ([TextToSpeech.java](https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-15.0.0_r1/core/java/android/speech/tts/TextToSpeech.java#638)),
  and neither Chromium nor Firefox does: they set the language, and the engine takes its default
  voice. Chromium even calls every voice local
  ([tts_android.cc](https://github.com/chromium/chromium/blob/a446665c4a7cb511d40795d67ce5ef85728bb7cc/content/browser/speech/tts_android.cc#L122-L141)).
  So no voice is used on Android. The browsers' lines are cited in `src/lib/speech/voices.ts`.
- Never a voice of another language, and never an utterance without a voice: the browser would then
  take its own default, which may be a remote one.
- A voice on the device that shares its name with a remote one is not used, since Chromium asks for
  a voice by its name.

Where no voice is left, the loudspeaker stays in its place, greyed, and says why: a tooltip for a
mouse, a small note when it is pressed.

| Browser                        | English          | Thai                                      |
| ------------------------------ | ---------------- | ----------------------------------------- |
| Safari on Mac, iPhone and iPad | the device's own | the device's own (Kanya, Narisa)          |
| Chrome and Edge on a computer  | the device's own | where the system has one (Pattara, Kanya) |
| Firefox on a computer          | the device's own | where the system has one                  |
| Every browser on Android       | off, "not said"  | off, "not said"                           |

The table is read from the browsers' source and from
[Readium's list of voices](https://github.com/readium/speech/tree/195b2e2547ac19e0269b0645810006bc30c80ebb/json).
**No real device has been tried yet.**

**D3. The spoken text is made from the shown one** by rules with tests (`src/lib/speech/spoken.ts`):

- numbers with units and signs are said as words, in both languages: "450 mm" is "450 millimetres",
  "90°" is "90 degrees", "⊕" is "plus", "↻" is "clockwise"; a unit test runs every level's goal and
  hints and every sentence of the check through it, and fails on a sign without a word;
- "MatPilot" is said แมทไพลอท in Thai, as the maintainer's films say it;
- a long text is cut into sentences, spoken one after the other;
- nothing but letters, digits and pauses reaches the voice, so no markup can.

**D4. English block words in a Thai text are read by the English voice, if the device has one.** The
blocks start in English in Thai, so most Thai hints quote them. Each quote in the other language is a
piece of its own; with no English voice on the device the Thai voice reads the whole sentence. Only
quotes are split off: a Latin name outside one (a port, a variable) stays with the Thai voice. This
was the simplest rule that never leaves a word unread.

**D5. The voice is chosen, not taken.** macOS lists bells, bubbles and robots among its English
voices, "Albert" first, and Safari marks every voice as the default. So: Apple's plain voices first,
then the device's default, then the first in the list; robotic ones last; novelty ones never. It
reads at 0.9 of the voice's own speed.

**D6. No new dependency, no recorded sound, no request, and the Content-Security-Policy as it was.**
The logic is `src/lib/speech/` (pure; the browser's object is handed in), one hook
(`src/hooks/useReadAloud.ts`) and one button (`src/components/ReadAloud.tsx`).

## Consequences

- A child who cannot read yet can hear what to do, and what went wrong, and try again alone.
- How good it sounds is the device's. A Thai voice may read a word oddly, and MatPilot cannot mend
  that beyond how it writes the text.
- On an Android phone or tablet the loudspeaker is greyed, in every browser. That is the price of
  D2.
- A new sign in a level's words needs its word in both languages; the unit test names it.

## Left out

- **The blocks.** A child who cannot read cannot read a block's words either. The block help card has
  a moving picture; reading its words aloud would be the next step.
- The story above the goal, a predict level's question and its choices, a guide's steps, a judge
  level's request and answer, and the notices beside Run.
- Races ([ADR 0040](0040-race-levels.md)): made of pictures and keywords on purpose.
- The sign over the robot when a run ends. On a phone it is what a child sees first, while the
  loudspeaker is with the full words above the robot.
- Highlighting each word as it is said: browsers do not all report words.
- A choice of voice or speed.
- Recorded voices, as the lesson clips have: over a thousand texts in two languages, recorded again
  at every change.
