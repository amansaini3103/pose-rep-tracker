# Pose Rep Tracker

**Repository:** https://github.com/amansaini3103/pose-rep-tracker

Pose Rep Tracker is a browser-based workout tracker that uses your webcam and MediaPipe pose estimation to count repetitions and provide exercise-specific form cues.

The pose model uses machine learning to estimate body landmarks. Rep counting and form feedback are handled by exercise-specific angle thresholds and rules; the app does not use a chatbot or generative AI.

## Demo

![Bicep curl rep tracking demo](./curl%20demo.gif)

## Features

- Real-time pose estimation with MediaPipe PoseLandmarker
- Rep counting with a three-state movement cycle: resting, concentric, and eccentric
- Camera-position guidance and live technique cues
- Landmark smoothing with a sliding-window median filter and moving averages
- A visual indicator for the current rep angle and target
- A workout summary with completed reps and sustained technique issues

## Available exercises

- Bicep Curl
- Push Up
- Squat

The app guides you to position your left side toward the camera. Personal calibration and additional exercise variations are not currently available.

## How it works

### Pose estimation

MediaPipe's PoseLandmarker analyzes webcam frames in the browser and estimates 33 body landmarks. The app uses the estimated world landmarks to calculate joint angles for rep tracking and technique feedback.

### Rep counting

Each exercise uses a three-state machine:

```text
Resting -> Concentric -> Eccentric -> Resting + rep
```

Transitions are based on exercise-specific angle thresholds.

### Smoothing and form feedback

The app smooths angle measurements with a sliding-window median filter and moving averages to reduce noise. It also checks camera positioning and technique, showing guidance when a problem is detected. Sustained technique issues are summarized when you finish a workout.

## Tech stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- MediaPipe Tasks Vision
- Jest

## Requirements

- Node.js 20.19+ or 22.12+
- A webcam and permission to use it
- A modern Chromium-based browser (Chrome or Edge recommended)

## Run locally

From the repository root:

```bash
git clone https://github.com/amansaini3103/pose-rep-tracker.git
cd pose-rep-tracker/client
npm install
npm run dev
```

Open the local URL printed by Vite (by default, `http://localhost:5173`).

## Deploy to EC2 with GitHub Actions

The workflow in `.github/workflows/deploy.yml` runs the production build for pull requests and deploys pushes to `main` directly to an EC2 instance. It uses AWS Systems Manager to connect to the instance, clones this public repository, builds the Docker image there, and restarts the container. Caddy serves the app over HTTPS using the hostname in `Caddyfile`. This deployment does not use ECS or ECR.

The EC2 instance must have Docker and Git installed, an instance profile with `AmazonSSMManagedInstanceCore`, and be online in Systems Manager. Its security group must allow inbound HTTP (80) and HTTPS (443). The hostname in `Caddyfile` must resolve to the instance's public IP so Caddy can obtain a TLS certificate.

In the GitHub repository, add the Actions variables `AWS_REGION` and `EC2_INSTANCE_ID`, and the Actions secrets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. These keys belong to a dedicated IAM user with permission to send and check Systems Manager commands for this instance. This avoids GitHub OIDC; protect the secrets and rotate the access key periodically.

## Use the app

1. Select **Track a workout** or **Start a workout**.
2. Choose an exercise and follow the camera-positioning guidance.
3. Select **Start workout** and allow camera access when prompted.
4. Follow the on-screen feedback while exercising.
5. Select **Finish workout** to see your rep count and any sustained technique issues.

## Project structure

```text
pose-rep-tracker/
├── client/       # React, TypeScript, and Vite application
├── README.md
└── curl demo.gif # Demo recording
```

## Limitations

- Pose estimation works best in good lighting with an uncluttered background.
- Occluded or out-of-frame joints can reduce tracking accuracy.
- The app is designed primarily for desktop; camera and model performance vary by device.
- Form feedback is an estimate based on detected landmarks, not a medical assessment.

## Contributing

Issues and pull requests are welcome. Before submitting a change, run:

```bash
cd client
npm run lint
npm test -- --runInBand
npm run build
```

## Author

- [amansaini3103](https://github.com/amansaini3103)

## License

No license file is currently included in this repository.
