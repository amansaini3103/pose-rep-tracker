import { describe, expect, it } from "@jest/globals";
import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import { FormCorrector } from "../src/services/FormCorrector";

function createLandmarks(): NormalizedLandmark[] {
  return Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    visibility: 1,
  }));
}

describe("FormCorrector camera checks", () => {
  it("checks the selected Bicep Curl exercise name", () => {
    const corrector = new FormCorrector("Bicep Curl");
    const landmarks = createLandmarks();
    [12, 14, 16].forEach((index) => {
      landmarks[index].visibility = 0;
    });

    let result = { result: false, messages: ["not checked"] };
    for (let frame = 0; frame < 15; frame++) {
      result = corrector.correctForm(landmarks);
    }

    expect(result).toEqual({ result: true, messages: [] });
  });

  it("waits for a full visibility window before reporting a camera issue", () => {
    const corrector = new FormCorrector("Bicep Curl");
    const landmarks = createLandmarks();
    [11, 13, 15, 12, 14, 16].forEach((index) => {
      landmarks[index].visibility = 0;
    });

    for (let frame = 0; frame < 14; frame++) {
      expect(corrector.correctForm(landmarks).result).toBe(true);
    }
    const result = corrector.correctForm(landmarks);

    expect(result.result).toBe(false);
    expect(result.messages[0]).toContain("Turn sideways to the camera");
  });
});

describe("FormCorrector technique feedback", () => {
  it("prompts a bicep curl user to keep their upper arm near their torso", () => {
    const corrector = new FormCorrector("Bicep Curl");
    const landmarks = createLandmarks();
    landmarks[11] = { x: 0, y: 0, z: 0, visibility: 1 };
    landmarks[13] = { x: 1, y: 0, z: 0, visibility: 1 };
    landmarks[15] = { x: 2, y: 0, z: 0, visibility: 1 };
    landmarks[23] = { x: 0, y: 1, z: 0, visibility: 1 };

    const feedback = corrector.getTechniqueFeedback(
      landmarks,
      landmarks,
      "resting",
    );

    expect(feedback).toContain("Keep your upper arm close to your torso.");
  });

  it("flags a bent body line during a push-up", () => {
    const corrector = new FormCorrector("Push Up");
    const landmarks = createLandmarks();
    landmarks[11] = { x: 0, y: 0, z: 0, visibility: 1 };
    landmarks[23] = { x: 0, y: 1, z: 0, visibility: 1 };
    landmarks[27] = { x: 1, y: 1, z: 0, visibility: 1 };

    const feedback = corrector.getTechniqueFeedback(
      landmarks,
      landmarks,
      "resting",
    );

    expect(feedback).toContain(
      "Keep your back straight from your shoulders through your hips to your ankles.",
    );
  });

  it("reports sustained push-up issues live and counts affected reps", () => {
    const corrector = new FormCorrector("Push Up");
    const landmarks = createLandmarks();
    landmarks[11] = { x: 0, y: 0, z: 0, visibility: 1 };
    landmarks[23] = { x: 0, y: 1, z: 0, visibility: 1 };
    landmarks[27] = { x: 1, y: 1, z: 0, visibility: 1 };
    const detectedIssues = corrector.getTechniqueFeedback(
      landmarks,
      landmarks,
      "resting",
    );

    for (let frame = 0; frame < 7; frame++) {
      expect(
        corrector.recordTechniqueFeedback(detectedIssues, 1),
      ).toEqual([]);
    }
    expect(corrector.recordTechniqueFeedback(detectedIssues, 1)).toContain(
      "Keep your back straight from your shoulders through your hips to your ankles.",
    );

    corrector.recordTechniqueFeedback([], 1);
    for (let frame = 0; frame < 8; frame++) {
      corrector.recordTechniqueFeedback(detectedIssues, 2);
    }

    expect(corrector.getAnalysisSummary()).toEqual([
      {
        message:
          "Keep your back straight from your shoulders through your hips to your ankles.",
        reps: 2,
      },
    ]);
  });

  it("uses elbow angle and movement phase for push-up feedback", () => {
    const corrector = new FormCorrector("Push Up");
    const landmarks = createLandmarks();
    landmarks[11] = { x: 0, y: 0, z: 0, visibility: 1 };
    landmarks[13] = { x: 0, y: 1, z: 0, visibility: 1 };
    landmarks[15] = { x: 0, y: 2, z: 0, visibility: 1 };

    const feedback = corrector.getTechniqueFeedback(
      landmarks,
      landmarks,
      "concentric",
    );

    expect(feedback).toContain(
      "Lower until your elbows reach the target depth.",
    );
  });

  it("prompts a squat user to reach the rep's target depth", () => {
    const corrector = new FormCorrector("Squat");
    const landmarks = createLandmarks();
    landmarks[23] = { x: 0, y: 0, z: 0, visibility: 1 };
    landmarks[25] = { x: 0, y: 1, z: 0, visibility: 1 };
    landmarks[27] = { x: 1, y: 1, z: 0, visibility: 1 };

    const feedback = corrector.getTechniqueFeedback(
      landmarks,
      landmarks,
      "concentric",
    );

    expect(feedback).toContain(
      "Lower further to reach the squat target depth.",
    );
  });
});
