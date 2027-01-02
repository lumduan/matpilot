# ADR 0062: A run as a short video to keep

- Status: **Proposed** 2027-01-02
- Date: 2027-01-02
- Builds on:
  - [ADR 0059](0059-draw-with-the-robot.md): Draw with the robot, whose picture a child can save;
  - [ADR 0054](0054-levels-without-3d.md): a level drawn from straight above where 3D cannot be;
  - [ADR 0049](0049-opened-inside-another-app.md): how a file is handed to a child, and what is said
    where none can be;
  - [ADR 0057](0057-a-copy-for-a-school.md): a page at a plain `http://` address, and what browsers keep
    from it.

## Context

What a child makes on MatPilot moves. The picture of a drawing shows what came of it, and a certificate
that something was learnt; neither shows the robot a child made drive. A grandmother will not open the
site, choose the level and press Run. She will look at ten seconds of film in the app the family writes
to each other in.

The rules that hold for everything here hold for this: nothing leaves the device, nothing is fetched from
elsewhere, and there is no new dependency.

## What was measured

**1. A browser can make the kind of film phones play.** Two ways exist. `MediaRecorder` records what a
canvas shows, in real time. WebCodecs' `VideoEncoder` hands over the encoder the device has for its own
camera, one picture at a time. On 2027-01-02, in Linux builds on a server of eight slow cores (1.7 GHz),
960 × 720 points:

| Engine       | `MediaRecorder`                         | `VideoEncoder`, H.264: 300 pictures, a film of 10 s |
| ------------ | --------------------------------------- | --------------------------------------------------- |
| Chrome 160   | MP4 with H.264 when asked for; else VP9 | yes, in 2.1 s                                       |
| Chromium 159 | the same                                | yes, in 2.0 s                                       |
| Firefox 159  | WebM with VP8 only                      | yes, in 4.8 s                                       |
| WebKit 27.2  | none in this build (Safari has one)     | yes, in 3.1 s                                       |

Apple's list of [what an iPhone plays](https://support.apple.com/en-us/125089) has HEVC, H.264 and AV1, and
not VP8 or VP9. What [WhatsApp takes from programs](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
is H.264 only; it asks for the Main profile without B-frames or the Baseline one, because its Android app
does not show High with B-frames, and for the file's index before its pictures (both read 2027-01-02).

**2. Which browsers have it.** `VideoEncoder` is in Chrome since 94, Safari since 16.4 and Firefox since 130
on computers, and not in Firefox for Android
([MDN's data](https://github.com/mdn/browser-compat-data/blob/7aa883731de67358040b80e40d94da42c174e332/api/VideoEncoder.json)).
It is kept from a page at a plain `http://` address ([the standard](https://www.w3.org/TR/webcodecs/#videoencoder-interface)
marks it `SecureContext`). WebKit passes on the form of stream asked for whatever the system
([its source](https://github.com/WebKit/WebKit/blob/cac450a1c606e97a588eadcd43f419ebbdefe45d/Source/WebCore/Modules/webcodecs/WebCodecsVideoEncoder.cpp#L165)),
so an iPhone should give what the Linux build gave. MatPilot's floor is Safari 15.4, Chrome 98 and Firefox 114.

**3. Each engine has its own ideas about the rest.** Firefox's pictures in the High profile came out of
order (B-frames), so the film jumped. Its description of an MP4's stream lacks bits the standard wants set,
and ffmpeg warns of it. And the same red was not the same: Chrome wrote full-range colours, Firefox one
standard's colours under another's name, WebKit colours with no name at all, 18 of 255 off in ffmpeg.

**4. What the whole of it takes**, on the built site, on that server:

| The run                                                     | The film                  | Made in |
| ----------------------------------------------------------- | ------------------------- | ------- |
| A level of the first unit, in 3D on a small graphics chip   | 6 s, 0.6 MB               | 3 s     |
| A square, the same                                          | 10 s, 1.6 MB              | 7 s     |
| A square, the processor slowed 8 times, a phone's window    | 10 s, 1.5 MB              | 18 s    |
| A square, the processor slowed 20 times, the same           | 10 s, 1.6 MB              | 57 s    |
| A flower of over a minute, from above, without 3D           | 19 s, ×4, 3.6 MB          | 23 s    |
| The longest run there is, 120 s, in 3D                      | 24 s, ×6, 5.7 MB          | 23 s    |
| A square in another tab than the one looked at              | 10 s, 1.7 MB              | 8 s     |
| A square in WebKit 27.2, no graphics chip                   | 10 s, 15 a second, 0.6 MB | 28 s    |
| A square in Firefox 159, from above (that one had no WebGL) | 10 s, 1.4 MB              | 7 s     |

While a film was made the page answered within 0.1 s, and within 0.7 s with the processor slowed 20 times.
Each film played in the browser that had made it, and the ones saved from Chrome, Chromium, Firefox and
WebKit were read by ffmpeg without a complaint.

## Decisions

**D1. Video, beside Save the picture, on Draw with the robot; and beside Next once a level is passed.** A
press opens a window where the film can be seen growing, with how much is done and Stop. Then it plays
there, over and over, with one button, Save the video. Nothing about either page changes before a run is
over. A run that did not pass has no such button: the way on is the help there. A guide and a race have
no run on a mat, and the levels that ask about an AI's program have a result of their own: no button either.

**D2. WebCodecs, and an MP4 written by MatPilot itself.** H.264, Constrained Baseline at level 3.1, one
picture after another with none that waits for a later one; 960 × 720, 30 pictures a second, at most
2.5 million bits a second. That is the plainest film there is, and what the apps above ask for. MatPilot
turns each picture into the encoder's own colours (BT.709) and writes their name into the file, so that red
is the same red from every browser; it takes the encoder's stream apart and writes the file's index itself
(`mp4.ts`, `h264.ts` and `colours.ts` in `src/lib/film/`, some 300 lines, with tests that read the file back). A library would be many times that, and
would know sound, other formats and other files, none of them needed.

**D3. `MediaRecorder` is not the second way.** It would serve Safari 15.4 to 16.3 and Firefox for Android.
Firefox writes only WebM, which is not on the iPhone's list; and it records in real time, so that a slow
phone would drop pictures. A film that will not open is worse than none.

**D4. Where no film can be made the button stays, grey, and a press says why:** this browser cannot make a
video, or this page's address cannot, and at matpilot.org it can. The browser is asked
(`isConfigSupported`), never guessed from its name. After a film is made the window plays it: if the device's
own player refuses it, the window says that it could not be made, and has nothing to save.

**D5. The film is drawn again from the run, not caught from the screen.** A second view of the same run, out
of sight, is put at each picture's moment: so the film is as smooth on a slow phone as on a fast computer,
only later. It is 3D where the page is 3D, and from above where the page is ([ADR 0054](0054-levels-without-3d.md)).
Between two pictures the page may answer a press. A device that would need more than about 45 seconds makes
15 pictures a second and not 30. The camera looks down on the whole mat, more steeply than "Whole mat" does:
in a film's shape that view was one third table and sky.

**D6. Twenty seconds at the most, and the end.** A longer run plays faster, 2, 3, 4, 6 or 8 times, and the film
says so in a corner (▸▸ ×4): family will watch twenty seconds, and the file stays under 8 MB. Half a second
before the robot starts, then the run; then, for two seconds, the finished drawing, or the level's sign with
its stars, on whichever side the robot is not.

**D7. What is not in it.** No child's name, no date, no program, and no sound. "matpilot.org" is small in a
corner, as on the picture: whoever asks where it was made can read it. The file is called
`matpilot-video.mp4` and holds no time of its making.

**D8. It is kept the way a picture is.** A phone or tablet shows its own Share sheet, where the child or a
grown-up chooses whom to send it to; a computer puts it in Downloads (`keepFile`, with a picture's rules, and
the window that says so where an app's own browser saves no file). MatPilot sends nothing and does not learn
that a film was made.

## Not done, and why

- **Sound.** The motors' sounds could be made again and encoded, but encoders of sound differ more between
  browsers, and films in chats play without sound first.
- **A film of the blocks beside the robot.** It would show how; the letters would be too small on a phone. The
  program has its own picture ([ADR 0042](0042-share-a-program-by-link.md)).
- **A run on the Mats page, today's level's row, a race.** The first would be the next place to ask for it.
- **Real phones.** All of this was tried in the engines on a server, in none on a phone in a hand. Before it is
  called finished: an iPhone and an Android phone, a film each, sent to the other in the family's app.
