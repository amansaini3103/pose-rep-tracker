# Exercise App frontend

This directory contains the React and TypeScript client built with Vite.

For the feature overview, requirements, and full setup instructions, see the [project README](../README.md).

To run the client from this directory:

```bash
npm install
npm run dev
```

## Run with Docker

From the repository root, build and run the production image:

```bash
docker build -t exercise-app ./client
docker run --rm -p 8080:80 exercise-app
```

Open `http://localhost:8080`. Nginx serves the Vite build and routes client-side paths such as `/exercise` back to the app. For webcam access on a deployed host, serve the container through HTTPS.
