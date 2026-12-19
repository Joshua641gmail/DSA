# AI Music & 2D Dancing Avatar Studio (v1)

A 100% static browser app: no backend, no database, no build step.
Pure HTML + CSS + vanilla JS, with Tone.js loaded from a CDN.

## Deploy to GitHub Pages

1. Create a new GitHub repo and push the contents of this folder to the repo root.
2. In the repo go to **Settings → Pages**, set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Open `https://<your-username>.github.io/<repo-name>/`.

You can also just open `index.html` locally (an internet connection is needed for the Tone.js CDN).

## Features

- **Procedural AI music (Tone.js):** Chill Lo-Fi, Cyberpunk Bass, Upbeat Pop; BPM 80–160.
- **Optional prompt-to-music:** paste a free Hugging Face token + prompt (MusicGen small). The token stays in your browser; it is only stored if you tick "Remember".
- **Upload MP3/WAV** to test the dancer with your own songs.
- **Beat detection:** every source runs through a native `AnalyserNode`; Bass (20–150 Hz), Mid (150–2000 Hz), Treble (2000–8000 Hz) plus onset detection.
- **2D rigged dancer:** 3 characters (Neon Cyber-Bot, Retro Boombox Kid, Minimalist Ink Dancer) × 3 dance styles (Bounce & Groove, Robot Pop, High-Energy Jump), with a live spectrum behind it.
- **Presets:** save / rename / load / delete in `localStorage`.
- **Share link:** copies a URL like `?char=cyber&dance=groove&mood=lofi&bpm=100&int=100`.

Note: the Hugging Face Inference API is a third-party service. Its availability, model warm-up time and rate limits are outside this app's control; errors are shown in the drawer.

## Files

- `index.html` – layout and CDN script tag
- `style.css` – dark responsive UI
- `app.js` – audio engine, analysis, rig, themes, presets, sharing

---

## Version 2 roadmap: custom AI-generated avatars (still pure frontend)

### 1. Generate the character image from a text prompt
- Add an "Avatar Prompt" drawer. Request an image from a no-key endpoint such as Pollinations (`https://image.pollinations.ai/prompt/<encoded prompt>?width=768&height=1024&nologo=true`), or from a BYOK Hugging Face text-to-image model.
- Prompt template: *"full body character, front view, arms slightly out, plain white background, flat 2D illustration, <user text>"* so pose detection has a clean, T-ish pose.
- Load the result into an `<img crossOrigin="anonymous">` and draw it to an offscreen canvas.
- Optional: remove the plain background with a simple threshold or a CDN segmentation model.

### 2. Auto-rig with MediaPipe Pose Landmarker
- Load `@mediapipe/tasks-vision` from a CDN and run the Pose Landmarker in `IMAGE` mode once on the generated image.
- Read the 33 landmarks (shoulders, elbows, wrists, hips, knees, ankles, nose) and map them onto the existing rig: each limb gets a pivot at its joint and a bone length from landmark distances.
- Slice the image into body-part textures (head, torso, upper/lower arms and legs) with polygon clip masks around each bone, then render them in the same hierarchical transform code `drawDancer` already uses, replacing the vector theme drawing with `drawImage` calls.
- Add a small mesh-warp (triangulated quads per limb) later for smoother joints.
- Fallback: if no person is detected, keep a built-in theme and tell the user.

### 3. Save avatars locally with IndexedDB
- Create an `avatars` object store holding `{id, name, prompt, imageBlob, landmarks, createdAt}`.
- Add an "My Avatars" gallery (thumbnails via `URL.createObjectURL`), with rename/delete.
- Extend presets and share links with `avatar=<id>` (note: shared links only work on the same browser, since avatars live locally; optionally add export/import of avatar JSON + PNG).
- Request `navigator.storage.persist()` so the browser is less likely to evict saved avatars.
