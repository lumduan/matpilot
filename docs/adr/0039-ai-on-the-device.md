# ADR 0039: AI on the device: a helper that asks, and never gives the answer

- Status: **Accepted** 2026-12-24, D1 to D7 as recommended ([below](#decisions-for-the-maintainer)).
  26a, unit 1's seven levels with nothing to push, is built
  ([as built](#as-built-26a-2026-12-24)), and goes to the dev site on the maintainer's yes of
  2026-12-28 (PR #359). On a phone it stands under the blocks, and its conversation right under the
  robot it talks about, since the page's order there changed (PR #381). There it shows the child's
  newest answer and what follows it, and **Show earlier** the rest, so that the robot stays in view.
  26b, the other levels with nothing to push, is built ([as built](#as-built-26b-2026-12-29)).
- Date: 2026-12-24
- Builds on:
  - [ADR 0022](0022-learn-course.md): a level's goals, checked from the run; its solution, never
    shown; its hints;
  - [ADR 0023](0023-make-your-own-level.md): a made level's proof, which already runs a program in
    the page without the editor;
  - [ADR 0024](0024-offline-app.md): the offline copy, which holds everything this helper needs;
  - [ADR 0028](0028-step-through-a-run.md): every block, reading and variable of a run;
  - [ADR 0029](0029-languages.md): English and Thai.
- Meant to take the place of [ADR 0015](0015-ai-helper.md)'s helper (a provider's AI with an
  adult's key), step by step ([D](#d-the-old-ai-helper)). ADR 0015 stays in force until the
  maintainer has tried 26a and 26b and says so (D6).

## Context

**The maintainer's rules**, 2026-12-24 (translated from Thai), which they call important:

1. The AI must not connect to the outside. Simple AI, on the user's own machine.
2. AI is a helper and an adviser. It does not do the whole job while the person does not think.
3. What matters is people working **together with** AI, not AI working instead of them.

The same day they gave the direction: "We already know the answers, because we made the problems.
Could we make a simple AI helper ourselves? No key or anything, just built into MatPilot." Later
that day they **agreed with the whole direction**:

- a built-in helper with four steps: ask first, point at the place, name the idea, give another
  example of the same idea;
- no step that gives the answer, and an automatic test that catches a leak;
- it finds the place by trying small changes to the **child's own** program;
- it takes the old AI helper's place once they have tried it and like it;
- beside it, every lesson and video gets a ready-made text that the learner **copies** to an AI app
  of their own choice. MatPilot connects to nothing.

**What the page already knows, on the device:** the level's goals, what each one missed by
(`src/lib/learn/check.ts`), every block that ran with its time and the robot's place
(`src/lib/sim/stepping.ts`), and a simulation that gives the same result every time.

**The mistake to avoid.** Comparing a child's program with our stored solution calls a different,
right way wrong. On MatPilot any way that reaches the goal is right (ADR 0022).

## In short

- **Build the helper from rules and trying, not from a language model.** It is small, works
  offline on every device the simulation runs on, speaks Thai as well as English, and cannot say
  anything we did not write.
- **It was measured before being recommended** ([Measured](#measured-does-trying-find-the-place)): in
  levels with nothing to push it pointed at the right block for 3 of 4 planted mistakes, almost never
  at a wrong one, and otherwise did not know. On the course's own repair levels it found about half.
  Where there are objects to push it is **too slow today**.
- **"Never gives the answer" is built in, not promised:** the part that talks is never given the
  change that was found, and a test runs it over every level.
- A small model the child trains is a good **lesson** for later (26h). A language model in the page
  is **not** recommended now.

## A. What "AI on the device" can be

|                              | a. Rules and trying (this ADR)                                          | b. A small model the child trains                                          | c. A language model in the page                                    |
| ---------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| What it is                   | tries small changes in the simulation; people's rules choose a question | nearest neighbour, a decision tree or a tiny network, from sensor readings | 135 million to 2 billion numbers, made elsewhere, that write text  |
| Devices                      | every device that runs the simulation today                             | every device                                                               | a recent computer; few phones and tablets; most school laptops not |
| Extra download               | none beyond its code and words                                          | none beyond its code                                                       | 204 MB to 1.1 GB                                                   |
| Offline                      | yes, in today's copy                                                    | yes                                                                        | after that download                                                |
| Thai                         | yes, every sentence written by people                                   | yes, it has no words of its own                                            | weak at the sizes a page can hold                                  |
| Can it be wrong?             | yes: it can look at the wrong place, or find nothing. It says so        | yes, and that is the lesson                                                | yes, and it sounds sure                                            |
| Can it say something unsafe? | no: a fixed list of sentences                                           | no                                                                         | yes                                                                |
| Can it give the answer away? | no, by how it is built (B)                                              | does not apply                                                             | yes: nothing but the prompt stops it                               |
| Effort                       | middle                                                                  | small to middle                                                            | large, and it never ends                                           |

### a. Rules and trying

The centre of this ADR. B says how it behaves, "Measured" how well it works.

### b. A small model the child trains

The child drives over the mat, labels readings ("this is the road, this is the line"), and the page
learns to tell them apart. Nearest neighbour ("which saved reading is this one closest to?") and a
small decision tree are short programs in plain TypeScript: no library. The readings are already
there: the simulation's (`readings`) and the real hub's, live (ADR 0009). A decision tree is a row
of "if" blocks, so what was learned can become **blocks the child can read**, and run on the robot
itself, or on another board ([ADR 0038](0038-more-boards.md)).

It does not help a child who is stuck, so it is not an alternative to the helper. It is the best way
to show what "learned from examples" means, and what a wrong example does. Step 26h.

### c. A language model in the page

Looked at in full, because it is what most people mean by "AI". Sources opened 2026-12-24.

- **Built into the browser.** Chrome's own model answers a page without the network once it is
  downloaded. But it needs 22 GB of free disk, and a graphics card with more than 4 GB or 16 GB of
  memory; it does not run on Android, iOS or an ordinary Chromebook; its languages are English,
  Japanese, Spanish, German and French, **not Thai** ([Chrome, Prompt API][chrome]). Edge's is still
  a preview and asks for 20 GB of free disk ([Microsoft][edge]).
- **An open model that MatPilot serves.** Runs on WebGPU, which current browsers have
  ([web.dev][webgpu]), given the memory:

  | Model        | Download | Graphics memory |
  | ------------ | -------- | --------------- |
  | SmolLM2 135M | 273 MB   | 360 MB          |
  | LFM2.5 350M  | 204 MB   | 532 MB          |
  | Qwen3 0.6B   | 352 MB   | 1,403 MB        |
  | Gemma 3 1B   | 602 MB   | 711 MB          |
  | Llama 3.2 1B | 705 MB   | 879 MB          |
  | Qwen3.5 2B   | 1,083 MB | 2,245 MB        |

  Download: each model's file list on Hugging Face. Memory: [WebLLM's own table][webllm]. Today's
  whole offline copy of MatPilot was 52 MB on 2026-12-22.

- **Hosting.** Cloudflare Pages takes files of at most 25 MiB ([limits][pages]); the largest file of
  each model above is 34 to 254 MB. They would have to be cut up again, or come from another
  origin, which hard constraint 3 forbids.
- **Thai.** On a test of following instructions in Thai, a 1B model tuned for Thai scored 52 %,
  Qwen2.5 1.5B 44 % and Llama 3.2 1B 32 %; the tuned model's own page warns that it "may produce
  answers that are inaccurate, biased, or otherwise objectionable" ([Typhoon2 1B][typhoon]).
- **Safety for children.** A test of 47 models with children's questions found that the smallest
  "perform poorly, especially in Safety" ([SproutBench][sprout]).
- **Rule 2.** A model that writes text can always write the answer. No instruction makes that
  impossible.

**Not recommended.** Look again when a browser on ordinary school devices has a built-in model that
speaks Thai. Even then it should only choose among our own sentences, never write its own.

### Should children be told it is "AI"?

Say what it is, and let the word be a lesson.

- The helper follows rules people wrote and tries things out. It has learned nothing from data. The
  EU's AI Act leaves such programs out: its definition "should not cover systems that are based on
  the rules defined solely by natural persons to automatically execute operations"
  ([Recital 12][recital]).
- Calling it "AI" would teach children that AI is a friendly thing that knows. Today's AI apps learn
  from data, can be wrong, and sound sure. This helper is the other kind.
- So **recommended**: name it by what it does, **Thinking helper** (Thai: ผู้ช่วยคิด), without "AI" on
  the button. Behind "What is the thinking helper?" it says: "I am a program on this device. I try
  small changes to your program on the pretend mat, and I choose my questions by rules that people
  wrote. I do not chat, and I have not learned from data. I can be wrong."
- "Is the thinking helper an AI? What about the app on your phone?" is then a good first question in
  the lessons about AI.

## B. How the helper works

### The four steps

It speaks only when the child presses **Help me think**, after a run that did not pass.

| Step               | What it does                                                                     | Example                                                                 |
| ------------------ | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1. Ask first       | asks what the child had in mind; the child answers before anything is pointed at | "From which block did the robot stop doing what you had in mind?"       |
| 2. Point           | shows that moment of the child's own run, and asks a question about it           | "The robot is about to do block 3. For the robot, where is the house?"  |
| 3. Name the idea   | one idea, in general words                                                       | "Left and right belong to the robot. When it turns, they turn with it." |
| 4. Another example | the same idea somewhere else in life                                             | "A friend walks towards you. On which side of you is their right hand?" |

**There is no step 5.** After step 4 it says: "That is all I can help with. The rest is yours: change
one thing, say what you expect, then press Run."

- **It stays silent** before the first run, while the robot runs, after a pass, and until it is
  asked. It never opens by itself.
- **The child can disagree** at every step after the first: "I see it differently". It answers: "Good.
  You decide. Try your own idea, and let the robot show whether it works." It keeps no score.
- **Before the next run** the page asks what the child expects, and compares afterwards. After a
  pass it asks for the reason, in the child's own words, kept in this browser. A study of
  adult beginners with block-based programming found that hints helped on a later task only when
  they came with a prompt to explain them ([Marwan and others, 2019][marwan]).

Why so careful: in a study with nearly a thousand high-school pupils, a tutor like an ordinary chat
raised practice results by 48 %, but once it was taken away its users did 17 % worse than pupils who
never had it. A version "with prompts designed to safeguard learning" raised practice by 127 %, and
the harm was "largely mitigated" ([Bastani and others, PNAS 2025][bastani]).

### How it finds the place

1. While the child answers step 1, the page runs small changes to the **child's own program** in a
   worker, one at a time. First the changes to a block that is there: a number, a direction, another
   colour or port, two neighbours swapped, a block left out, the last block of a loop taken out. Only
   if none of them works: a block of the level's own put in, because one may be missing.
2. It looks at which of them pass **the level's goals**. The search never reads the level's solution. So it
   follows whatever way the child chose, and works on levels children make (ADR 0023).
3. The places where a change passes are where the child could look:

   | What it found                              | What it does                                                                                                   |
   | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
   | one place                                  | asks about that place                                                                                          |
   | several, the child's answer among them     | asks about the child's                                                                                         |
   | several, the child's answer not among them | asks about the first one in the program                                                                        |
   | none                                       | says that it does not know, and suggests a smaller piece: "Do the first two blocks end where you had in mind?" |

4. "Look here" is all it claims, never "this is wrong": often more than one change works.
5. **It stops** at 40 changes or 20 seconds, whichever comes first, and works with what it has. The
   child is never kept waiting: step 1 needs no search. Pressing Run or changing a block ends the
   search at once.
6. **A changed program can hang:** a "forever" left with nothing in it goes round without waiting.
   The page's watchdog waits 30 seconds for that, which is far too long here, so each try has a small
   limit of its own.
7. **The stored solution is only a fallback**, for one case: nothing was found, and the child's
   program is the stored one except in one place. Then that place is used, in the same four steps.

### "Never gives the answer", as something a test can check

- **The search hands over three things only:** the block's id, the kind of idea (turn, direction,
  distance, order, a choice, a block too many, a block missing), and the moment in the run. The
  change itself, with its value, never leaves the search. The part that talks cannot say what it was
  never given.
- **Every sentence is on a fixed list**, in both languages, as `Said` is today
  (`src/lib/learn/said.ts`): a key and slots. A slot is a block's number or a block's words as the
  child has them now. There is no slot for a found value.
- **A test runs it over every level**, with planted mistakes, every step, both languages, and fails
  when a sentence has a slot of another kind, or holds the found value or the words of the changed
  block. A block's number may equal the found value (block 3, 3 times), so the slots are checked by
  kind, not only by reading the text.

What it does **not** hide, said plainly: the place, and the kind of idea. Where only two choices
exist, left or right, a child who has the place can work out the rest. That last step is the
child's, and it is what the level teaches.

### Beside what is there today

|                         | Follows                                           | Shows                         | When                          |
| ----------------------- | ------------------------------------------------- | ----------------------------- | ----------------------------- |
| Hint (1 of 3)           | our solution's idea; the last one nearly gives it | words                         | pressed                       |
| Watch how to pass       | **our** solution                                  | its run, never its blocks     | opens after a run that misses |
| Step by step (ADR 0028) | the child's run                                   | every block, one by one       | pressed                       |
| **Thinking helper**     | **the child's own way**                           | a question, a moment, an idea | pressed                       |

Watch how to pass shows where to end up, by our way. The helper asks why the child's way did not get
there. Both stay. Whether the third hint still fits rule 2 is D5.

### On the Blocks page

There is no goal there, so there is nothing to try towards. Honestly:

- **Without a goal** it can only say what is always true of the program: a block that can never run
  (after "forever"), a motor started and never stopped, a port its robot does not have (the page
  knows this one already), a variable read before it is set. A few of these, no more: a wrong
  warning costs more than a missing one.
- **The child gives the goal:** on a run on a mat, "Where should the robot end?", and a tap on the
  mat. From then on the search works as in a level. Saying the goal first is a good habit by itself.
- A program that uses the real world (a sensor on the real mat, a person) stays outside. It says so.

### Two ways to get help

The second way is being built on branch `feat/ask-your-own-ai`; this ADR only says how the two fit.

|             | Thinking helper                                      | Ask your own AI                                                                                   |
| ----------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| What it is  | built in; knows this level and this run              | a ready-made text the learner copies to an AI app they choose                                     |
| Use it      | **first**, when the robot does not do what you meant | then, to widen an idea or clear up a doubt                                                        |
| Connects to | nothing                                              | nothing: the learner carries the text themselves                                                  |
| Can say     | our sentences only                                   | anything: the app decides, so the text asks it to teach by questions and not to write the program |

Together they cover what ADR 0015's helper did: the first reviews with hints, the second explains.

## Measured: does trying find the place?

Measured before recommending it, on 2026-12-24, with a scratch script outside the repository. It used
the generator, the simulation and the checks of `dev` at `3516a0b`, in Node, as `levels.test.ts` runs
them.

### How

- **Which levels.** The helper can work in 166 of the 215 levels: not in the 20 guides, the 15 with
  two robots, or the 14 others where the child only predicts. In 115 of the 166 there is nothing to
  push.
- **Planted mistakes, 183 cases.** Three levels of every unit and project, drawn by a fixed seed. In
  each level's solution, up to three mistakes of different kinds, one at a time: a wrong number, the
  other direction, another choice, two blocks swapped, one missing, one twice, one on the wrong side
  of a loop's end. Another 133 planted mistakes still passed, because any way that reaches the goal
  is right; they were drawn again. (18 cases use the programs of predict levels. Without them the
  result is the same, 72 %.)
- **Three harder sets:** the course's own "find the mistake" levels, which nobody made for this
  test; programs that go another way than our solution, with a mistake; two mistakes at once.
- **What counts.** _Right_: the one block it would point at is the mistake, or stands beside the
  gap. _In the list_: the mistake is among the places it found, but not the first. _Wrong_: only
  other places. _Does not know_: no change worked. Beside them, how often a block picked **at
  random** would be right: in a program of three blocks a guess is often good.

### How often it finds the place

Up to 40 changes for each case.

| Set                                   | Cases | Right    | In the list | Wrong | Does not know | A random block |
| ------------------------------------- | ----- | -------- | ----------- | ----- | ------------- | -------------- |
| Planted mistakes, all                 | 183   | **72 %** | 9 %         | 1 %   | 19 %          | 34 %           |
| – nothing to push                     | 133   | **75 %** | 10 %        | 1 %   | 14 %          | 39 %           |
| – objects to push                     | 50    | **62 %** | 8 %         | 0 %   | 30 %          | 20 %           |
| The course's own repair levels        | 31    | **48 %** | 3 %         | 6 %   | 42 %          | 37 %           |
| – nothing to push                     | 19    | **53 %** | 5 %         | 11 %  | 32 %          | 40 %           |
| Another way than ours, with a mistake | 99    | **69 %** | 11 %        | 8 %   | 12 %          | 27 %           |
| Two mistakes (right: one of the two)  | 36    | **44 %** | 0 %         | 0 %   | 56 %          | 43 %           |

- **When it speaks, it is usually right:** 131 of the 149 planted cases where it found something,
  and 15 of the 18 repair levels.
- **With two mistakes at once it is no better than a guess** at finding one of them. It says that it
  does not know in more than half of the cases, and never pointed at a wrong place.
- **A missing block is its weak spot:** 10 of 34 found. For the other kinds, 121 of 149.
- **The controller's blocks are outside its reach:** none of the 4 repair levels of that unit.
- **More changes help, but less and less:** 10 give 49 % right, 20 give 64 %, 40 give 72 %, 60 give
  73 %.
- **Another way than ours is followed.** 50 programs that went another way passed their level; a
  comparison with our solution calls 45 of them different. With a mistake planted in them, trying
  pointed at it in 69 % of the cases. The first difference from our solution was the mistake in 31
  of 87.

### How long it takes

|                                   | Nothing to push                     | Objects to push                       |
| --------------------------------- | ----------------------------------- | ------------------------------------- |
| One change                        | 0.2 s (one in ten: over 0.7 s)      | 3.7 s (one in ten: over 9 s)          |
| A whole search, up to 40 changes  | 5 s (one in ten: over 15 s)         | 133 s, and some were cut off at 150 s |
| **Right within 20 s**             | 73 %, wrong 1 %                     | 18 %                                  |
| **Right within 20 s, 4 × slower** | 60 %, wrong 2 %, does not know 32 % | 4 %                                   |

- "4 × slower" stands for a slow school laptop, the way ADR 0029 slowed the processor to measure the
  pages. **No laptop was measured.** The times are from a busy server.
- Most of a try is the physics engine, even when there is nothing to push. Without it a run was 5.6
  times faster (the median) and gave the **same verdict in all 111 programs** compared (64 levels).
  So the helper leaves physics out where there is nothing to push **and** the child's own run ends
  in the same place without it. 11 of 81 cases failed that check, and kept it.

### What it means

- **Good enough to build for the 115 levels with nothing to push**, for one reason above all: it
  seldom points at a wrong place (0 to 11 % in the sets above). A guess always points somewhere, and
  is wrong most of the time; the helper says that it does not know.
- **It will often say that it does not know.** On the repair levels it found the mistake in 15 of
  31, against 37 % for a guess. On a slow laptop at least one try in three will end with "I do not
  know". So that answer has to be a good one: a smaller piece to check, not a dead end.
- **Not good enough where there are objects.** There the search has to become faster first (26c).
- It will not find everything. It is a helper that asks good questions, not one that knows.

### What it does not show

- **No child has used it.** The planted mistakes are of the kinds the search tries, so those numbers
  flatter it. The repair levels are the fairer test, and there it found half.
- In a repair level, "right" means where our solution differs. The 2 "wrong" ones are changes that
  also pass the level.
- "A missing block last" was chosen after seeing the first 61 cases. On the 122 after them it was
  also the better rule: 81 right, against 76 without it.
- In 52 of the 133 cases with nothing to push, the time was worked out from a run with physics,
  divided by 5.6. In 15 cases, 14 of them with objects, the 150 s limit came before 40 changes, so
  the numbers for objects are a little low.
- The programs that go another way were made for the test, 8 by hand and the rest by a script: a
  turn the other way round, a move in two halves, a repeat or a block of one's own written out.
  Children will find ways that are more different.

## C. Working with AI, in every season

Six habits, each in a form that needs no outside service. They fit the four domains of the OECD's and
European Commission's framework, launched on 18 June 2026: engage with AI, create with AI, manage
AI, shape AI. It wants learners to decide "not only how to use AI, but when not to use it"
([AILit][ailit]).

| Habit              | On the device                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ask**            | The helper asks first, so the child practises saying what they wanted and what happened. The copied text has a line for exactly that, to fill in before copying.                                  |
| **Check**          | "AI wrote this. Is it right?": a program written in advance, labelled as such. The child decides before pressing Run. A trial is on branch `feat/ai-wrote-this`; not designed here.               |
| **Predict**        | Say what will happen, then run. The predict levels do this; the helper adds it before every new try.                                                                                              |
| **Write together** | Half of a program is given ("the AI's half", written in advance), the child writes the other half and must read the first to do it.                                                               |
| **Teach**          | The child labels readings and trains a small model (b), sees it go wrong with a bad example, and repairs the examples.                                                                            |
| **Work as a team** | A job with several parts. The child decides who does what: the robot, the helper, themselves. Then the child's plan and a plan written in advance are timed against each other in the simulation. |

A rule for writing a season: **every episode has one moment with AI, and in it the child decides, the
AI helps, and the robot proves it.** Which of the six it is, is up to the episode. Early seasons lean
on ask, check and predict; later ones on teach and team.

Anything that carries the word "AI" but was written in advance says so on the screen.

## D. The old AI helper

ADR 0015's helper (Explain and Review on the Blocks page) sends the program to Anthropic, OpenAI or
DeepSeek, only after an adult has entered a key and only when Ask is pressed. It breaks rule 1.

|                                              | What it costs                                                                                     | What is lost                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Leave it                                     | two answers to "what is MatPilot's AI?"; three outside origins stay in the site's security policy | nothing                                 |
| Hide it from children, keep it for adults    | a switch, its words, and all the code                                                             | the button for those who use it         |
| **Replace it, then remove it (recommended)** | the steps below                                                                                   | free questions typed on the Blocks page |

**Order, each step on the maintainer's word:**

1. The new helper works in Learn (26a, 26b). The old one is not touched.
2. The maintainer tries it. They have said it takes the old one's place if they like it.
3. The Blocks page has the new helper and the copied text (26e, 26f). The old button goes, in the
   same release, so there is never a page with neither or with both.
4. The code goes (26g):
   - `src/lib/ai/`, `useAiHelper.ts`, `AiPanel.tsx`, `AiSettingsDialog.tsx`: about 2,800 lines with
     their tests; the packages `@anthropic-ai/sdk` and `openai`; about 110 words in each language;
   - the three origins in `src/lib/csp.ts`, `docker/security-headers.conf` and
     `scripts/verify-export.mjs`. `connect-src` then has one outside origin left, GitHub's, for
     saving. The policy gets stricter, which is a gain by itself;
   - **the adult's key must be erased from the browser.** It may be kept in `localStorage`
     (`matpilot.ai.keys.v1`, or the tab's `sessionStorage`). Deleting the code alone would leave it
     there for good. A small clean-up at start removes it and its settings, usage and journal, and
     stays for a year;
   - the Docs in both languages, the grown-ups' page, hard constraint 3 in `CLAUDE.md`, and ADR 0015
     marked as replaced by this one, with the date.

**What breaks:** nobody's programs. An adult who uses it loses it; the copied text is the way that is
left, with an app of their own. The journal of questions is on that browser only: the release before
the last offers to download it.

## E. Steps

Milestone 26 (25 is ADR 0038's). Smallest first, each useful by itself. Sizes are against what is
built: Watch how to pass is about 800 lines of code (`watch.ts`, its hook, its view); the old AI
helper about 2,170 without tests.

| Step    | What                                                                                                                                                                            | Size                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| **26a** | The helper in unit 1 (Moves), in the 7 levels with nothing to push: the search, the four steps, both languages, and the test that it never gives the answer, from the first day | about twice Watch how to pass  |
| **26b** | Every other level with nothing to push: 108 more, 115 of the 166 in all. Where the search cannot change a block (the controller's), it asks, and says that it does not know     | like 26a, mostly words         |
| **26c** | The 51 levels with objects to push. First make a try faster, and measure it. Until then the helper asks, and shows the moment the child named, without searching                | middle, and not certain        |
| **26d** | Levels children make                                                                                                                                                            | small                          |
| **26e** | The Blocks page: the few always-true checks                                                                                                                                     | small                          |
| **26f** | The Blocks page: "Where should the robot end?", then the same search                                                                                                            | middle                         |
| **26g** | The old AI helper goes (D)                                                                                                                                                      | small; mostly deleting         |
| **26h** | Teach it: train a colour recogniser from readings, turn it into "if" blocks, run it on the robot                                                                                | middle; about a unit of levels |
| **26i** | The other habits (C) as levels, season by season                                                                                                                                | with each season               |

26a brings the measurement above into the repository as a script over every level, so that a change
to the search shows whether it got better or worse, and times it on a real, slow laptop. ➡️ Built for
26a's seven levels, as a test (`places.test.ts`); the other levels come with their steps, and a real
laptop is still to be timed. ➡️ With 26b, `measure.test.ts` measures every level that could have it.

Not planned: a language model in the page; free chat; two-robot levels, which have two programs to
change and were not measured.

## As built: 26a (2026-12-24)

The helper is on `moves-1`, `-2`, `-3`, `-5`, `-6`, `-8` and `-10` (`COACHED_LEVELS` in
`src/lib/learn/coach/scope.ts`), and on no other level: there nothing is drawn and none of its code is
loaded. Step 1's button stands under the hints, before **Ask your own AI**, always visible; greyed,
it says why. ➡️ Since 26b it is on many more ([below](#as-built-26b-2026-12-29)).

**The parts** (`src/lib/learn/coach/`):

- `search.ts` tries the changes and hands over a `Place`: the block's id, the kind of idea, the moment.
  `try.ts` makes each changed program's Python and runs it as the level's page does, in the
  simulation's worker; it is loaded only when the helper is asked. `look.ts` reads from the child's
  own run where the next flag or house is for the robot, to know whether what the child saw is so.
- `talk.ts` is the conversation: a state machine over a fixed list of lines. A line can hold a block of
  the program and nothing else.
- `src/hooks/useCoach.ts` and `src/components/learn/ThinkingHelper.tsx` put it on the page.

**Never gives the answer, tested** (`places.test.ts`, `talk.test.ts`): on each level, with a mistake
of every kind planted in the solution and in other ways to pass, every line that any answer leads to
is written out in English and in Thai (with the blocks in either language). A line fails when it has a
part of another kind, a number that is no block's, or a changed block's words. The search is given a
level that throws when its solution, hints or answers are read.

**Measured again for these levels** (`places.test.ts` with `COACH_CASES=5`: 259 planted mistakes that
did not pass):

| Mistake         | Cases | Right    | In the list | Wrong | Does not know | A random block |
| --------------- | ----- | -------- | ----------- | ----- | ------------- | -------------- |
| A number        | 58    | 88 %     | 12 %        | 0 %   | 0 %           | 43 %           |
| A direction     | 41    | 61 %     | 39 %        | 0 %   | 0 %           | 30 %           |
| A choice (unit) | 48    | 100 %    | 0 %         | 0 %   | 0 %           | 34 %           |
| Two swapped     | 31    | 97 %     | 3 %         | 0 %   | 0 %           | 44 %           |
| One too many    | 42    | 93 %     | 7 %         | 0 %   | 0 %           | 43 %           |
| One missing     | 38    | **47 %** | 5 %         | 5 %   | 42 %          | 51 %           |
| **All**         | 259   | **82 %** | 11 %        | 1 %   | 6 %           | 40 %           |

"All" has one more: the course's own mistake in 1-6, right. These are easy levels: the programs are
1 to 8 blocks, and the mistakes are of the kinds the search tries. A missing block is still no better
than a guess.

**A child's first program is harder than a planted mistake.** Of 53 that did not pass (the level's
blocks as they come out of the toolbox, and a few with other numbers), it pointed somewhere in 10 and
said that it does not know in 43: usually more than one thing is wrong in them, and it tries one
change at a time. "Two mistakes at once" above said as much. What it says then, a smaller piece to
look at, is what a child will often meet.

**How long:** a whole search took 0.4 to 4.8 s in headless Chrome on a server, one program on each
level, about 0.1 s for a change; 1.4 s in Node (the median; nine in ten under 2.8 s). Physics was
left out wherever the child's own run ended the same without it.

**Where it differs from B, or B left it open:**

- **"turn" is two ideas,** which way (`turn`) and how much (`angle`), as in the mockup's sentences.
- **The stored solution is not used at all.** B's fallback (7) is left out: the search never opens it.
- **The last block of a loop taken out** is not tried yet: unit 1 has no loops. It comes with 26b.
  ➡️ [Built](#as-built-26b-2026-12-29).
- **Where it looks:** a sentence may name a block only, so step 2 asks about "the next place it has to
  reach", and has the extra answer "It is there already".
- **A wrong look is not a wall:** it says to look at the robot again, and the child may also go on.
- **A change after the run** greys the button until the next run: the helper talks about the program
  that ran.
- **What do you expect?** stands beside Run, only after the helper was used, and Run never waits for
  it. **The reason** is kept as `LevelProgress.reason` (at most 400 letters), so it is each learner's
  own, and in the progress file and the backup.

**Not known:** no child has used it, and no slow laptop was timed.

## As built: from the helper to an AI of the child's own (2026-12-28)

The maintainer tried 26a on the dev site and said it works. They asked for two things:

- **What the child found goes along to "Ask your own AI".** Their reason: a child often sees that
  something is wrong, and where, and still cannot put it into words. The helper can.
- **The helper's buttons have colours.**

**Taking it along** (`src/lib/learn/coach/tell.ts`). The conversation is told again in the child's own
voice, a sentence a line: the block they named, the block they looked at, where the next place was,
what they were asked to think about, that the helper did not find it, and that they cannot say it yet.
For example:

> I think the robot stops doing what I had in mind from block 2 (move ↑ for 570 mm).
> Then I looked at the robot at block 1 (turn right 45°).
> Just before that block, the next place to reach was on the robot’s left.
> I can see that it is not right, but I cannot put it into words. Please help me to say it.

- **Nothing new is in it.** It is made from the conversation's own lines, so the rule of section B holds
  here too: no found value and no changed block can be in it (`tell.test.ts` goes through every idea,
  answer and way out, in both languages).
- **The child has the last word.** The sentences go into the box "You first: what do you think
  happened?", with the note that the helper wrote them from what was pressed: is it what you mean?
  Change it until it is. What the child typed there before stays, above them. They are put in once;
  after another run they go, unless the child made them their own.
- **The way there:** the button "Take this to my own AI" is in every step of the conversation, greyed
  with its reason until the first answer. "Ask your own AI" under the hints has the sentences too, also
  after the helper is closed. The site still sends nothing: the child copies the text.

**The colours.** A block's answer is in the block's own colour, as the block itself. The answers about
the mat each have a colour and a small picture of the robot and the place. None of those is green or red,
which would say which answer is right. The ways on have a colour each. Colour is never the only sign:
the words and the picture say it too, and the words read at 4.5:1 on every colour, in light and in
dark (`src/lib/theme/readable.test.ts`).

## As built: 26b (2026-12-29)

The helper is on 115 levels now: unit 1's seven, and 108 more. Counted again, 116 of the 234 levels of
the course and its projects could have it: the child's own program runs, with one robot, nothing to
push and a place to reach. The others are 51 with something to push (26c), 20 guides, 15 where the
child predicts and 9 where they judge, 14 with two robots, 6 races, and 3 of the vacuum project whose
goal is "clean so much", with no place to reach that a question could be about.

**A level gets it by being measured.** `measure.test.ts` plants mistakes in a level and writes what
became of them to `measured.json`; `scope.ts` holds the list; `scope.test.ts` fails for a level that
could have the helper and has no row, and for a list that differs from the rule: **at most one planted
mistake in ten answered with a wrong place, and never the course's own mistake on a "find the mistake"
level**, since that is the one every child there meets.

### Measured

1,638 planted mistakes that did not pass (`COACH_CASES=2`, and 6 on the 34 levels that had fewer than
eight or were not finished the first time): in the level's solution, in other ways to pass where the
course has them, and in the solution written another way (a drive as two, a loop written out), because
a child's program is seldom ours. "Right" is the block with the mistake (or one beside a missing
block); "in the list", another place where a change passes too, while the right one was found as well.
"A random block" is how often a guess would be right.

| Unit         | With it                | Without | Cases | Right | In the list | Wrong | Does not know | A random block | A search |
| ------------ | ---------------------- | ------- | ----- | ----- | ----------- | ----- | ------------- | -------------- | -------- |
| `moves`      | 1 to 3, 5, 6, 8, 10    | –       | 183   | 86 %  | 14 %        | 1 %   | 0 %           | 49 %           | 1.5 s    |
| `loops`      | 1 to 3, 5 to 8, 10, 11 | –       | 159   | 92 %  | 6 %         | 1 %   | 1 %           | 36 %           | 2.1 s    |
| `sensors`    | 1 to 4, 6, 7, 9 to 11  | –       | 102   | 77 %  | 10 %        | 0 %   | 13 %          | 32 %           | 3.9 s    |
| `lines`      | 1 to 6, 9 to 11        | –       | 97    | 79 %  | 13 %        | 0 %   | 7 %           | 41 %           | 6.0 s    |
| `functions`  | 1 to 3, 5, 6, 8 to 11  | –       | 158   | 85 %  | 11 %        | 1 %   | 3 %           | 15 %           | 2.6 s    |
| `variables`  | 1 to 3, 5 to 11        | –       | 158   | 73 %  | 14 %        | 0 %   | 13 %          | 21 %           | 5.1 s    |
| `controller` | 1, 2                   | –       | 3     | 0 %   | 0 %         | 0 %   | 100 %         | 83 %           | 0.6 s    |
| `sure`       | 1 to 6, 8 to 13        | –       | 169   | 83 %  | 11 %        | 1 %   | 6 %           | 37 %           | 5.4 s    |
| `inputs`     | 1 to 3, 5 to 10        | –       | 135   | 79 %  | 9 %         | 1 %   | 10 %          | 17 %           | 2.3 s    |
| `parking`    | 1 to 3, 5, 7 to 10     | –       | 87    | 75 %  | 16 %        | 0 %   | 9 %           | 37 %           | 4.7 s    |
| `tables`     | 4                      | –       | 18    | 89 %  | 0 %         | 0 %   | 11 %          | 13 %           | 11.2 s   |
| `together`   | 3, 4, 9                | –       | 36    | 78 %  | 6 %         | 3 %   | 14 %          | 28 %           | 3.6 s    |
| `events`     | 1, 3, 5, 6             | 2       | 67    | 75 %  | 10 %        | 1 %   | 13 %          | 22 %           | 5.0 s    |
| `where`      | 1 to 5, 7              | –       | 66    | 62 %  | 9 %         | 0 %   | 29 %          | 40 %           | 7.0 s    |
| `lane`       | 1 to 4                 | –       | 40    | 48 %  | 10 %        | 2 %   | 40 %          | 39 %           | 9.1 s    |
| `cruise`     | 1, 2                   | –       | 15    | 73 %  | 7 %         | 0 %   | 20 %          | 50 %           | 2.4 s    |
| `tunnel`     | 1 to 4                 | –       | 54    | 61 %  | 7 %         | 0 %   | 31 %          | 33 %           | 8.0 s    |
| `vacuum`     | 1                      | –       | 12    | 92 %  | 8 %         | 0 %   | 0 %           | 43 %           | 2.8 s    |
| `minutes`    | 1, 3                   | –       | 23    | 43 %  | 17 %        | 0 %   | 39 %          | 13 %           | 9.6 s    |
| `shower`     | 1 to 4                 | –       | 56    | 66 %  | 0 %         | 0 %   | 34 %          | 13 %           | 7.5 s    |
| **All**      | **115**                | **1**   | 1638  | 78 %  | 10 %        | 1 %   | 11 %          | 31 %           | 4.0 s    |

| Mistake                       | Cases | Right | In the list | Wrong | Does not know | A random block |
| ----------------------------- | ----- | ----- | ----------- | ----- | ------------- | -------------- |
| A number                      | 298   | 76 %  | 15 %        | 0 %   | 9 %           | 24 %           |
| A direction                   | 243   | 82 %  | 18 %        | 0 %   | 0 %           | 22 %           |
| A choice (unit, colour, port) | 277   | 96 %  | 4 %         | 0 %   | 0 %           | 23 %           |
| Two swapped                   | 219   | 89 %  | 11 %        | 0 %   | 0 %           | 38 %           |
| One too many                  | 201   | 89 %  | 11 %        | 0 %   | 0 %           | 32 %           |
| One missing                   | 315   | 48 %  | 6 %         | 3 %   | 43 %          | 44 %           |
| In or out of a loop           | 63    | 75 %  | 8 %         | 0 %   | 17 %          | 38 %           |
| The course’s own mistake      | 22    | 55 %  | 9 %         | 5 %   | 32 %          | 47 %           |

- **`events-2` stays out.** There the course's own mistake is "stop moving" where the program has to
  stop; the search points at the turn before it, because another turn passes too. True, and not what the
  level is about.
- **On seven levels the row says little:** `sensors-1`, `sensors-9`, `lines-1`, `lines-4`, `sure-5` and the
  two `controller` levels had one to three mistakes that fail. On the controller's the helper has only
  "I do not know" and its first question, as the step says. `lane-4` had 1 wrong of 7 at first, and is in
  with 1 of 17.
- **A missing block** is still hardly better than a guess, and 8 of the 10 wrong places come from one:
  there another change passes too.
- **"Does not know" is the honest part.** It is most often the answer where the number is behind a
  sensor, a variable or two loops. Allowed by D4.
- **Two mistakes at once** (653 programs): it pointed at neither in 3 %, and said that it does not know in
  59 %. A child's program often has two.
- **These numbers flatter it.** The planted mistakes are of the kinds the search tries.

### What changed in the search

- **A tree of blocks** (`blocks.ts`): loops, "if" and "else", "when", blocks of your own and their calls,
  and values inside values. New changes, each one thing a child could do: a loop's count, a block moved
  into or out of a loop, the two ways of an "if" changed over, a sensor's port and colour, more or less,
  a number to stop at, a number kept or handed on, a wait, a speed, a place on the mat.
- **A robot on paper** (`reckon.ts`): where the child's run is foretold by plain geometry (no sensor, no
  bump), every number a block could have is looked at there first, and only what comes near is run. On
  `moves`, `loops`, `functions` and `inputs`, at least three searches in four need fewer than ten runs for
  it. **It never decides:** a place is pointed at only when a
  change passes in the simulation.
- **What leaves the search is still a block, a kind of idea and a moment.**

### Which moment, for a block in a loop

**The round in which the change first makes a difference:** the last time the block began before the
child's run and the run that passes part ways (6 mm or 4°). For a block that is wrong in every round
that is the first round, where a child can still follow the robot; for "sees red", the round on the red
card; for a loop's count, the end of the loop. The moment is always the start or the end of one time
the block was done (`spells.ts`), never one in between, so "it is about to do block 3" is true of the
picture. It asks **before** the block when the idea is about which way, and **after** it when it is about how
far. One question was missing and is new: a run that ended while a block was still going ("The run
ended here, before block 3 was done").

When the levels have versions of the mat, it talks about the first one the program did not pass, and
shows that one.

### The number of a block inside a loop

**Every block has one number, counted from the top as the program is read:** the loop, then the blocks inside
it, then the one under it. It does not change with the round, it is the same in every sentence, and
the block glows. Blocks of your own and "when" blocks come after the program, their first line counted
too. In the list of step 1 a loop says its own line only ("repeat 4 times do"), not everything inside
it. The list does not yet set the inside blocks in: `NamedBlock.depth` says how deep each one is, and
the page has only to use it.

### Ideas

Nine more, each with one everyday example that is the same all over the world: how many rounds, inside or
under a loop, what a sensor looks for, where a check changes its answer, the two ways of a question, the
number that is kept, waiting, speed, a place as two numbers. All are general truths; none says what to
change. The test that no line can hold a found value runs on every level with the helper, both languages
(`places.test.ts`, `places-more-*.test.ts`). `changes.test.ts` names a block that a level offers and the
helper has no change for.

When it does not know and the program is a loop, the smaller piece is **the loop's first round**.

### How long

The last column is half of the searches in Node, each with the child's own run, five at a time on a busy
server. The limits stayed as they were: 40 changes, 20 s, 4 s a run. Nine searches in ten took under 12 s there, and
90 of 2,291 more than 20 s (most on `lines-11`, `sure-8`, `shower-3` and `lane-4`). The measurement let those
go on; the page stops them at 20 s and uses what was found by then, so there it says "I do not know" a
little more often than the table does.

### Not done, not known

- **Not covered:** a controller's sticks, "start moving" with steering, "turn to face", the start of "Where am
  I", the hub's light. There the helper tries the block in another place, or left out, and else says that it
  does not know.
- **Levels with something to push** stay without it (26c), and so do levels children make (26d).
- **A program with two mistakes** mostly gets "I do not know", and a smaller piece to look at.
- **No child has used it on these levels, and no slow laptop was timed.**

## Mockup

One clickable page, kept outside the repository; the maintainer is sent its link. A level where the
child goes up and then right, while the stored solution goes right and then up. The helper on that
page **really** searches, in a simple simulation of its own, so another change or another answer
leads to another conversation. It starts in Thai, with an English switch; light and dark. **Ask your
own AI** opens a box with an example text and Copy. The part "For the maintainer" at the bottom
lists what the helper tried, which a child never sees.

## Decisions for the maintainer

➡️ **Decided 2026-12-24: every one as recommended** (“ตามที่คุณแนะนำ”). D5 and D6 are looked at again
once the maintainer has tried the helper. The questions stay as they were put.

- **D1. The helper is made of rules and trying, on the device, as in B.** Recommended: yes. The
  direction is already agreed; this accepts the details.
- **D2. Its name.** Recommended: **Thinking helper / ผู้ช่วยคิด**, without "AI" on the button, and an
  honest "What is it?" beside it. Or: "AI" in the name, with the same explanation.
- **D3. It speaks only when asked.** Recommended: yes. Or: it offers itself after three runs that
  miss.
- **D4. When it does not know, it says so.** Recommended: yes. Or: it points at its best guess. When
  nothing worked, the change that came nearest was in the right place 7 times and in a wrong one 16
  times, out of 34.
- **D5. The third hint, which nearly gives the answer.** Recommended: leave the hints and Watch how
  to pass as they are until you have tried the helper, then decide on the screen. Or: take the third
  hint away now.
- **D6. The old AI helper.** Recommended: replaced and removed as in D, after you have tried 26a and
  26b and said so. Or: hidden from children now.
- **D7. Start with 26a**, unit 1 only, on the dev site for you to try with a child. Recommended: yes.

## Consequences

- MatPilot gets help that works with no key, no account, no internet and no cost, in Thai and
  English, on the devices that run the simulation today.
- The helper is as good as the simulation: it cannot help with a real robot's worn wheel or a dark
  room.
- Every new block type needs its small changes and its idea in the list, or the helper is silent
  about it. A test should name a block that has none. ➡️ `changes.test.ts` does.
- New words in two languages for every idea, written by people.
- Trying costs battery and heat on the child's device; it runs only on request and has a limit.

[chrome]: https://developer.chrome.com/docs/ai/prompt-api
[edge]: https://learn.microsoft.com/en-us/microsoft-edge/web-ai/prompt-api
[webgpu]: https://web.dev/blog/webgpu-supported-major-browsers
[webllm]: https://github.com/mlc-ai/web-llm/blob/1cb0d599d09b13b9af53cb2c5b30b26f83405773/src/config.ts
[pages]: https://developers.cloudflare.com/pages/platform/limits/
[typhoon]: https://huggingface.co/typhoon-ai/llama3.2-typhoon2-1b-instruct
[sprout]: https://arxiv.org/html/2508.11009v3
[recital]: https://artificialintelligenceact.eu/recital/12/
[marwan]: https://isnap.csc.ncsu.edu/home/public/publication/marwan-2019-icer
[bastani]: https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html
[ailit]: https://ailiteracyframework.org/blog/empowering-learners-for-the-age-of-ai-literacy-framework/
