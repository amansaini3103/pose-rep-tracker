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
