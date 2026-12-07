import { useEffect, useRef, useState } from "react";
import {
  ScanFace,
  X,
  ArrowRight,
  ArrowLeft,
  Eye,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  UserPlus,
  Camera,
} from "lucide-react";
import { MAIN_SOFTWARE_LOGO_URL } from "./PremiumLockModal";
import {
  FaceProfileRecord,
  analyzeVideoFrame,
  captureFaceBiometrics,
  captureMiniMotionSample,
  compareFaceDescriptors,
  computeFrameMotionDelta,
  getRequiredFaceMatchThreshold,
} from "../data/faceAuth";

interface FaceIdModalProps {
  isOpen: boolean;
  initialMode: "enroll" | "verify";
  defaultEmailOrId: string;
  enrolledFaces: FaceProfileRecord[];
  onClose: () => void;
  onEnrollComplete: (profile: FaceProfileRecord) => void;
  onAutoUnlockSuccess: (profile: FaceProfileRecord) => void;
}

type EnrollStepIndex = 0 | 1 | 2 | 3 | 4; // 0: right, 1: left, 2: front, 3: blink, 4: done

const ENROLL_STEPS = [
  {
    id: "look_right",
    shortLabel: "1. Right",
    title: "Step 1: Look Right",
    subtitle: "Turn your head slightly to the RIGHT side",
  },
  {
    id: "look_left",
    shortLabel: "2. Left",
    title: "Step 2: Look Left",
    subtitle: "Now turn your head slightly to the LEFT side",
  },
  {
    id: "look_straight",
    shortLabel: "3. Front",
    title: "Step 3: Face Straight Ahead",
    subtitle: "Keep your face centered looking directly at the camera",
  },
  {
    id: "blink_eyes",
    shortLabel: "4. Blink",
    title: "Step 4: Blink Eyes",
    subtitle: "Blink your eyes naturally to verify live presence",
  },
] as const;

export default function FaceIdModal({
  isOpen,
  initialMode,
  defaultEmailOrId,
  enrolledFaces,
  onClose,
  onEnrollComplete,
  onAutoUnlockSuccess,
}: FaceIdModalProps) {
  const activeEnrolledFaces = enrolledFaces.filter((f) => f.status === "active");
  const [mode, setMode] = useState<"enroll" | "verify">(
    initialMode === "verify" && activeEnrolledFaces.length > 0 ? "verify" : "enroll"
  );
  const [operatorInput, setOperatorInput] = useState<string>(defaultEmailOrId);
  const [enrollStep, setEnrollStep] = useState<EnrollStepIndex>(0);
  const [stepProgress, setStepProgress] = useState<number>(0);
  const [verifyStatus, setVerifyStatus] = useState<
    "starting" | "scanning" | "matched" | "mismatch" | "error"
  >("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Initializing Face ID biometric camera..."
  );
  const [matchConfidence, setMatchConfidence] = useState<number>(0);
  const [matchedOperatorName, setMatchedOperatorName] = useState<string>("");
  const [showManualAssist, setShowManualAssist] = useState<boolean>(false);
  const [enrollConflictError, setEnrollConflictError] = useState<string | null>(null);
  const [cameraRestartTick, setCameraRestartTick] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturedBioRef = useRef<{ descriptor: string; thumbnailDataUrl: string } | null>(null);
  const enrolledFacesRef = useRef<FaceProfileRecord[]>(enrolledFaces);
  enrolledFacesRef.current = enrolledFaces;

  // Check if typed email/account already has an active Face ID to prevent unauthorized overwrite
  const normalizedTypedAccount = operatorInput.trim().toLowerCase();
  const hasExistingAccountConflict =
    mode === "enroll" &&
    normalizedTypedAccount.length > 0 &&
    activeEnrolledFaces.some(
      (f) =>
        f.email.toLowerCase() === normalizedTypedAccount ||
        f.displayName.toLowerCase() === normalizedTypedAccount
    );

  // Sync mode/default ID whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const hasActive = enrolledFacesRef.current.some((f) => f.status === "active");
    setMode(initialMode === "verify" && hasActive ? "verify" : "enroll");
    setOperatorInput(defaultEmailOrId || "");
    setEnrollStep(0);
    setStepProgress(0);
    setVerifyStatus("starting");
    setCameraError(null);
    setEnrollConflictError(null);
    setMatchConfidence(0);
    setMatchedOperatorName("");
    setShowManualAssist(false);
    capturedBioRef.current = null;
    setStatusMessage(
      initialMode === "verify" && hasActive
        ? "Looking for registered owner Face ID to unlock..."
        : "Position your face inside the scanner ring to start"
    );
  }, [isOpen, initialMode, defaultEmailOrId]);

  // Helper to stop active webcam stream immediately
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  // Start webcam & run real-time CV loop for Enrollment (4 steps) or Auto-Unlock Verification
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    let isCancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    // Mutable frame tracking state inside loop
    let currentStep: EnrollStepIndex = 0;
    let progress = 0;
    let baselineCx: number | null = null;
    let calibrationCount = 0;
    let rightPeakCx = 0;
    let prevCx = 0;
    let prevEyeEnergy = 0;
    let eyeHistory: number[] = [];
    let blinkDipSeen = false;
    let stepStartedAt = Date.now();
    let capturedBiometrics: { descriptor: string; thumbnailDataUrl: string } | null = null;

    let verifyFrames = 0;
    let consecutiveMatches = 0;
    let matchedCandidateId: string | null = null;
    let accumulatedScore = 0;
    let bestObservedScore = 0;
    let prevMotionSample: number[] = [];
    let liveMotionHits = 0;
    let finishedAction = false;

    const completeEnrollment = () => {
      if (finishedAction || isCancelled) return;

      const typedNorm = operatorInput.trim().toLowerCase();
      if (
        typedNorm &&
        activeEnrolledFaces.some(
          (f) =>
            f.email.toLowerCase() === typedNorm ||
            f.displayName.toLowerCase() === typedNorm
        )
      ) {
        setEnrollConflictError(
          "This account already has an active Face ID. Verify with the registered owner's face instead."
        );
        return;
      }

      if (
        (!capturedBiometrics?.descriptor || capturedBiometrics.descriptor.length < 512) &&
        videoRef.current &&
        analysisCanvasRef.current &&
        thumbCanvasRef.current
      ) {
        const frameNow = analyzeVideoFrame(videoRef.current, analysisCanvasRef.current);
        if (frameNow.faceCentered) {
          capturedBiometrics = captureFaceBiometrics(
            videoRef.current,
            analysisCanvasRef.current,
            thumbCanvasRef.current,
            { cx: frameNow.cx, cy: frameNow.cy }
          );
        }
      }

      if (!capturedBiometrics?.descriptor || capturedBiometrics.descriptor.length < 512) {
        // Require a genuine centered biometric capture before finalizing enrollment
        currentStep = 2;
        progress = 0;
        stepStartedAt = Date.now();
        setEnrollStep(2);
        setStepProgress(0);
        setStatusMessage(
          "Face biometrics unclear. Look straight inside the ring in good lighting."
        );
        return;
      }

      finishedAction = true;
      capturedBioRef.current = capturedBiometrics;

      const rawId = operatorInput.trim();
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawId);
      const resolvedEmail = isEmail
        ? rawId
        : rawId
        ? `${rawId.replace(/\s+/g, ".").toLowerCase()}@kycdeepcam.local`
        : `face.${Date.now().toString(36)}@kycdeepcam.local`;
      const resolvedName = isEmail
        ? rawId.split("@")[0]
        : rawId || "Face ID Operator";

      const nowIso = new Date().toISOString().slice(0, 64);
      const newProfile: FaceProfileRecord = {
        id: `face-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: resolvedEmail.replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 128),
        displayName: resolvedName.slice(0, 100),
        email: resolvedEmail.slice(0, 120),
        descriptor: capturedBiometrics.descriptor,
        thumbnailDataUrl: capturedBiometrics.thumbnailDataUrl || "",
        livenessVerified: true,
        livenessStepsCompleted: 4,
        status: "active",
        enrolledAt: nowIso,
        lastUnlockedAt: nowIso,
      };

      setEnrollStep(4);
      setStepProgress(100);
      setStatusMessage("4-Step Face ID Verified & Saved! Unlocking software...");

      setTimeout(() => {
        if (isCancelled) return;
        stopCamera();
        onEnrollComplete(newProfile);
      }, 850);
    };

    const advanceEnrollStep = (nextStep: EnrollStepIndex, msg: string) => {
      currentStep = nextStep;
      progress = 0;
      stepStartedAt = Date.now();
      blinkDipSeen = false;
      eyeHistory = [];
      setShowManualAssist(false);
      setEnrollStep(nextStep);
      setStepProgress(0);
      setStatusMessage(msg);
    };

    const startCameraAndAnalyze = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("Camera API is not supported in this browser.");
        setVerifyStatus("error");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });

        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        if (mode === "verify") {
          setVerifyStatus("scanning");
          setStatusMessage("Scanning face for automatic unlock...");
        } else {
          setStatusMessage("Step 1: Look slightly to the RIGHT");
        }

        intervalId = setInterval(() => {
          if (isCancelled || finishedAction || !videoRef.current || !analysisCanvasRef.current) {
            return;
          }

          const frame = analyzeVideoFrame(videoRef.current, analysisCanvasRef.current);

          if (!frame.hasLiveSignal) {
            if (mode === "verify") {
              setStatusMessage("Hold your face in front of the camera...");
            }
            return;
          }

          // Calibration of center horizontal centroid
          if (calibrationCount < 4) {
            baselineCx =
              baselineCx === null
                ? frame.cx
                : (baselineCx * calibrationCount + frame.cx) / (calibrationCount + 1);
            calibrationCount += 1;
            prevCx = frame.cx;
            prevEyeEnergy = frame.eyeEnergy;
            return;
          }

          const centerCx = baselineCx ?? 0;
          const elapsedOnStep = Date.now() - stepStartedAt;

          if (mode === "enroll") {
            if (elapsedOnStep > 4500) {
              setShowManualAssist(true);
            }

            // STEP 1: Look Right
            if (currentStep === 0) {
              const deltaRight = frame.cx - centerCx;
              const movedRight = deltaRight > 0.02 || (frame.cx - prevCx > 0.01 && frame.cx > centerCx);
              if (movedRight || (elapsedOnStep > 2200 && Math.abs(frame.cx - prevCx) > 0.008)) {
                rightPeakCx = Math.max(rightPeakCx, frame.cx);
                progress = Math.min(100, progress + 26);
              } else {
                progress = Math.max(0, progress - 4);
              }
              setStepProgress(progress);
              if (progress >= 100) {
                advanceEnrollStep(
                  1,
                  "Great! Step 2: Now look slightly to the LEFT"
                );
              }
            }
            // STEP 2: Look Left
            else if (currentStep === 1) {
              const deltaLeft = centerCx - frame.cx;
              const shiftedLeftFromPeak = rightPeakCx - frame.cx > 0.032;
              const movedLeft = deltaLeft > 0.02 || shiftedLeftFromPeak || (prevCx - frame.cx > 0.01 && frame.cx < centerCx);
              if (movedLeft || (elapsedOnStep > 2200 && Math.abs(frame.cx - prevCx) > 0.008)) {
                progress = Math.min(100, progress + 26);
              } else {
                progress = Math.max(0, progress - 4);
              }
              setStepProgress(progress);
              if (progress >= 100) {
                advanceEnrollStep(
                  2,
                  "Awesome! Step 3: Face straight ahead at the camera"
                );
              }
            }
            // STEP 3: Face Straight Ahead — capture crisp aligned dual biometric descriptor
            else if (currentStep === 2) {
              const isStraight = Math.abs(frame.cx - centerCx) < 0.085 && frame.faceCentered;
              if (isStraight || (frame.faceCentered && elapsedOnStep > 1400)) {
                progress = Math.min(100, progress + 22);
                if (progress >= 45 && thumbCanvasRef.current) {
                  const candidateBio = captureFaceBiometrics(
                    videoRef.current,
                    analysisCanvasRef.current,
                    thumbCanvasRef.current,
                    { cx: frame.cx, cy: frame.cy }
                  );
                  if (candidateBio.descriptor.length >= 512) {
                    capturedBiometrics = candidateBio;
                    capturedBioRef.current = candidateBio;
                  }
                }
              } else {
                progress = Math.max(0, progress - 5);
              }
              setStepProgress(progress);
              if (progress >= 100) {
                if (!capturedBiometrics?.descriptor) {
                  setStatusMessage("Keep your face centered inside the oval...");
                  progress = 75;
                } else {
                  advanceEnrollStep(
                    3,
                    "Almost done! Step 4: Blink your eyes naturally"
                  );
                }
              }
            }
            // STEP 4: Blink Eyes
            else if (currentStep === 3) {
              eyeHistory.push(frame.eyeEnergy);
              if (eyeHistory.length > 10) eyeHistory.shift();
              const avgEye =
                eyeHistory.reduce((acc, v) => acc + v, 0) / Math.max(1, eyeHistory.length);
              const eyeRatioDelta = Math.abs(frame.eyeEnergy - avgEye) / Math.max(1, avgEye);
              const instantEyeDelta = Math.abs(frame.eyeEnergy - prevEyeEnergy);

              if (eyeRatioDelta > 0.028 || instantEyeDelta > 1.8) {
                blinkDipSeen = true;
                progress = Math.min(100, progress + 40);
              } else if (blinkDipSeen) {
                progress = Math.min(100, progress + 34);
              }

              setStepProgress(progress);
              if (progress >= 100) {
                completeEnrollment();
              }
            }
          } else {
            // STRICT REAL-TIME VERIFICATION MODE (Owner face + live motion + 3-frame consensus)
            if (motionCanvasRef.current) {
              const motionSample = captureMiniMotionSample(
                videoRef.current,
                motionCanvasRef.current
              );
              if (
                prevMotionSample.length > 0 &&
                motionSample.length === prevMotionSample.length
              ) {
                const delta = computeFrameMotionDelta(prevMotionSample, motionSample);
                if (delta >= 0.25 && delta <= 32) {
                  liveMotionHits += 1;
                }
              }
              prevMotionSample = motionSample;
            }
            const liveMotionVerified = liveMotionHits >= 2;

            if (!frame.faceCentered) {
              consecutiveMatches = 0;
              matchedCandidateId = null;
              accumulatedScore = 0;
              setStatusMessage("Center your face directly inside the oval reticle...");
              prevCx = frame.cx;
              prevEyeEnergy = frame.eyeEnergy;
              return;
            }

            verifyFrames += 1;

            if (thumbCanvasRef.current) {
              const liveBio = captureFaceBiometrics(
                videoRef.current,
                analysisCanvasRef.current,
                thumbCanvasRef.current,
                { cx: frame.cx, cy: frame.cy }
              );

              if (!liveBio.descriptor || liveBio.descriptor.length < 512) {
                consecutiveMatches = 0;
                setStatusMessage("Improving facial lighting & alignment...");
                prevCx = frame.cx;
                prevEyeEnergy = frame.eyeEnergy;
                return;
              }

              const activeCandidates = enrolledFacesRef.current.filter(
                (f) => f.status === "active" && f.descriptor && f.descriptor.length >= 512
              );
              const normalizedInput = operatorInput.trim().toLowerCase();

              // Lock matching strictly to the typed account if that account has an active Face ID
              const accountMatchedCandidates = normalizedInput
                ? activeCandidates.filter(
                    (c) =>
                      c.email.toLowerCase() === normalizedInput ||
                      c.displayName.toLowerCase() === normalizedInput
                  )
                : [];
              const candidatesToVerify =
                accountMatchedCandidates.length > 0
                  ? accountMatchedCandidates
                  : activeCandidates;

              let bestProfile: FaceProfileRecord | null = null;
              let bestScore = 0;
              let secondBestScore = 0;

              for (const candidate of candidatesToVerify) {
                const score = compareFaceDescriptors(liveBio.descriptor, candidate.descriptor);
                if (score > bestScore) {
                  secondBestScore = bestScore;
                  bestScore = score;
                  bestProfile = candidate;
                } else if (score > secondBestScore) {
                  secondBestScore = score;
                }
              }

              bestObservedScore = Math.max(bestObservedScore, bestScore);
              const pct = Math.round(bestScore * 100);
              setMatchConfidence(pct);

              const requiredThreshold = bestProfile
                ? getRequiredFaceMatchThreshold(liveBio.descriptor, bestProfile.descriptor)
                : 0.78;
              const isAmbiguous =
                candidatesToVerify.length > 1 && bestScore - secondBestScore < 0.035;

              if (
                bestProfile &&
                bestScore >= requiredThreshold &&
                liveMotionVerified &&
                !isAmbiguous
              ) {
                if (matchedCandidateId === bestProfile.id) {
                  consecutiveMatches += 1;
                  accumulatedScore += bestScore;
                } else {
                  matchedCandidateId = bestProfile.id;
                  consecutiveMatches = 1;
                  accumulatedScore = bestScore;
                }

                setStatusMessage(
                  `Owner face detected (${pct}%) • Confirming live match ${consecutiveMatches}/3...`
                );

                if (consecutiveMatches >= 3) {
                  const avgPct = Math.round(
                    (accumulatedScore / consecutiveMatches) * 100
                  );
                  finishedAction = true;
                  setMatchConfidence(avgPct);
                  setVerifyStatus("matched");
                  setMatchedOperatorName(bestProfile.displayName);
                  setStatusMessage(
                    `Owner Face Verified (${avgPct}%)! Unlocking ${bestProfile.displayName}...`
                  );
                  const unlockedProfile = bestProfile;
                  setTimeout(() => {
                    if (isCancelled) return;
                    stopCamera();
                    onAutoUnlockSuccess(unlockedProfile);
                  }, 650);
                  return;
                }
              } else {
                consecutiveMatches = 0;
                matchedCandidateId = null;
                accumulatedScore = 0;

                if (!liveMotionVerified && bestScore >= requiredThreshold) {
                  setStatusMessage("Blink or move slightly to confirm live person...");
                } else {
                  setStatusMessage(
                    `Scanning live face (${pct}% match • needs ${Math.round(
                      requiredThreshold * 100
                    )}%+ owner match)...`
                  );
                }

                if (verifyFrames >= 30) {
                  finishedAction = true;
                  setMatchConfidence(Math.round(bestObservedScore * 100));
                  setVerifyStatus("mismatch");
                  setStatusMessage(
                    !liveMotionVerified
                      ? "Access Denied: Static or non-live feed detected. Real-time live camera face scan required."
                      : "Access Denied: Face does not match the registered Face ID owner."
                  );
                  return;
                }
              }
            }
          }

          prevCx = frame.cx;
          prevEyeEnergy = frame.eyeEnergy;
        }, 125);
      } catch (err) {
        if (isCancelled) return;
        const message =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission was denied. Please allow camera access in your browser to use Face ID."
            : "Unable to access camera. Please ensure a webcam is connected and allowed.";
        setCameraError(message);
        setVerifyStatus("error");
      }
    };

    startCameraAndAnalyze();

    return () => {
      isCancelled = true;
      if (intervalId) clearInterval(intervalId);
      stopCamera();
    };
  }, [isOpen, mode, cameraRestartTick]);

  // Listen for manual confirm step fallback button if lighting makes CV subtle
  const handleManualStepAdvance = () => {
    if (enrollStep === 0) {
      setEnrollStep(1);
      setStepProgress(0);
      setShowManualAssist(false);
      setStatusMessage("Step 2: Look slightly to the LEFT");
    } else if (enrollStep === 1) {
      setEnrollStep(2);
      setStepProgress(0);
      setShowManualAssist(false);
      setStatusMessage("Step 3: Face straight ahead at the camera");
    } else if (enrollStep === 2) {
      if (videoRef.current && analysisCanvasRef.current && thumbCanvasRef.current) {
        const frameNow = analyzeVideoFrame(videoRef.current, analysisCanvasRef.current);
        if (!frameNow.faceCentered) {
          setStatusMessage("Center your face inside the oval before continuing.");
          return;
        }
        const bio = captureFaceBiometrics(
          videoRef.current,
          analysisCanvasRef.current,
          thumbCanvasRef.current,
          { cx: frameNow.cx, cy: frameNow.cy }
        );
        if (!bio.descriptor || bio.descriptor.length < 512) {
          setStatusMessage("Face biometrics unclear. Improve lighting and keep face centered.");
          return;
        }
        capturedBioRef.current = bio;
      }
      setEnrollStep(3);
      setStepProgress(0);
      setShowManualAssist(false);
      setStatusMessage("Step 4: Blink your eyes naturally");
    } else if (enrollStep === 3) {
      if (hasExistingAccountConflict) {
        setEnrollConflictError(
          "This account already has an active Face ID. Verify with the registered owner's face instead."
        );
        return;
      }
      let bio = capturedBioRef.current;
      if (
        (!bio?.descriptor || bio.descriptor.length < 512) &&
        videoRef.current &&
        analysisCanvasRef.current &&
        thumbCanvasRef.current
      ) {
        const frameNow = analyzeVideoFrame(videoRef.current, analysisCanvasRef.current);
        if (frameNow.faceCentered) {
          bio = captureFaceBiometrics(
            videoRef.current,
            analysisCanvasRef.current,
            thumbCanvasRef.current,
            { cx: frameNow.cx, cy: frameNow.cy }
          );
        }
      }
      if (!bio?.descriptor || bio.descriptor.length < 512) {
        setEnrollStep(2);
        setStepProgress(0);
        setStatusMessage("Unable to capture clear face biometrics. Look straight at camera.");
        return;
      }

      const rawId = operatorInput.trim();
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawId);
      const resolvedEmail = isEmail
        ? rawId
        : rawId
        ? `${rawId.replace(/\s+/g, ".").toLowerCase()}@kycdeepcam.local`
        : `face.${Date.now().toString(36)}@kycdeepcam.local`;
      const resolvedName = isEmail ? rawId.split("@")[0] : rawId || "Face ID Operator";
      const nowIso = new Date().toISOString().slice(0, 64);
      const profile: FaceProfileRecord = {
        id: `face-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: resolvedEmail.replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 128),
        displayName: resolvedName.slice(0, 100),
        email: resolvedEmail.slice(0, 120),
        descriptor: bio.descriptor,
        thumbnailDataUrl: bio.thumbnailDataUrl || "",
        livenessVerified: true,
        livenessStepsCompleted: 4,
        status: "active",
        enrolledAt: nowIso,
        lastUnlockedAt: nowIso,
      };
      setEnrollStep(4);
      setStepProgress(100);
      setTimeout(() => {
        stopCamera();
        onEnrollComplete(profile);
      }, 500);
    }
  };

  if (!isOpen) return null;

  const activeStepMeta = ENROLL_STEPS[Math.min(enrollStep, 3)];

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] rounded-2xl bg-[#0c1926]/95 border border-[#38bdf8]/30 shadow-[0_28px_80px_rgba(0,0,0,0.8)] overflow-hidden text-white">
        {/* Header with Official Main Software Logo */}
        <div className="px-5 py-3.5 border-b border-slate-700/60 bg-[#08131d]/90 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center shrink-0">
              <img
                src={MAIN_SOFTWARE_LOGO_URL}
                alt="KYC DEEP CAM Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <div>
              <h3 className="text-[13.5px] font-bold tracking-wide flex items-center gap-1.5">
                <ScanFace className="w-4 h-4 text-[#38bdf8]" />
                <span>
                  {mode === "enroll" ? "Face ID 4-Step Setup" : "Face ID Auto-Unlock"}
                </span>
              </h3>
              <p className="text-[10px] text-slate-400">
                {mode === "enroll"
                  ? "First-time liveness verification • Saved to Admin Security"
                  : "Automatic facial detection & software unlock"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
            aria-label="Close Face ID"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Operator binding field in Enroll mode */}
          {mode === "enroll" && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-300">
                Operator Email / Account Name
              </label>
              <input
                type="text"
                value={operatorInput}
                onChange={(e) => {
                  setOperatorInput(e.target.value);
                  if (enrollConflictError) setEnrollConflictError(null);
                }}
                placeholder="e.g. operator@kycdeepcam.local"
                className="w-full h-9 px-3 rounded-lg bg-[#162433] border border-slate-600/60 focus:border-[#38bdf8] focus:outline-none text-xs text-white placeholder-slate-400"
              />
              {(enrollConflictError || hasExistingAccountConflict) && (
                <div className="px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-500/50 text-red-200 text-[11px] font-medium">
                  {enrollConflictError ||
                    "An active Face ID is already enrolled for this account. Switch to Auto-Unlock Scan to verify with the owner's face."}
                </div>
              )}
            </div>
          )}

          {/* Circular Biometric Camera Feed Scanner */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative w-52 h-52 rounded-full p-1.5 bg-gradient-to-tr from-sky-500/40 via-cyan-400/20 to-blue-600/40 shadow-[0_0_40px_rgba(56,189,248,0.2)]">
              <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border-2 border-[#38bdf8]/50">
                {!cameraError ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-900/95">
                    <Camera className="w-8 h-8 text-red-400 mb-2" />
                    <span className="text-[11px] text-red-200 leading-snug">
                      Camera unavailable
                    </span>
                  </div>
                )}

                {/* Biometric Target Reticle Overlay */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className={`w-36 h-40 rounded-full border-2 border-dashed transition-colors duration-300 ${
                      verifyStatus === "matched" || enrollStep === 4
                        ? "border-emerald-400 shadow-[0_0_25px_rgba(52,211,153,0.45)]"
                        : verifyStatus === "mismatch"
                        ? "border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.45)]"
                        : "border-sky-400/70"
                    }`}
                  />
                </div>

                {/* Directional visual cue on the scanner ring */}
                {mode === "enroll" && enrollStep === 0 && !cameraError && (
                  <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 bg-sky-500/90 text-white p-1.5 rounded-full animate-pulse shadow-lg">
                    <ArrowRight className="w-5 h-5" />
                  </div>
                )}
                {mode === "enroll" && enrollStep === 1 && !cameraError && (
                  <div className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 bg-sky-500/90 text-white p-1.5 rounded-full animate-pulse shadow-lg">
                    <ArrowLeft className="w-5 h-5" />
                  </div>
                )}
                {mode === "enroll" && enrollStep === 2 && !cameraError && (
                  <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 bg-sky-500/90 text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold animate-pulse">
                    CENTER
                  </div>
                )}
                {mode === "enroll" && enrollStep === 3 && !cameraError && (
                  <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 bg-amber-500/90 text-slate-950 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 animate-pulse">
                    <Eye className="w-3.5 h-3.5" />
                    BLINK
                  </div>
                )}

                {/* Success Overlay */}
                {(verifyStatus === "matched" || enrollStep === 4) && (
                  <div className="absolute inset-0 bg-emerald-950/60 backdrop-blur-[1px] flex flex-col items-center justify-center">
                    <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-1" />
                    <span className="text-xs font-bold text-emerald-200">
                      {matchedOperatorName ? `Welcome, ${matchedOperatorName}` : "Verified!"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Hidden processing canvases */}
            <canvas ref={analysisCanvasRef} className="hidden" />
            <canvas ref={thumbCanvasRef} className="hidden" />
            <canvas ref={motionCanvasRef} className="hidden" />
          </div>

          {/* Instruction / Progress Card */}
          {cameraError ? (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
              <button
                type="button"
                onClick={() => setCameraRestartTick((t) => t + 1)}
                className="w-full py-2 rounded-lg bg-red-600/80 hover:bg-red-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera Access</span>
              </button>
            </div>
          ) : mode === "enroll" ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#132537] border border-sky-400/25 text-center space-y-1.5">
                <div className="text-[13px] font-bold text-sky-300">
                  {enrollStep === 4 ? "Verification Completed!" : activeStepMeta.title}
                </div>
                <p className="text-[11px] text-slate-300">
                  {enrollStep === 4 ? statusMessage : activeStepMeta.subtitle}
                </p>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2">
                  <div
                    className={`h-full transition-all duration-150 rounded-full ${
                      enrollStep === 4 ? "bg-emerald-400" : "bg-[#38bdf8]"
                    }`}
                    style={{ width: `${stepProgress}%` }}
                  />
                </div>
              </div>

              {/* 4-Step Indicator Grid */}
              <div className="grid grid-cols-4 gap-1.5">
                {ENROLL_STEPS.map((step, idx) => {
                  const isDone = enrollStep > idx;
                  const isCurrent = enrollStep === idx;
                  return (
                    <div
                      key={step.id}
                      className={`px-2 py-1.5 rounded-lg border text-center text-[10px] font-bold transition-colors ${
                        isDone
                          ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-300"
                          : isCurrent
                          ? "bg-sky-950/70 border-sky-400 text-sky-200"
                          : "bg-slate-900/60 border-slate-700/60 text-slate-500"
                      }`}
                    >
                      {isDone ? "✓ " : ""}
                      {step.shortLabel}
                    </div>
                  );
                })}
              </div>

              {showManualAssist && enrollStep < 4 && (
                <button
                  type="button"
                  onClick={handleManualStepAdvance}
                  className="w-full py-2 rounded-lg bg-sky-600/80 hover:bg-sky-600 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  Low Lighting? Confirm Current Pose &amp; Continue
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-3 rounded-xl border text-center space-y-1 ${
                  verifyStatus === "matched"
                    ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                    : verifyStatus === "mismatch"
                    ? "bg-red-950/60 border-red-500/50 text-red-200"
                    : "bg-[#132537] border-sky-400/25 text-slate-200"
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                  {verifyStatus === "mismatch" ? (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  )}
                  <span>{statusMessage}</span>
                </div>
                {matchConfidence > 0 && (
                  <p
                    className={`text-[10.5px] ${
                      verifyStatus === "mismatch" ? "text-red-300/90" : "text-sky-300/90"
                    }`}
                  >
                    Strict Biometric Match: {matchConfidence}% • {activeEnrolledFaces.length} enrolled owner(s)
                  </p>
                )}
              </div>

              {verifyStatus === "mismatch" && (
                <button
                  type="button"
                  onClick={() => {
                    setVerifyStatus("starting");
                    setMatchConfidence(0);
                    setStatusMessage("Scanning face for registered owner match...");
                    setCameraRestartTick((t) => t + 1);
                  }}
                  className="w-full py-2 rounded-lg bg-[#1465c0] hover:bg-[#1976d2] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Face Scan</span>
                </button>
              )}
            </div>
          )}

          {/* Switch between Auto-Unlock & New 4-Step Enrollment */}
          <div className="pt-1 border-t border-slate-700/50 flex items-center justify-between text-[11px] text-slate-400">
            {mode === "verify" ? (
              <button
                type="button"
                onClick={() => {
                  setMode("enroll");
                  setEnrollStep(0);
                  setStepProgress(0);
                  setShowManualAssist(false);
                  setCameraRestartTick((t) => t + 1);
                }}
                className="text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Set Up New Face ID (4-Step)</span>
              </button>
            ) : activeEnrolledFaces.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setMode("verify");
                  setVerifyStatus("starting");
                  setCameraRestartTick((t) => t + 1);
                }}
                className="text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <ScanFace className="w-3.5 h-3.5" />
                <span>Switch to Auto-Unlock Scan</span>
              </button>
            ) : (
              <span className="text-slate-400">Saved securely in Admin Panel</span>
            )}

            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
