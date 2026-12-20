# Aqunopia

光の揺れる砂地で、魚の群れが向きを変えるのを待つ。
ウミガメと一緒にサンゴ礁を離れ、深い青へ潜っていく。
Aqunopia は、自分のペースで海を泳ぎ、気に入った景色を写真やノートに残せるウェブサイトです。

Aqunopia is a living ocean you can explore in your browser. Swim alongside
a turtle, follow a shoal over the reef or let the current carry you for a
while. Your chart grows as you travel. Keep photos and notes in your journal.

## First swim

Drag to look around. Swim with **W A S D**, rise with **E** and dive with **Q**.
Choose **R** for an automatic swim. Look around or move to take over again.
Open the instrument ring with **T** or select **Tools** by the speed scale.
Press **H** to hide the display and **?** for the full controls.

On touchscreens, drag the left side to swim, the right to look around,
or both at once. Drag two fingers on the left to rise or dive.
Tap the water to restore hidden instruments.

The interface supports Japanese and English. Saves live in this browser.
Use **B** to export a copy before switching browsers or clearing site data.

Use **B** to share a seed or a position. Open a link in your browser
or paste it into **Open a shared link or observation**. This also works with a link
beginning with `#` from an offline copy. Coordinates set a destination.
Swim there by hand or select a course with **R**. Your own observations
and starting position stay with your dive.

Export one observation from your journal to share a note or a photo.
Read a received observation from **B** and choose whether to follow
its bearing. Only your own discoveries enter your journal and chart.

## Run locally

Use Node.js 24 and a browser with WebGL 2. From this directory, run

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local ocean](http://127.0.0.1:4173/). The local server reads
only `dist/`. For a static web host, run `npm run build:web` and serve
the contents of `dist-web/` together. Both builds include the ready-to-use
models. Blender is only needed to work on the source art.

See [credits and licenses](CREDITS.md) for artwork, observations and tools.
