# Our Little World

A romantic, interactive React + Three.js scene with a custom mountain overlook, two animated characters, scenic modes, a photo gallery, and optional background music.

## Run locally

1. Install Node.js (LTS): https://nodejs.org/
2. Open a terminal in the project folder.
3. Install dependencies and start the Vite development server:

   ```bash
   npm install
   npm run dev
   ```

4. Open the local URL printed by Vite, usually http://localhost:5173.

## Build for deployment

```bash
npm run build
```

The production site is generated in `dist/`.

To preview the production build locally:

```bash
npm run preview
```

## Features

- Interactive three-dimensional mountain and river landscape
- Animated couple with **Together** and **Hug** poses
- **Sunset** and **Moonlight** scenery modes
- Memory keepsakes that open the photo and diary experience
- Browser-generated ambient music using the Web Audio API
- Responsive desktop and mobile presentation

## Controls

The controls appear in the navigation bar:

- **Together / Hug** — change the couple's pose.
- **Sunset / Moonlight** — switch the scene's lighting and atmosphere.
- **Music** — cycle through available tracks, then turn music off.
- Memory objects in the scene — open the memory gallery or diary overlay.

## Project structure

```text
src/
├── App.jsx                 # Main React scene, characters, scenery, and controls
├── style.css               # Scene and interface styles
├── memories/
│   ├── Memories.jsx        # Memory gallery and diary overlay
│   ├── memories.css
│   ├── diary.js
│   └── photos/             # Couple photo assets
└── music/
    ├── player.js           # Web Audio engine and track cycling
    └── tracks/
        ├── music1.js       # Sunset Overlook
        └── music2.js       # Starlit Quiet
```

## Adding music

The music player automatically discovers JavaScript modules in `src/music/tracks/` using Vite's `import.meta.glob`.

To add a track:

1. Duplicate `music2.js` as `music3.js`, `music4.js`, and so on.
2. Update the exported `name`, `bpm`, tone settings, progression, and melodies.
3. Restart or rebuild the app if the development server does not pick up the new file immediately.

Tracks are sorted numerically by filename and appear in the Music button in that order. Clicking cycles through the tracks and then turns playback off.

Example:

```js
export default {
  name: 'My Track',
  bpm: 52,
  tone: {
    warmthHz: 2600,
    breezeGain: 0.03,
    padGain: 0.05,
    pianoGain: 0.18,
    delayGain: 0.25,
  },
  progression: [
    // 8 bars: { bass, pad, arp }
  ],
  melodies: [
    // 8 melody layers for the progression
  ],
};
```
