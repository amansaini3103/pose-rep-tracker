import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { ExerciseType } from "../types/types";
import { SlidingWindow } from "../utils/SlidingWindow";

type VisiblePart = "left arm" | "right arm" | "left leg" | "right leg";
export type MovementPhase = "resting" | "concentric" | "eccentric";
export type FormIssueSummary = {
  message: string;
  reps: number;
};

const VISIBILITY_WINDOW_SIZE = 15;
const VISIBILITY_THRESHOLD = 0.7;
const ISSUE_CONFIRMATION_FRAMES = 8;
const NEAR_SIDE_VISIBILITY_THRESHOLD = 0.65;
const FAR_SIDE_VISIBILITY_THRESHOLD = 0.8;
const TECHNIQUE_THRESHOLDS = {
  bicepCurl: { upperArmDeviation: 35, flexedElbow: 75, extendedElbow: 140 },
  pushUp: { bodyLine: 155, flexedElbow: 55, extendedElbow: 160 },
  squat: { flexedKnee: 60, extendedKnee: 160 },
};

function isVisible(landmark: NormalizedLandmark | undefined, threshold: number) {
  return (landmark?.visibility ?? 0) >= threshold;
}

function angleAtJoint(
  landmarks: NormalizedLandmark[],
  firstIndex: number,
  jointIndex: number,
  lastIndex: number,
): number | null {
  const first = landmarks[firstIndex];
  const joint = landmarks[jointIndex];
  const last = landmarks[lastIndex];
  if (!first || !joint || !last) return null;

  const firstVector = [
    first.x - joint.x,
    first.y - joint.y,
    first.z - joint.z,
  ];
  const lastVector = [
    last.x - joint.x,
    last.y - joint.y,
    last.z - joint.z,
  ];
  const firstLength = Math.hypot(...firstVector);
  const lastLength = Math.hypot(...lastVector);
  if (
    firstLength === 0 ||
    lastLength === 0 ||
    !Number.isFinite(firstLength) ||
    !Number.isFinite(lastLength)
  ) {
    return null;
  }

  const dotProduct = firstVector.reduce(
    (total, value, index) => total + value * lastVector[index],
    0,
  );
  const cosine = Math.max(
    -1,
    Math.min(1, dotProduct / (firstLength * lastLength)),
  );
  return (Math.acos(cosine) * 180) / Math.PI;
}

export class FormCorrector {
  readonly exercise: ExerciseType;
  #visibilityBuffer = new Map<VisiblePart, SlidingWindow<boolean>>();
  #issueTracking = new Map<
    string,
    { consecutiveFrames: number; active: boolean; reps: Set<number> }
  >();

  constructor(exercise: ExerciseType) {
    this.exercise = exercise;
    this.#visibilityBuffer.set(
      "left arm",
      new SlidingWindow(VISIBILITY_WINDOW_SIZE),
    );
    this.#visibilityBuffer.set(
      "right arm",
      new SlidingWindow(VISIBILITY_WINDOW_SIZE),
    );
    this.#visibilityBuffer.set(
      "left leg",
      new SlidingWindow(VISIBILITY_WINDOW_SIZE),
    );
    this.#visibilityBuffer.set(
      "right leg",
      new SlidingWindow(VISIBILITY_WINDOW_SIZE),
    );
  }

  #recordVisibility(
    part: VisiblePart,
    landmarks: NormalizedLandmark[],
    landmarkIndices: number[],
    threshold: number,
  ) {
    const buffer = this.#visibilityBuffer.get(part);
    if (!buffer) {
      throw new Error(`Missing visibility buffer for ${part}`);
    }

    buffer.add(
      landmarkIndices.every((index) =>
        isVisible(landmarks[index], threshold),
      ),
    );
    return buffer;
  }

  correctForm(landmarks: NormalizedLandmark[]): {
    result: boolean;
    messages: string[];
  } {
    const isArmExercise =
      this.exercise === "Bicep Curl" || this.exercise === "Push Up";
    const nearPart: VisiblePart = isArmExercise ? "left arm" : "left leg";
    const farPart: VisiblePart = isArmExercise ? "right arm" : "right leg";
    const nearIndices = isArmExercise ? [11, 13, 15] : [23, 25, 27];
    const farIndices = isArmExercise ? [12, 14, 16] : [24, 26, 28];

    const nearSide = this.#recordVisibility(
      nearPart,
      landmarks,
      nearIndices,
      NEAR_SIDE_VISIBILITY_THRESHOLD,
    );
    const farSide = this.#recordVisibility(
      farPart,
      landmarks,
      farIndices,
      FAR_SIDE_VISIBILITY_THRESHOLD,
    );
    const nearSideMissing =
      nearSide.isFull() &&
      nearSide.getTrueRatio() < VISIBILITY_THRESHOLD;
    const farSideVisible =
      farSide.isFull() &&
      farSide.getTrueRatio() > VISIBILITY_THRESHOLD;
    const messages =
      nearSideMissing || farSideVisible
        ? [
            `Turn sideways to the camera with your left ${
              isArmExercise ? "arm" : "leg"
            } visible and your right side mostly hidden.`,
          ]
        : [];

    return { result: messages.length === 0, messages };
  }

  getTechniqueFeedback(
    landmarks: NormalizedLandmark[],
    worldLandmarks: NormalizedLandmark[],
    phase: MovementPhase,
  ): string[] {
    const feedback: string[] = [];

    if (this.exercise === "Bicep Curl") {
      if (
        [11, 13, 23].every((index) =>
          isVisible(landmarks[index], NEAR_SIDE_VISIBILITY_THRESHOLD),
        )
      ) {
        const upperArmToTorsoAngle = angleAtJoint(worldLandmarks, 13, 11, 23);
        if (
          upperArmToTorsoAngle !== null &&
          upperArmToTorsoAngle > TECHNIQUE_THRESHOLDS.bicepCurl.upperArmDeviation
        ) {
          feedback.push("Keep your upper arm close to your torso.");
        }
      }

      const elbowAngle =
        [11, 13, 15].every((index) =>
          isVisible(landmarks[index], NEAR_SIDE_VISIBILITY_THRESHOLD),
        )
          ? angleAtJoint(worldLandmarks, 11, 13, 15)
          : null;
      if (
        phase === "concentric" &&
        elbowAngle !== null &&
        elbowAngle > TECHNIQUE_THRESHOLDS.bicepCurl.flexedElbow
      ) {
        feedback.push("Curl higher to reach the top of the rep.");
      } else if (
        phase === "eccentric" &&
        elbowAngle !== null &&
        elbowAngle < TECHNIQUE_THRESHOLDS.bicepCurl.extendedElbow
      ) {
        feedback.push("Lower your arm until it is nearly straight.");
      }
    } else if (this.exercise === "Push Up") {
      if (
        [11, 23, 27].every((index) =>
          isVisible(landmarks[index], NEAR_SIDE_VISIBILITY_THRESHOLD),
        )
      ) {
        const bodyLineAngle = angleAtJoint(worldLandmarks, 11, 23, 27);
        if (
          bodyLineAngle !== null &&
          bodyLineAngle < TECHNIQUE_THRESHOLDS.pushUp.bodyLine
        ) {
          feedback.push("Keep your back straight from your shoulders through your hips to your ankles.");
        }
      }

      const elbowAngle =
        [11, 13, 15].every((index) =>
          isVisible(landmarks[index], NEAR_SIDE_VISIBILITY_THRESHOLD),
        )
          ? angleAtJoint(worldLandmarks, 11, 13, 15)
          : null;
      if (
        phase === "concentric" &&
        elbowAngle !== null &&
        elbowAngle > TECHNIQUE_THRESHOLDS.pushUp.flexedElbow
      ) {
        feedback.push("Lower until your elbows reach the target depth.");
      } else if (
        phase === "eccentric" &&
        elbowAngle !== null &&
        elbowAngle < TECHNIQUE_THRESHOLDS.pushUp.extendedElbow
      ) {
        feedback.push("Press back up until your arms are nearly straight.");
      }
    } else {
      const kneeAngle =
        [23, 25, 27].every((index) =>
          isVisible(landmarks[index], NEAR_SIDE_VISIBILITY_THRESHOLD),
        )
          ? angleAtJoint(worldLandmarks, 23, 25, 27)
          : null;
      if (
        phase === "concentric" &&
        kneeAngle !== null &&
        kneeAngle > TECHNIQUE_THRESHOLDS.squat.flexedKnee
      ) {
        feedback.push("Lower further to reach the squat target depth.");
      } else if (
        phase === "eccentric" &&
        kneeAngle !== null &&
        kneeAngle < TECHNIQUE_THRESHOLDS.squat.extendedKnee
      ) {
        feedback.push("Stand tall to finish the squat.");
      }
    }

    return feedback;
  }

  recordTechniqueFeedback(feedback: string[], repNumber: number): string[] {
    for (const [message, tracking] of this.#issueTracking) {
      if (!feedback.includes(message)) {
        tracking.consecutiveFrames = 0;
        tracking.active = false;
      }
    }

    for (const message of feedback) {
      const tracking = this.#issueTracking.get(message) ?? {
        consecutiveFrames: 0,
        active: false,
        reps: new Set<number>(),
      };
      tracking.consecutiveFrames++;
      if (tracking.consecutiveFrames >= ISSUE_CONFIRMATION_FRAMES) {
        tracking.active = true;
        tracking.reps.add(repNumber);
      }
      this.#issueTracking.set(message, tracking);
    }

    return Array.from(this.#issueTracking.entries())
      .filter(([, tracking]) => tracking.active)
      .map(([message]) => message);
  }

  getAnalysisSummary(): FormIssueSummary[] {
    return Array.from(this.#issueTracking.entries())
      .filter(([, tracking]) => tracking.reps.size > 0)
      .map(([message, tracking]) => ({
        message,
        reps: tracking.reps.size,
      }));
  }
}
