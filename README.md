# Block Story AI Studio

Android-controlled Roblox-style 3D story animation studio. One connected
blocky town, a consistent cast, a multi-scene story timeline, and video
export — all in a single `index.html` (Three.js from CDN, no build step).
Open it on a phone browser or serve the folder with any static server.

## What it does

- **Connected town** — home neighborhood, school + basketball court, burger
  shop, market with a real open entrance and stocked shelves, clinic,
  library, civic plaza with fountain, park, bus stop, fuel and fire
  stations, bakery, grocery, cafe, apartments and extra homes, joined by
  roads with crosswalks, traffic lights, moving traffic and drifting clouds.
  Day/night toggle; every location stays in the same world.
- **Consistent cast** — character creator (presets, skin/hair/shirt/pants,
  hairstyle, face, accessory) plus up to 8 characters in scene. The cast is
  saved on the device and restored on reload, so timeline character
  references survive closing the page.
- **Story timeline** — up to 24 shots / 180 seconds. Each shot stores
  location, acting character, second character, both actions, camera size,
  camera angle, camera movement, speaker, dialogue and duration. Shots can
  be reordered, edited in place and deleted. Only the shot's cast is visible
  during preview/render — no stray characters in the background.
- **Actions** — stand, talk, walk, run, wave, point, clap, jump, sit,
  dance, celebrate, sad, laugh, shake hands, give/receive, fall down.
  Walk/run shots really travel, facing their direction of travel, with the
  camera tracking in front.
- **Cinematic camera** — wide/medium/close × front, three-quarter, side,
  over-the-shoulder and drone angles, framed relative to the actor's facing
  so faces stay visible; slow push-in, pull-back, pan, track or static
  movement per shot.
- **Dialogue & audio** — speech bubbles, device text-to-speech per line
  (preview speaks each shot's line with a per-speaker pitch), and one local
  voice/music file mixed into the render. Device TTS itself cannot be
  captured into the video file by the browser.
- **Video render** — vertical 9:16 (Shorts/TikTok), landscape 16:9 or
  square 1:1 at 480p/720p, 30 FPS, MP4 when the browser supports it
  (otherwise WebM). Captions are **burned into the file**: one bold yellow
  word at a time, a karaoke line, or none.
- **Projects** — export/import the whole project (cast, timeline, dialogue,
  camera work, props, render settings) as one JSON file. A complete
  60-second, four-character, six-scene sample story is built in.
- **Studio editor** — Roblox-Studio-style Toolbox (parts with studs, sphere,
  cylinder, wedge, tree, car, house, lamp, bench, sign, ball, spawn),
  Explorer, Properties (position/rotation/scale/size XYZ/colour/behaviour),
  click-select, drag-move with grid snap, undo/redo, Edit/Playtest modes.
- **More locations & looks** — office, hospital and police/jail interiors;
  per-shot time of day and rain/snow; fade transitions; character outfits
  (hoodie, suit, sport, school, dress) and height; phone/book/cup actions.
- **Recorded voice** — record your own voice per shot; it plays in preview
  and is mixed into the render with the music ducked underneath.

## Develop

```bash
node scripts/validate.mjs   # syntax + id + option-coverage checks
node scripts/smoke-test.mjs # runtime flows: sample, actions, camera, captions, render
python3 -m http.server      # then open http://localhost:8000
```

## Known limits / roadmap

- Interiors are open-front dollhouse stages (home, classroom, burger shop,
  market, office, hospital, jail); exteriors are detailed facades.
- Rendering is real-time capture: keep the page open and in front while it
  records. MP4 depends on the phone browser's encoder; WebM is the fallback.
- No collision yet — free-roam walking can pass through buildings.
- Planned: resize handles in the viewport, outfit texture variants,
  render-in-parts for long stories, more prop behaviours.
