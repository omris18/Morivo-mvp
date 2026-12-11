# The Morivo website video

The finished video is `public/site/video/morivo-he.mp4` (38.5 seconds, 1920x1080, 30 fps, Hebrew
titles, **no sound**). It plays on the website's media page (`app/site/media/page.js`).

## Adding music later
No need to rebuild the video. Put the music file next to it and run (the picture is copied as is,
the music fades in and out and is cut to the video's length):

    ffmpeg -i public/site/video/morivo-he.mp4 -i music.mp3 -filter_complex \
      "[1:a]atrim=0:38.5,afade=t=in:d=1,afade=t=out:st=36:d=2.5,volume=0.8[a]" \
      -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -shortest -movflags +faststart out.mp4

Then replace `morivo-he.mp4` with `out.mp4`. The music must be licensed for commercial use.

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
