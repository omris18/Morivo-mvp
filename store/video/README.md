# The Morivo website video

The finished video is `public/site/video/morivo-he.mp4` (38.5 seconds, 1920x1080, 30 fps, Hebrew
titles, with sound). It plays on the website's media page (`app/site/media/page.js`).

## Sound
Both videos carry the owner's own soundtrack: he downloaded the silent files, added music and
effects in his editor and sent them back. `sound-finish.py` then did the last touches on the
audio only (the picture is copied as is): a rising bubble and a pop when the logo bubble bursts
(35.4 s here, 73.65 s in the demo), a short fade-in, level balancing with a soft ceiling, and in
the demo a brief dip of the music around the pop. In this short video his music ended at 31 s,
so the last 3.5 s of it repeat under the end card and fade out. The script expects `in-short.wav`
/ `in-demo.wav` (the audio of his files) and writes `out-*.wav`; mux with
`ffmpeg -i video.mp4 -i out.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k out.mp4`.
The media page loads the files with `?v=2` so browsers drop the old silent copies - raise the
number whenever a video file is replaced.

## How it was built
- Three AI clips supplied by the owner (alley 0-6.5s, selfie 19.5-24.6s, evening 24.6-29.6s). The
  raw clips are not in the repository.
- `comp.html` draws everything else for a given moment (`setT(seconds)`): the titles over the
  clips, the four numbered slides with real app screens, the end card. `render.js` screenshots it
  30 times a second with a transparent background; ffmpeg lays those frames over the clips.
- `comp.html` expects, in its own folder: `npm i @fontsource/heebo`, `morivo-icon.svg` (from
  `public/`), and `route.jpg`, `join.jpg`, `map.jpg`, `mission.jpg`, `book.jpg` - the phone screen
  cropped (210,557)-(1113,2763) from `store/screenshots/app-store/iphone-6.9/he/`.
- To change a title or timing, edit `comp.html` (the `SLIDES` and `CAPS` lists hold the times).

## The app demo video
`public/site/video/morivo-demo-he.mp4` (77.7 seconds, 1920x1080, 30 fps, Hebrew titles, with
sound) is recorded from the live app itself, on a real experience the AI built.

- Record: run the "Demo video recording" workflow on GitHub (`.github/workflows/demo-video.yml`,
  by hand, with the live site URL). It runs `tests/live/demo-video.mjs`, which creates a family day
  trip, publishes it, joins from a phone, completes missions, opens the memory book and deletes the
  experience. The recordings (`organizer.webm`, `participant.webm`), sharp stills and `marks.json`
  land on the `demo-video-output` branch (replaced on every run).
- Edit: `demo/build.js` cuts the recordings into titled scenes (the `S` list holds source times,
  speed and caption; nothing is sped up past 1.5x, and the description typing is zoomed in and
  slowed to 0.5x) and joins them with the two animated parts from `demo/anim.js`: the memory book
  with page turns (drawn from the `org-09-book-*.png` stills) and the closing logo bubble.
  Run `node anim.js`, turn `f-book/` and `f-outro/` into `a-book.mp4` and `a-outro.mp4` with
  ffmpeg, then `node build.js`. Both scripts hold the working-folder paths of the session that
  made them; point them at where the recordings and `@fontsource/heebo` are.
- Sound: see "Sound" above.
