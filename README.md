# Floral Transition Generator

Web app that recreates the green-screen flower bloom, recolors the petals, adds the transition sound from `video 126.mp4`, and downloads an MP4.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Pick a flower color, preview the transition, then generate and download the MP4. The green background stays in place so the clip can still be keyed in an editor.

## Production

```bash
npm run build
npm start
```

The app and API run together on [http://localhost:4173](http://localhost:4173). Health check: `/health`.

## Jenkins

The included `Jenkinsfile` builds the Docker image, smoke-tests ffmpeg and the UI files, then deploys with Docker Compose on port `4173`.
# floral-transition
