import { PoseLandmarker, DrawingUtils } from "@mediapipe/tasks-vision";
import ClientWebcam from "./ClientWebcam";
import { useState, useRef, useMemo, useEffect } from "react";
import Webcam from "react-webcam";
import { createPoseLandmarker } from "./Pose";
import "../css/PoseCamController.css";
import { ExerciseCalculator } from "./ExerciseCalculator";
import { ExerciseLogic } from "./ExerciseLogic";
import { filterLandmarksByLandmarks } from "../utils/functions";
import RepMachine from "./RepMachine";
import {
  FormCorrector,
  type FormIssueSummary,
} from "./FormCorrector";
import FormModal from "./FormModal";
import Modal from "react-modal";
import { PoseRender } from "./PoseRender";
import DropDownMenu from "../components/Dropdown";
import type { ExerciseType } from "../types/types";
import { toast } from "sonner";

Modal.setAppElement("#root");

const PoseCamController = () => {
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const webcamRef = useRef<Webcam | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // to keep calling main loop:
  // needs to be a ref unlike a "let" in google's official code
  // because setLastVideoTime would cause a re-render:
  const ExerciseCalculatorRef = useRef<ExerciseCalculator | null>(null);
  const ExerciseLogicRef = useRef<ExerciseLogic | null>(null);
  const FormCorrectorRef = useRef<FormCorrector | null>(null);
  const PoseRenderRef = useRef<PoseRender | null>(null);
  // track landmarker loading:
  const [isLoaded, setIsLoaded] = useState(false);
  const [noCam, setNoCam] = useState<boolean>(false);
  const [camEnabled, setCamEnabled] = useState(false);
  const [displayReps, setDisplayReps] = useState(0);
  const [displayAngle, setDisplayAngle] = useState(180);
  const [modalErrors, setModalErrors] = useState<string[]>([]);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [techniqueFeedback, setTechniqueFeedback] = useState<string[]>([]);
  const [sweetSpot, setSweetSpot] = useState<number>();
  const [modalSize, setModalSize] = useState({ height: 0, width: 0 });
  const [workoutAnalysis, setWorkoutAnalysis] = useState<{
    exercise: ExerciseType;
    reps: number;
    issues: FormIssueSummary[];
  } | null>(null);
  const [exercise, setExercise] = useState<ExerciseType | "">("");

  // need to run only once to determine if user has permissions:
  const hasGetUserMedia = useMemo(
    () => !!navigator.mediaDevices?.getUserMedia,
    [],
  );

  useEffect(() => {
    if (!hasGetUserMedia) setNoCam(true);
  }, [hasGetUserMedia]);

  // poseLandmarker initialization:
  useEffect(() => {
    async function init() {
      const landMarker = await createPoseLandmarker();
      landmarkerRef.current = landMarker;
      setIsLoaded(true);
    }
    init();

    // necessary to stop PoseRenderRef
    // when cam turned off or component unmount:
    return () => {
      PoseRenderRef.current?.dispose();
    };
  }, []);

  // start/finish button clicks:
  useEffect(() => {
    function finishWorkout() {
      PoseRenderRef.current?.dispose();
      ExerciseCalculatorRef.current = null;
      ExerciseLogicRef.current = null;
      FormCorrectorRef.current = null;
    }
    function startWorkout() {
      setDisplayAngle(180);
      setDisplayReps(0);
      setModalErrors([]);
      setIsFormModalOpen(false);
      setTechniqueFeedback([]);
      const exerciseCalc = exercise ? new ExerciseCalculator(exercise) : null;
      if (!exerciseCalc) return;
      setSweetSpot(exerciseCalc.states["angleState 2"]);
      const exerciseLogic = new ExerciseLogic(exerciseCalc);
      const formCorrector = new FormCorrector(exerciseLogic.exercise);
      ExerciseCalculatorRef.current = exerciseLogic.exerciseCalculator;
      ExerciseLogicRef.current = exerciseLogic;
      FormCorrectorRef.current = formCorrector;

      // main loop:
      if (webcamRef.current && landmarkerRef.current && canvasRef.current) {
        PoseRenderRef.current = new PoseRender(
          landmarkerRef.current,
          webcamRef.current,
          canvasRef.current,
        );

        PoseRenderRef.current.start(
          (landmarkArr, worldLandmarkArr, drawingUtils) => {
            const formCorrector = FormCorrectorRef.current;
            const formCheck = formCorrector?.correctForm(landmarkArr);

            if (!formCheck || !formCheck.result) {
              setIsFormModalOpen(true);
              const video = webcamRef.current?.video;
              if (video) {
                const nextSize = {
                  height: video.videoHeight,
                  width: video.videoWidth,
                };
                setModalSize((previous) =>
                  previous.height === nextSize.height &&
                  previous.width === nextSize.width
                    ? previous
                    : nextSize,
                );
              }
              const messages = formCheck?.messages ?? [
                "Form checking is unavailable. Restart the workout.",
              ];
              setModalErrors((previous) =>
                previous.length === messages.length &&
                previous.every((message, index) => message === messages[index])
                  ? previous
                  : messages,
              );
              setTechniqueFeedback([]);
              return;
            }

            setIsFormModalOpen(false);
            setModalErrors((previous) =>
              previous.length === 0 ? previous : [],
            );
            const exerciseCalculator = ExerciseCalculatorRef.current;
            const exerciseLogic = ExerciseLogicRef.current;
            if (!exerciseCalculator || !exerciseLogic || !formCorrector) {
              setIsFormModalOpen(true);
              setModalErrors(["Workout tracking is unavailable. Restart the workout."]);
              setTechniqueFeedback([]);
              return;
            }
            const filteredLandmarkArr = filterLandmarksByLandmarks(
              landmarkArr,
              exerciseCalculator.landmarks,
            );
            const filteredWorldLandmarkArr = filterLandmarksByLandmarks(
              worldLandmarkArr,
              exerciseCalculator.landmarks,
            );

            exerciseLogic.acceptCoordsAndUpdateStateAngle(
              filteredWorldLandmarkArr,
            );

            const phase =
              exerciseLogic.state === ExerciseLogic.stateEnum.RESTING
                ? "resting"
                : exerciseLogic.state === ExerciseLogic.stateEnum.CONCENTRIC
                  ? "concentric"
                  : "eccentric";
            const feedback = formCorrector.recordTechniqueFeedback(
              formCorrector.getTechniqueFeedback(
                landmarkArr,
                worldLandmarkArr,
                phase,
              ),
              exerciseLogic.reps + 1,
            );
            setTechniqueFeedback((previous) =>
              previous.length === feedback.length &&
              previous.every((message, index) => message === feedback[index])
                ? previous
                : feedback,
            );

            setDisplayReps((prevRep) => {
              return exerciseLogic.reps !== prevRep
                ? exerciseLogic.reps
                : prevRep;
            });

            setDisplayAngle((prevAngle) => {
              return exerciseCalculator.filteredSmoothedAngle !== prevAngle
                ? exerciseCalculator.filteredSmoothedAngle
                : prevAngle;
            });

            drawingUtils.drawLandmarks(filteredLandmarkArr, {
              radius: (data) =>
                DrawingUtils.lerp(data.from!.z, -0.15, 0.1, 5, 1),
              color: "red",
            });
            drawingUtils.drawConnectors(
              filteredLandmarkArr,
              PoseLandmarker.POSE_CONNECTIONS,
            );
          },
        );
      }
    }
    if (camEnabled) {
      startWorkout();
    }
    return () => finishWorkout();
  }, [camEnabled, exercise]);

  // enable/disable cam:
  function toggleCam() {
    if (camEnabled) {
      if (exercise) {
        setWorkoutAnalysis({
          exercise,
          reps: ExerciseLogicRef.current?.reps ?? displayReps,
          issues: FormCorrectorRef.current?.getAnalysisSummary() ?? [],
        });
      }
      setCamEnabled(false);
      return;
    }

    // poseLandmarker not ready yet/do not do anything:
    if (!landmarkerRef.current) return;
    if (!exercise) {
      toast.error("Please choose an exercise!", {
        className: "error_toast",
      });
      return;
    }
    setWorkoutAnalysis(null);
    setCamEnabled(true);
  }

  return (
    <main className="main_container">
      <div className="workout_intro">
        <p className="workout_eyebrow">LIVE POSE TRACKING</p>
        <h1 className="workout_title">Ready for your next rep?</h1>
        <p className="workout_subtitle">
          Choose an exercise, set up in view of your camera, and let your form
          cues guide the session.
        </p>
      </div>
      {!isLoaded && (
        <p className="loading_status">Preparing pose tracking...</p>
      )}
      {noCam ? (
        <p className="camera_notice">No camera access found.</p>
      ) : (
        <>
          {!camEnabled && (
            <DropDownMenu
              exercise={exercise}
              setExercise={setExercise}
            ></DropDownMenu>
          )}
          <div className="workout_container">
            <button onClick={toggleCam} className="startButton">
              {camEnabled ? "Finish workout" : "Start workout"}
            </button>
            {camEnabled && (
              <>
                <div className="rep_counter_container">
                  <div className="rep_counter">Reps: {displayReps}</div>
                </div>
                <div className="action_container">
                  <div className="webcam_canvas_container">
                    <ClientWebcam camRef={webcamRef} setNoCam={setNoCam} />
                    <canvas ref={canvasRef}></canvas>
                    {techniqueFeedback.length > 0 && (
                      <div
                        className="form_feedback"
                        role="status"
                        aria-live="polite"
                      >
                        {techniqueFeedback.join(" ")}
                      </div>
                    )}
                    <RepMachine
                      angle={displayAngle}
                      sweetSpot={sweetSpot}
                    ></RepMachine>
                    {isFormModalOpen && (
                      <FormModal
                        modalSize={modalSize}
                        errors={modalErrors}
                      ></FormModal>
                    )}
                  </div>
                  <div className="state_display_container"></div>
                </div>
              </>
            )}
          </div>
          {!camEnabled && workoutAnalysis && (
            <section className="workout_analysis" aria-live="polite">
              <h2>Form analysis: {workoutAnalysis.exercise}</h2>
              <p>Completed reps: {workoutAnalysis.reps}</p>
              <h3>Issues observed</h3>
              {workoutAnalysis.issues.length > 0 ? (
                <ul>
                  {workoutAnalysis.issues.map((issue) => (
                    <li key={issue.message}>
                      {issue.message} <span>({issue.reps} reps)</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No sustained technique issues were detected.</p>
              )}
              <p className="analysis_note">
                This is an estimate based on visible pose landmarks, not a
                complete assessment of exercise form.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
};

export default PoseCamController;
