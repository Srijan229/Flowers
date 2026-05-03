# Grow One With Me

Interactive hand-tracked flower app built with React, Vite, TypeScript, and MediaPipe. The page uses the webcam in-browser, tracks one or two hands, and renders a live flower overlay on top of the mirrored camera feed.

## Stack

- React 18
- Vite 5
- TypeScript
- `@mediapipe/tasks-vision`

## Requirements

- Node.js 18+ recommended
- A browser with webcam support
- HTTPS in production

## Local Development

```bash
npm install
npm run dev
```

Open the Vite URL in your browser and allow camera access.

## Build

```bash
npm run build
```

The production files are generated in `dist/`.

## Deployment Notes

- This is a static frontend app. There is no backend to deploy.
- The site must be served over HTTPS in production or camera access may be blocked by the browser.
- The hand-tracking model and WASM assets are loaded at runtime from external URLs, so the deployed site needs normal outbound internet access.

## Deploy To Netlify

1. Push this project to GitHub.
2. In Netlify, choose "Add new site" -> "Import an existing project".
3. Select the repository.
4. Use these settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Deploy the site.
6. Open the deployed HTTPS URL and test camera permission.

## Deploy To Vercel

1. Push this project to GitHub.
2. In Vercel, create a new project from the repository.
3. Keep the detected Vite settings, or set:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Deploy.
5. Open the deployed HTTPS URL and test camera permission.

## Project Structure

- `src/App.tsx`
- `src/components/LandingScreen.tsx`
- `src/components/ARFlowerScene.tsx`
- `src/components/FlowerOverlayCanvas.tsx`
- `src/hooks/useHandTracking.ts`
- `src/styles.css`
