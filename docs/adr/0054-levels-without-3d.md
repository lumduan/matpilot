# ADR 0054: a Learn level where 3D cannot be drawn

- Status: **Accepted** 2026-12-31, as recommended and built (proposed 2026-12-30).
- Date: 2026-12-30
- Builds on: [ADR 0020](0020-physics-on-the-mat.md) (a run in 3D, step 13b),
  [ADR 0022](0022-learn-course.md) (the course).

## Context

A Learn level shows its mat and its robot in 3D only. In a browser that cannot draw in 3D (WebGL) the
view held one line, "This browser cannot draw in 3D", and nothing else: Run still ran and the page
said whether the level was passed, but the child never saw the robot move, and "Watch how to pass"
was empty.

Who that is: a computer whose graphics chip or driver the browser will not use. Chrome drew WebGL on
the processor there (SwiftShader). Its makers, in February 2025: "SwiftShader is used by devices
without hardware acceleration for WebGL. This is approximately 2.7% of WebGL contexts", and "our
numbers indicate that these are primarily older Windows workstations" ([blink-dev][blink]). They
announced there that Chrome stops doing so on desktops: "WebGL context creation will fail instead of
falling back to SwiftShader" (planned for Chrome 137; the thread's end could not be read, so whether
and where it has happened is not known here). MatPilot is made for children with few chances: an old
school computer is just what they have.

Measured on 2026-12-30, level 1-5, a window of 1366 × 768, Chrome 160:

| Computer                                             | Pictures of a run        |
| ---------------------------------------------------- | ------------------------ |
| A graphics chip (Intel Arc A380)                     | 60 a second              |
| The same, its processor slowed 6 times               | about 50 a second        |
| No chip, WebGL on two cores of a 1.7 GHz server chip | one in 5 to 10 s         |
| The same, with a quarter of the pixels, no shadows   | hardly better (1 in 5 s) |

So on a computer with a chip the 3D view is fast enough however slow the processor, and without one no
simpler 3D view helps. (The server was also doing other work; an old PC's own figure is not known.)

## Decisions

**D1. The same run, from straight above, on a plain 2D canvas** (`src/lib/ldraw/flat-view.ts`). It
is the same `RunView` the 3D view is, so all round it works as before: playback, step by step, the
ruler, "Follow the robot", the flags that fade, the dust, a team's two robots, the place of the
Success sign. "Whole mat" and "From above" are the same picture there.

**D2. The robot is the real one, seen from above:** pictures of the course's four robots and of the
claw's two fingers, drawn from their LEGO models by `scripts/part-pictures/` (`--robots`), about
20 kB each, asked for only when the view is flat. The fingers turn on their own axles. A test holds
the pictures' places to the models.

**D3. It comes by itself:** when the browser cannot draw in 3D, when it is slow to, and when a 3D
view fails for another reason (its code did not come). The first two hold for every level of the
visit; a view that failed is flat alone, and the next level tries 3D again. Slow means: a picture
drawn again 0.4 s after the view is ready, and waited for, takes more than 250 ms, and so does a
second one a moment later (one that takes over a second needs no second).

**D4. One line says so,** in the view's corner. On a slow device, and after a failure, a "3D" button
stands beside it. Whoever presses it on a slow device keeps 3D for that visit (this tab), not for good:
a child who only wants to see what it does is not left with a view that hardly moves.

**D5. Only the Learn levels, the made ones and "Watch how to pass".** The Mats page has a view from
above already. The Robots page's 3D model still needs WebGL, and says so.

**D6. Graphics the device takes away** (2026-12-31, **Accepted** 2027-01-01). A phone or tablet short of memory
takes a page's graphics away, mostly while another app is in front. When they come back the view
is drawn again, as before. When they do not come back within 2 s with the page in front, the view is
made anew on a new canvas, which gets graphics of its own: in 3D, with the robot where the run is.
Before, the view stayed empty until Run was pressed, and every level of that visit was then drawn from
above, though 3D worked. A device that takes them a third time, or gives a new canvas none, is drawn
from above (D3). The Mats page's 3D view is made anew in the same way (`src/lib/ldraw/graphics-lost.ts`),
and says that 3D cannot be drawn when they are taken a third time: it has a view from above of its own.
Run pressed while they are away waits for them in the same way.
Only tried in Chrome, with the browser's own way to take graphics away (`WEBGL_lose_context`), not on a
phone that did it by itself.

## Not done

- Heights are not seen from above: a lifted parcel only gets a longer shadow.
- No old computer has been tried: the checks use Chrome with its graphics switched off.

[blink]: https://groups.google.com/a/chromium.org/g/blink-dev/c/yhFguWS_3pM
