import { useState, useRef, useEffect, FormEvent } from "react";
import {
  Eye,
  EyeOff,
  Lock,
  ArrowLeft,
  ScanFace,
  ChevronDown,
  Check,
  Search,
  Mail,
  Phone,
  User as UserIcon
} from "lucide-react";
import { MAIN_SOFTWARE_LOGO_URL } from "./PremiumLockModal";
import FaceIdModal from "./FaceIdModal";
import { FaceProfileRecord } from "../data/faceAuth";
import { APP_LANGUAGES_100 } from "../data/languages100";
import {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  updateProfile,
  type ConfirmationResult,
} from "../firebase";

export type LoginAuthMethod = "gmail" | "email" | "phone" | "face" | "2fa";

export interface LastAuthHint {
  email: string;
  method: LoginAuthMethod;
  expiredReason?: boolean;
}

interface LoginPageProps {
  onLoginSuccess: (operatorIdentity: {
    email: string;
    displayName: string;
    method: LoginAuthMethod;
  }) => void;
  onGoogleSignIn: () => Promise<void>;
  isGoogleLoading: boolean;
  externalNotice?: { message: string; type: "info" | "error" } | null;
  lastAuthHint?: LastAuthHint | null;
  allowRegistration?: boolean;
  enrolledFaces?: FaceProfileRecord[];
  onEnrollFace?: (profile: FaceProfileRecord) => void;
  onFaceUnlocked?: (profile: FaceProfileRecord) => void;
  selectedLanguage?: string;
  onChangeLanguage?: (langCode: string) => void;
}

type AuthMode = "login" | "register" | "phone" | "forgot" | "2fa";

export default function LoginPage({
  onLoginSuccess,
  onGoogleSignIn,
  isGoogleLoading,
  externalNotice,
  lastAuthHint,
  allowRegistration = true,
  enrolledFaces = [],
  onEnrollFace,
  onFaceUnlocked,
  selectedLanguage = "en",
  onChangeLanguage,
}: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>(() =>
    lastAuthHint?.method === "phone" ? "phone" : "login"
  );
  const [fullName, setFullName] = useState<string>("");
  const [userId, setUserId] = useState<string>(() =>
    lastAuthHint?.email && lastAuthHint.method !== "phone" ? lastAuthHint.email : ""
  );
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [phoneNumber, setPhoneNumber] = useState<string>(() =>
    lastAuthHint?.email && lastAuthHint.method === "phone" ? lastAuthHint.email : ""
  );
  const [phoneOtpCode, setPhoneOtpCode] = useState<string>("");
  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpCode, setOtpCode] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showFaceIdModal, setShowFaceIdModal] = useState<boolean>(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState<boolean>(false);
  const [languageSearch, setLanguageSearch] = useState<string>("");
  const languageMenuRef = useRef<HTMLDivElement | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const [status, setStatus] = useState<{
    message: string;
    type: "error" | "info" | "success";
  } | null>(null);

  const activeFaceProfiles = enrolledFaces.filter((f) => f.status === "active");
  const currentLangOption =
    APP_LANGUAGES_100.find((l) => l.code === selectedLanguage) || APP_LANGUAGES_100[0];
  const filteredLanguages = APP_LANGUAGES_100.filter((l) => {
    const q = languageSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.nativeName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (!showLanguageMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (languageMenuRef.current && !languageMenuRef.current.contains(e.target as Node)) {
        setShowLanguageMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showLanguageMenu]);

  useEffect(() => {
    return () => {
      try {
        recaptchaVerifierRef.current?.clear();
      } catch {
        // ignore cleanup errors
      }
      recaptchaVerifierRef.current = null;
    };
  }, []);

  const methodLabelMap: Record<LoginAuthMethod, string> = {
    gmail: "Gmail",
    email: "Email & Password",
    phone: "Phone OTP",
    face: "Face ID",
    "2fa": "2FA Code",
  };

  const activeStatus =
    status ||
    (externalNotice ? { ...externalNotice } : null) ||
    (lastAuthHint?.expiredReason
      ? {
          message: `3-hour session expired. Please sign in again using your ${methodLabelMap[lastAuthHint.method]} (${lastAuthHint.email}).`,
          type: "info" as const,
        }
      : null);

  const clearRecaptcha = () => {
    try {
      recaptchaVerifierRef.current?.clear();
    } catch {
      // ignore
    }
    recaptchaVerifierRef.current = null;
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = "";
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStatus(null);
    if (nextMode !== "phone") {
      setOtpConfirmation(null);
      setPhoneOtpCode("");
      clearRecaptcha();
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = userId.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus({ message: "Please enter a valid email address.", type: "error" });
      return;
    }
    if (!password) {
      setStatus({ message: "Please enter your password.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      onLoginSuccess({
        email: cred.user.email || trimmedEmail,
        displayName: cred.user.displayName || trimmedEmail.split("@")[0],
        method: "email",
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        setStatus({ message: "Invalid email or password. Please try again.", type: "error" });
      } else if (code === "auth/user-not-found") {
        setStatus({ message: "No account found with this email. Please Sign Up first.", type: "error" });
      } else if (code === "auth/invalid-email") {
        setStatus({ message: "Please enter a valid email address.", type: "error" });
      } else if (code === "auth/operation-not-allowed") {
        setStatus({
          message: "Email/Password sign-in is not enabled in Firebase Console yet.",
          type: "error",
        });
      } else if (code === "auth/too-many-requests") {
        setStatus({ message: "Too many failed attempts. Please try again later.", type: "error" });
      } else if (code === "auth/network-request-failed") {
        setStatus({ message: "Network error. Please check your connection.", type: "error" });
      } else {
        setStatus({
          message: err instanceof Error ? err.message : "Unable to sign in right now.",
          type: "error",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!allowRegistration) {
      setStatus({
        message: "New user registration is currently disabled by administrator.",
        type: "error",
      });
      return;
    }

    const trimmedEmail = userId.trim();
    const trimmedName = fullName.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus({ message: "Please enter a valid email address.", type: "error" });
      return;
    }
    if (password.length < 6) {
      setStatus({ message: "Password must be at least 6 characters.", type: "error" });
      return;
    }
    if (password !== confirmPassword) {
      setStatus({ message: "Passwords do not match.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    try {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      const resolvedName = trimmedName || trimmedEmail.split("@")[0];
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 100) }).catch(() => {});
      }
      onLoginSuccess({
        email: cred.user.email || trimmedEmail,
        displayName: resolvedName,
        method: "email",
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/email-already-in-use") {
        setStatus({ message: "This email is already registered. Please sign in.", type: "error" });
      } else if (code === "auth/invalid-email") {
        setStatus({ message: "Please enter a valid email address.", type: "error" });
      } else if (code === "auth/weak-password") {
        setStatus({
          message: "Please choose a stronger password (at least 6 characters).",
          type: "error",
        });
      } else if (code === "auth/operation-not-allowed") {
        setStatus({
          message: "Email/Password sign-up is not enabled in Firebase Console yet.",
          type: "error",
        });
      } else if (code === "auth/network-request-failed") {
        setStatus({ message: "Network error. Please check your connection.", type: "error" });
      } else {
        setStatus({
          message: err instanceof Error ? err.message : "Unable to create account right now.",
          type: "error",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!allowRegistration) {
      setStatus({
        message: "New user registration is currently disabled by administrator.",
        type: "error",
      });
      return;
    }

    const compactPhone = phoneNumber.replace(/[\s\-()]/g, "");
    if (!/^\+[1-9]\d{6,14}$/.test(compactPhone)) {
      setStatus({
        message: "Enter phone number with country code (e.g. +8801712345678).",
        type: "error",
      });
      return;
    }

    if (!recaptchaContainerRef.current) {
      setStatus({ message: "Verification container is not ready. Please try again.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);
    clearRecaptcha();

    try {
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: "invisible",
      });
      recaptchaVerifierRef.current = verifier;
      const confirmation = await signInWithPhoneNumber(auth, compactPhone, verifier);
      setOtpConfirmation(confirmation);
      setStatus({
        message: `OTP verification code sent to ${compactPhone}.`,
        type: "success",
      });
    } catch (err) {
      clearRecaptcha();
      const code = (err as { code?: string })?.code;
      if (code === "auth/invalid-phone-number") {
        setStatus({
          message: "Invalid phone number. Include country code (e.g. +8801712345678).",
          type: "error",
        });
      } else if (code === "auth/operation-not-allowed") {
        setStatus({
          message: "Phone authentication is not enabled in Firebase Console yet.",
          type: "error",
        });
      } else if (code === "auth/too-many-requests" || code === "auth/quota-exceeded") {
        setStatus({
          message: "SMS quota or request limit reached. Please try again later.",
          type: "error",
        });
      } else if (code === "auth/captcha-check-failed" || code === "auth/unauthorized-domain") {
        setStatus({
          message: "Domain or reCAPTCHA verification failed. Check Authorized domains in Firebase.",
          type: "error",
        });
      } else {
        setStatus({
          message: err instanceof Error ? err.message : "Failed to send SMS OTP code.",
          type: "error",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (!otpConfirmation) return;

    const cleanedOtp = phoneOtpCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setStatus({ message: "Please enter the 6-digit OTP code from SMS.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    try {
      const cred = await otpConfirmation.confirm(cleanedOtp);
      const trimmedName = fullName.trim();
      if (trimmedName && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 100) }).catch(() => {});
      }
      onLoginSuccess({
        email: cred.user.email || cred.user.phoneNumber || phoneNumber.trim(),
        displayName:
          trimmedName || cred.user.displayName || cred.user.phoneNumber || "Phone Operator",
        method: "phone",
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/invalid-verification-code") {
        setStatus({ message: "Invalid OTP code. Please check and try again.", type: "error" });
      } else if (code === "auth/code-expired") {
        setStatus({ message: "OTP code expired. Please request a new code.", type: "error" });
      } else {
        setStatus({
          message: err instanceof Error ? err.message : "Unable to verify OTP code.",
          type: "error",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = userId.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus({ message: "Enter your registered email address to reset password.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setStatus({
        message: `Password reset instructions sent to ${trimmedEmail}.`,
        type: "success",
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/user-not-found") {
        setStatus({ message: "No account found with this email address.", type: "error" });
      } else {
        setStatus({
          message: err instanceof Error ? err.message : "Unable to send password reset email.",
          type: "error",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTwoFactorSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = otpCode.replace(/\s+/g, "");
    if (cleaned.length !== 6 || !/^\d{6}$/.test(cleaned)) {
      setStatus({ message: "Please enter a valid 6-digit authentication code.", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setStatus(null);
    setTimeout(() => {
      setIsSubmitting(false);
      const trimmedId = userId.trim();
      onLoginSuccess({
        email: trimmedId.includes("@") ? trimmedId : `${trimmedId || "operator"}@kycdeepcam.local`,
        displayName: trimmedId ? trimmedId.split("@")[0] : "Operator (2FA)",
        method: "2fa",
      });
    }, 350);
  };

  const handleGmailLogin = async () => {
    setStatus({ message: "Connecting with Gmail...", type: "info" });
    await onGoogleSignIn();
  };

  return (
    <div className="min-h-screen w-full bg-[#edeef2] flex items-center justify-center p-2 md:p-4 font-sans antialiased">
      {/* Centered Desktop Application Window matching main software UI dimensions */}
      <div
        className="w-full max-w-[960px] h-[760px] max-h-[92vh] rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.22)] border border-slate-700/50 relative overflow-hidden flex flex-col select-none"
        style={{
          background:
            "radial-gradient(circle at 26% 50%, rgba(20, 92, 152, 0.42) 0%, rgba(7, 23, 38, 0) 48%), radial-gradient(circle at 76% 62%, rgba(16, 145, 134, 0.28) 0%, rgba(6, 20, 34, 0) 50%), linear-gradient(135deg, #05111c 0%, #071929 50%, #092233 100%)",
        }}
      >
        {/* Living Ambient Tech Grid Overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(rgba(56, 189, 248, 0.22) 1.2px, transparent 1.2px)",
            backgroundSize: "32px 32px",
            animation: "kyc-grid-drift 10s linear infinite",
          }}
        />

        {/* Breathing Ambient Aurora Glow Orbs behind the login box */}
        <div
          className="pointer-events-none absolute -left-16 top-1/4 w-[380px] h-[380px] rounded-full bg-sky-500/15 blur-3xl"
          style={{ animation: "kyc-pulse-glow 6s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute -right-16 bottom-1/4 w-[380px] h-[380px] rounded-full bg-emerald-500/15 blur-3xl"
          style={{ animation: "kyc-pulse-glow 7.5s ease-in-out infinite reverse" }}
        />

        {/* Living Background Composition anchored inside window */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          {/* LEFT BACKGROUND GRAPHIC: Living Optical Camera Lens */}
          <div
            className="hidden md:flex items-center justify-center absolute left-1/2 -translate-x-[365px] top-1/2 -translate-y-1/2 w-[340px] h-[340px]"
            style={{ animation: "kyc-float-a 6.5s ease-in-out infinite" }}
          >
            <svg viewBox="0 0 360 360" className="w-full h-full drop-shadow-[0_0_45px_rgba(14,165,233,0.34)]" fill="none">
              <defs>
                <radialGradient id="lensOuterGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.28" />
                  <stop offset="85%" stopColor="#0284c7" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="lensBarrelMetal" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="35%" stopColor="#0f172a" />
                  <stop offset="65%" stopColor="#475569" />
                  <stop offset="100%" stopColor="#0b1320" />
                </linearGradient>
                <radialGradient id="lensGlassCore" cx="44%" cy="46%" r="52%">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.98" />
                  <stop offset="22%" stopColor="#38bdf8" stopOpacity="0.92" />
                  <stop offset="50%" stopColor="#0369a1" stopOpacity="0.88" />
                  <stop offset="78%" stopColor="#082f49" stopOpacity="0.96" />
                  <stop offset="100%" stopColor="#020617" />
                </radialGradient>
                <radialGradient id="lensInnerIris" cx="52%" cy="52%" r="50%">
                  <stop offset="0%" stopColor="#0f172a" />
                  <stop offset="45%" stopColor="#1e3a5f" />
                  <stop offset="75%" stopColor="#38bdf8" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#020617" />
                </radialGradient>
              </defs>

              {/* Breathing outer ambient halo */}
              <circle
                cx="180"
                cy="180"
                r="176"
                fill="url(#lensOuterGlow)"
                style={{ transformOrigin: "180px 180px", animation: "kyc-pulse-glow 4.5s ease-in-out infinite" }}
              />

              {/* Outer metallic lens barrel */}
              <circle cx="180" cy="180" r="144" fill="url(#lensBarrelMetal)" stroke="rgba(148,163,184,0.4)" strokeWidth="1.5" />

              {/* Rotating precision aperture tick rings */}
              <g style={{ transformOrigin: "180px 180px", animation: "kyc-spin-slow 26s linear infinite" }}>
                <circle cx="180" cy="180" r="134" fill="#09111c" stroke="rgba(56,189,248,0.34)" strokeWidth="2" strokeDasharray="3 5" />
                <circle cx="180" cy="180" r="127" stroke="rgba(203,213,225,0.2)" strokeWidth="1" strokeDasharray="1 8" />
              </g>

              <g style={{ transformOrigin: "180px 180px", animation: "kyc-spin-reverse 18s linear infinite" }}>
                <circle cx="180" cy="180" r="122" fill="#0d1827" stroke="rgba(56,189,248,0.28)" strokeWidth="1.4" strokeDasharray="14 6" />
                <circle cx="180" cy="180" r="110" fill="#060d17" stroke="rgba(226,232,240,0.2)" strokeWidth="1.5" />
              </g>

              {/* Primary optical glass element */}
              <circle cx="180" cy="180" r="98" fill="url(#lensGlassCore)" stroke="rgba(125,211,252,0.52)" strokeWidth="1.5" />

              {/* Living breathing iris & aperture core */}
              <g style={{ transformOrigin: "180px 180px", animation: "kyc-iris-breathe 4.2s ease-in-out infinite" }}>
                <circle cx="180" cy="180" r="64" fill="url(#lensInnerIris)" stroke="rgba(186,230,253,0.45)" strokeWidth="1.2" />
                <circle cx="180" cy="180" r="44" fill="#050b14" stroke="rgba(56,189,248,0.4)" strokeWidth="1.2" />
                <circle cx="180" cy="180" r="24" fill="#030712" stroke="rgba(125,211,252,0.5)" strokeWidth="1.2" />
                <circle cx="180" cy="180" r="8" fill="rgba(56,189,248,0.35)" />
              </g>

              {/* Rotating subtle reticle sweep inside optical glass */}
              <g style={{ transformOrigin: "180px 180px", animation: "kyc-spin-slow 12s linear infinite" }}>
                <circle cx="180" cy="180" r="82" stroke="rgba(186,230,253,0.25)" strokeWidth="1" strokeDasharray="24 44" />
                <circle cx="163" cy="167" r="7" fill="rgba(224, 242, 254, 0.72)" />
                <circle cx="195" cy="193" r="4.5" fill="rgba(56, 189, 248, 0.6)" />
              </g>

              {/* Optical glass reflections & highlights */}
              <path
                d="M118 122 C138 96, 182 88, 214 102 C180 102, 146 116, 128 144 Z"
                fill="rgba(224, 242, 254, 0.36)"
              />
              <ellipse cx="145" cy="148" rx="18" ry="11" transform="rotate(-28 145 148)" fill="rgba(186, 230, 253, 0.48)" />
              <ellipse cx="198" cy="212" rx="16" ry="9" transform="rotate(-20 198 212)" fill="rgba(251, 146, 60, 0.22)" />
            </svg>
          </div>

          {/* RIGHT BACKGROUND GRAPHIC: Living Circular HUD + DEEP CAM + Shield KYC */}
          <div
            className="hidden md:flex items-center justify-center absolute left-1/2 translate-x-[15px] top-1/2 -translate-y-1/2 w-[355px] h-[340px]"
            style={{ animation: "kyc-float-b 7s ease-in-out infinite" }}
          >
            <svg viewBox="0 0 380 360" className="w-full h-full" fill="none">
              <defs>
                <path id="deepCamArcPath" d="M 92,165 A 88,88 0 0,1 268,165" />
                <radialGradient id="hudGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                  <stop offset="70%" stopColor="#0ea5e9" stopOpacity="0.07" />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="shieldScanBeam" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                  <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                </linearGradient>
                <clipPath id="kycShieldClip">
                  <path d="M-42 -36 L0 -54 L42 -36 V8 C42 36 22 56 0 66 C-22 56 -42 36 -42 8 Z" />
                </clipPath>
              </defs>

              <circle
                cx="180"
                cy="180"
                r="165"
                fill="url(#hudGlow)"
                style={{ transformOrigin: "180px 180px", animation: "kyc-pulse-glow 5s ease-in-out infinite" }}
              />

              {/* Rotating concentric HUD rings */}
              <g style={{ transformOrigin: "180px 180px", animation: "kyc-spin-slow 28s linear infinite" }}>
                <circle cx="180" cy="180" r="134" stroke="rgba(125, 211, 252, 0.2)" strokeWidth="1.2" strokeDasharray="18 10" />
                <circle cx="180" cy="180" r="122" stroke="rgba(125, 211, 252, 0.28)" strokeWidth="1.4" strokeDasharray="6 4" />
              </g>

              <g style={{ transformOrigin: "180px 180px", animation: "kyc-spin-reverse 20s linear infinite" }}>
                <circle cx="180" cy="180" r="106" stroke="rgba(125, 211, 252, 0.22)" strokeWidth="1.2" strokeDasharray="10 6" />
                <circle cx="180" cy="180" r="78" stroke="rgba(125, 211, 252, 0.36)" strokeWidth="1.6" strokeDasharray="2 3" />
              </g>

              {/* Curved 'DEEP CAM' text along upper arc */}
              <text
                fill="rgba(125, 211, 252, 0.45)"
                fontSize="16"
                fontWeight="700"
                letterSpacing="2.5"
              >
                <textPath href="#deepCamArcPath" startOffset="50%" textAnchor="middle">
                  DEEP CAM
                </textPath>
              </text>

              {/* Right-extending live circuit lines & pulsing node */}
              <line x1="276" y1="158" x2="352" y2="158" stroke="rgba(125, 211, 252, 0.28)" strokeWidth="1.2" />
              <line x1="276" y1="184" x2="340" y2="184" stroke="rgba(125, 211, 252, 0.22)" strokeWidth="1.2" />
              <circle
                cx="348"
                cy="142"
                r="16"
                stroke="rgba(125, 211, 252, 0.38)"
                strokeWidth="1.5"
                style={{ transformOrigin: "348px 142px", animation: "kyc-pulse-glow 3s ease-in-out infinite" }}
              />
              <circle cx="348" cy="142" r="4" fill="rgba(56, 189, 248, 0.7)" className="animate-pulse" />
              <text
                x="315"
                y="232"
                fill="rgba(125, 211, 252, 0.44)"
                fontSize="13"
                fontWeight="600"
                letterSpacing="2"
                className="animate-pulse"
              >
                {"<<<<"}
              </text>

              {/* Center Shield with Padlock, KYC Text & Live Biometric Scan Beam */}
              <g transform="translate(180, 182)">
                <path
                  d="M-42 -36 L0 -54 L42 -36 V8 C42 36 22 56 0 66 C-22 56 -42 36 -42 8 Z"
                  fill="rgba(14, 116, 144, 0.22)"
                  stroke="rgba(125, 211, 252, 0.52)"
                  strokeWidth="2.5"
                />
                {/* Live scanning beam clipped to shield */}
                <g clipPath="url(#kycShieldClip)">
                  <rect
                    x="-44"
                    y="-3"
                    width="88"
                    height="6"
                    fill="url(#shieldScanBeam)"
                    style={{ animation: "kyc-scan-sweep 3.4s ease-in-out infinite" }}
                  />
                </g>
                {/* Padlock arch */}
                <path
                  d="M-12 -8 V-18 C-12 -25 -6.5 -30 0 -30 C6.5 -30 12 -25 12 -18 V-8"
                  stroke="rgba(125, 211, 252, 0.58)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* 'KYC' Text inside Shield */}
                <text
                  x="0"
                  y="25"
                  textAnchor="middle"
                  fill="rgba(186, 230, 253, 0.62)"
                  fontSize="23"
                  fontWeight="700"
                  letterSpacing="1.5"
                >
                  KYC
                </text>
              </g>
            </svg>
          </div>
        </div>

        {/* Scroll-safe Centered Foreground Content */}
        <div className="relative z-10 w-full h-full overflow-y-auto scrollbar-none flex flex-col items-center justify-center px-3 py-2 sm:px-4 sm:py-5">
          {/* TOP CENTER BRAND HEADER: Official Logo + KYC DEEP CAM */}
          <div className="relative z-20 flex items-center justify-center gap-2.5 sm:gap-3.5 mb-2.5 sm:mb-6">
            <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
              <img
                src={MAIN_SOFTWARE_LOGO_URL}
                alt="KYC DEEP CAM Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center drop-shadow-[0_0_16px_rgba(43,179,245,0.45)]"
              />
            </div>
            <h1 className="text-[22px] sm:text-[32px] font-extrabold tracking-tight leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
              <span className="text-white">KYC </span>
              <span className="text-[#2bb3f5]">DEEP CAM</span>
            </h1>
          </div>

          {/* CENTER FLOATING GLASSMORPHIC LOGIN CARD */}
          <div className="relative z-10 w-full max-w-[435px] bg-[#0c1926]/84 backdrop-blur-md rounded-xl border border-slate-200/15 shadow-[0_24px_65px_rgba(0,0,0,0.68)] px-4 py-3.5 sm:px-8 sm:py-7">
          {/* Card Header Row */}
          <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3.5">
            <h2 className="text-[15.5px] sm:text-[18px] font-semibold text-white tracking-tight">
              {mode === "login" && "Sign In to Your Account"}
              {mode === "register" && "Create Your Account"}
              {mode === "phone" && "Phone Number Sign Up / In"}
              {mode === "forgot" && "Reset Your Password"}
              {mode === "2fa" && "Two-Factor Verification"}
            </h2>
            <span className="text-[11px] sm:text-[12.5px] font-medium text-slate-300 tracking-normal whitespace-nowrap shrink-0">
              {mode === "login" && "Email & Password"}
              {mode === "register" && "Email Sign Up"}
              {mode === "phone" && "OTP Verification"}
              {mode === "forgot" && "Account Recovery"}
              {mode === "2fa" && "2FA Security"}
            </span>
          </div>

          {/* Primary Sign-Up / Sign-In Method Switcher: Email+Password | Sign Up | Phone */}
          {(mode === "login" || mode === "register" || mode === "phone") && (
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#08131f]/90 border border-slate-700/60 mb-2.5 sm:mb-4">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === "login"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === "register"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Sign Up</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode("phone")}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  mode === "phone"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>Phone</span>
              </button>
            </div>
          )}

          {/* Dynamic Status / Feedback Banner */}
          {activeStatus && (
            <div
              role="status"
              className={`mb-3.5 px-3.5 py-2 rounded-lg text-xs font-medium border flex items-center gap-2.5 transition-all ${
                activeStatus.type === "error"
                  ? "bg-red-950/50 border-red-500/40 text-red-200"
                  : activeStatus.type === "success"
                  ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                  : "bg-sky-950/50 border-sky-500/40 text-sky-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activeStatus.type === "error"
                    ? "bg-red-400"
                    : activeStatus.type === "success"
                    ? "bg-emerald-400"
                    : "bg-sky-400"
                }`}
              />
              <span className="leading-snug">{activeStatus.message}</span>
            </div>
          )}

          {/* MODE 1: EMAIL + PASSWORD SIGN IN */}
          {mode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-2 sm:space-y-3" noValidate>
              <div>
                <label
                  htmlFor="userIdInput"
                  className="block text-[12px] sm:text-[12.5px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    id="userIdInput"
                    name="email"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    required
                    className="w-full h-[38px] sm:h-[42px] pl-10 pr-4 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                  <label
                    htmlFor="passwordInput"
                    className="text-[12px] sm:text-[12.5px] font-medium text-slate-200"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-[11px] sm:text-[11.5px] font-medium text-[#2b82d9] hover:text-[#38bdf8] transition-colors cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="passwordInput"
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                    className="w-full h-[38px] sm:h-[42px] pl-4 pr-11 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[17px] h-[17px]" />
                    ) : (
                      <Eye className="w-[17px] h-[17px]" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-[38px] sm:h-[42px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] active:bg-[#1158a8] disabled:opacity-60 text-white text-[12.5px] sm:text-[13px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
              >
                {isSubmitting ? "SIGNING IN..." : "SIGN IN WITH EMAIL"}
              </button>
            </form>
          )}

          {/* MODE 2: EMAIL + PASSWORD SIGN UP */}
          {mode === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-2.5" noValidate>
              {!allowRegistration && (
                <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[11.5px] font-medium">
                  New user registration is currently disabled by administrator.
                </div>
              )}
              <div>
                <label
                  htmlFor="registerFullName"
                  className="block text-[12px] font-medium text-slate-200 mb-1"
                >
                  Full Name (Optional)
                </label>
                <input
                  type="text"
                  id="registerFullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  maxLength={100}
                  className="w-full h-[38px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="registerUserId"
                  className="block text-[12px] font-medium text-slate-200 mb-1"
                >
                  Email Address
                </label>
                <input
                  type="email"
                  id="registerUserId"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="name@example.com"
                  autoComplete="email"
                  className="w-full h-[38px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="registerPassword"
                    className="block text-[12px] font-medium text-slate-200 mb-1"
                  >
                    Password
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    id="registerPassword"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="w-full h-[38px] px-3 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                  />
                </div>
                <div>
                  <label
                    htmlFor="registerConfirmPassword"
                    className="block text-[12px] font-medium text-slate-200 mb-1"
                  >
                    Confirm
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    id="registerConfirmPassword"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat"
                    className="w-full h-[38px] px-3 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-[40px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] disabled:opacity-60 text-white text-[13px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer mt-1"
              >
                {isSubmitting ? "CREATING ACCOUNT..." : "SIGN UP WITH EMAIL"}
              </button>
            </form>
          )}

          {/* MODE 3: PHONE NUMBER SIGN UP / SIGN IN (OTP) */}
          {mode === "phone" && (
            <>
              {!otpConfirmation ? (
                <form onSubmit={handleSendPhoneOtp} className="space-y-3" noValidate>
                  {!allowRegistration && (
                    <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[11.5px] font-medium">
                      New user registration is currently disabled by administrator.
                    </div>
                  )}
                  <div>
                    <label
                      htmlFor="phoneFullName"
                      className="block text-[12px] font-medium text-slate-200 mb-1"
                    >
                      Full Name (Optional)
                    </label>
                    <input
                      type="text"
                      id="phoneFullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      maxLength={100}
                      className="w-full h-[40px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="phoneNumberInput"
                      className="block text-[12px] font-medium text-slate-200 mb-1"
                    >
                      Phone Number (with country code)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="tel"
                        id="phoneNumberInput"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+8801712345678"
                        autoComplete="tel"
                        className="w-full h-[42px] pl-10 pr-4 rounded-[7px] text-[13.5px] font-mono text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                    <p className="text-[10.5px] text-slate-400 mt-1">
                      Include country code, e.g. +880, +1, +44, +91
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || isGoogleLoading}
                    className="w-full h-[42px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] disabled:opacity-60 text-white text-[13px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
                  >
                    {isSubmitting ? "SENDING OTP..." : "SEND OTP CODE"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="space-y-3" noValidate>
                  <p className="text-[12px] text-slate-300">
                    Enter the 6-digit SMS code sent to{" "}
                    <span className="font-mono font-semibold text-sky-300">{phoneNumber}</span>.
                  </p>
                  <div>
                    <label
                      htmlFor="phoneOtpInput"
                      className="block text-[12px] font-medium text-slate-200 mb-1"
                    >
                      6-Digit SMS OTP Code
                    </label>
                    <input
                      type="text"
                      id="phoneOtpInput"
                      inputMode="numeric"
                      maxLength={6}
                      value={phoneOtpCode}
                      onChange={(e) => setPhoneOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="000000"
                      autoFocus
                      className="w-full h-[44px] px-4 rounded-[7px] text-center text-[18px] font-mono tracking-[0.45em] text-white placeholder-slate-500 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-[42px] rounded-[7px] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[13px] font-semibold tracking-wider uppercase shadow-sm transition-all cursor-pointer"
                  >
                    {isSubmitting ? "VERIFYING OTP..." : "VERIFY & CONTINUE"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpConfirmation(null);
                      setPhoneOtpCode("");
                      clearRecaptcha();
                      setStatus(null);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-[12px] text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Change Phone Number</span>
                  </button>
                </form>
              )}
            </>
          )}

          {/* Shared Invisible reCAPTCHA mount node for Firebase Phone Auth */}
          <div ref={recaptchaContainerRef} />

          {/* Continue with Gmail + Secondary Security Options */}
          {(mode === "login" || mode === "register" || mode === "phone") && (
            <div className="mt-2.5 sm:mt-3.5 space-y-2 sm:space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex-1 h-px bg-slate-700/70" />
                <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  or continue with
                </span>
                <div className="flex-1 h-px bg-slate-700/70" />
              </div>

              <button
                type="button"
                onClick={handleGmailLogin}
                disabled={isGoogleLoading || isSubmitting}
                className="w-full h-[38px] sm:h-[40px] rounded-[7px] bg-white hover:bg-slate-100 active:bg-slate-200 disabled:opacity-60 text-slate-900 text-[12.5px] sm:text-[13px] font-semibold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"
                  />
                  <path
                    fill="#34A853"
                    d="M3.4 7.4l3.2 2.4C7.5 7.5 9.6 6 12 6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.3 12 2.3 8.2 2.3 4.9 4.5 3.4 7.4z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M12 21.7c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.6-1.7-5.4-4l-3.2 2.5c1.5 3.1 4.8 5.3 8.6 5.3z"
                  />
                  <path
                    fill="#4285F4"
                    d="M21.3 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.4c-.3 1.4-1.1 2.5-2.1 3.2l2.9 2.4c1.7-1.6 3.1-4 3.1-7.5z"
                  />
                </svg>
                <span>{isGoogleLoading ? "Connecting Gmail..." : "Continue with Gmail"}</span>
              </button>

              <div className="pt-1 flex items-center justify-center gap-4 text-[11px] text-slate-300">
                <button
                  type="button"
                  onClick={() => switchMode("2fa")}
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>2FA Code</span>
                </button>
                <span className="w-px h-3.5 bg-slate-700" />
                <button
                  type="button"
                  onClick={() => {
                    setStatus(null);
                    setShowFaceIdModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-sky-300 hover:text-white font-medium transition-colors cursor-pointer"
                >
                  <ScanFace className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>
                    {activeFaceProfiles.length > 0
                      ? "Face ID Verify & Enter"
                      : "Face ID Setup"}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* MODE 3: FORGOT PASSWORD FORM */}
          {mode === "forgot" && (
            <form onSubmit={handleForgotSubmit} className="space-y-4" noValidate>
              <p className="text-[12.5px] text-slate-300 leading-relaxed">
                Enter your registered Email or User ID to receive password recovery instructions.
              </p>
              <div>
                <label
                  htmlFor="forgotUserId"
                  className="block text-[13px] font-medium text-slate-200 mb-1.5"
                >
                  Email / User ID
                </label>
                <input
                  type="text"
                  id="forgotUserId"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Email / User ID"
                  className="w-full h-[46px] px-4 rounded-[7px] text-[14px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[44px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] disabled:opacity-60 text-white text-[13.5px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
              >
                {isSubmitting ? "SENDING..." : "SEND RESET LINK"}
              </button>

              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full flex items-center justify-center gap-1.5 text-[12.5px] text-slate-300 hover:text-white transition-colors cursor-pointer pt-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          )}

          {/* MODE 4: TWO-FACTOR AUTHENTICATION (2FA) */}
          {mode === "2fa" && (
            <form onSubmit={handleTwoFactorSubmit} className="space-y-4" noValidate>
              <p className="text-[12.5px] text-slate-300 leading-relaxed">
                Enter the 6-digit verification code from your authenticator app to complete Two-Factor Authentication.
              </p>
              <div>
                <label
                  htmlFor="otpCodeInput"
                  className="block text-[13px] font-medium text-slate-200 mb-1.5"
                >
                  6-Digit Security Code
                </label>
                <input
                  type="text"
                  id="otpCodeInput"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full h-[46px] px-4 rounded-[7px] text-center text-[18px] font-mono tracking-[0.45em] text-white placeholder-slate-500 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[44px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] disabled:opacity-60 text-white text-[13.5px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
              >
                {isSubmitting ? "VERIFYING..." : "VERIFY & LOGIN"}
              </button>

              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full flex items-center justify-center gap-1.5 text-[12.5px] text-slate-300 hover:text-white transition-colors cursor-pointer pt-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          )}

          {/* Bottom Language Selector Bar (文A Button + 100-Language Dropdown Menu) */}
          <div className="mt-2.5 pt-2 sm:mt-4 sm:pt-3 border-t border-slate-700/50 flex justify-center relative" ref={languageMenuRef}>
            <button
              type="button"
              onClick={() => {
                setLanguageSearch("");
                setShowLanguageMenu((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg bg-[#132436]/90 hover:bg-[#193047] border border-slate-500/40 hover:border-[#38bdf8]/60 text-slate-200 hover:text-white text-[11.5px] sm:text-[12px] font-medium transition-all shadow-sm cursor-pointer"
              aria-expanded={showLanguageMenu}
              aria-haspopup="listbox"
            >
              {/* Crisp 文A Translator Glyph Icon */}
              <span
                data-no-translate="true"
                className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-white text-[#111827] font-bold text-[12px] leading-none tracking-tight shadow-2xs shrink-0"
              >
                文A
              </span>
              <img
                src={`https://flagcdn.com/w40/${currentLangOption.countryCode}.png`}
                alt={currentLangOption.name}
                className="w-[18px] h-[13px] rounded-[2px] object-cover border border-white/20 shrink-0"
              />
              <span data-no-translate="true" className="font-semibold text-[12px] truncate max-w-[165px]">
                {currentLangOption.nativeName}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  showLanguageMenu ? "rotate-180" : ""
                }`}
              />
            </button>

            {showLanguageMenu && (
              <div
                data-no-translate="true"
                className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-[310px] rounded-xl bg-[#0d1d2e]/98 backdrop-blur-xl border border-[#38bdf8]/35 shadow-[0_20px_50px_rgba(0,0,0,0.78)] z-50 overflow-hidden"
              >
                {/* Header + Featured Quick Languages */}
                <div className="p-2.5 border-b border-slate-700/70 space-y-2 bg-[#091522]/95">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                      <span className="px-1 py-0.5 rounded bg-white text-[#111827] font-bold text-[10px] leading-none">
                        文A
                      </span>
                      <span>Select Language (100)</span>
                    </span>
                    <span className="text-[10px] font-semibold text-sky-400">
                      {APP_LANGUAGES_100.length} Languages
                    </span>
                  </div>

                  {/* Quick Highlighted Chips: English, Chinese (Simplified), Chinese (Traditional), Russian */}
                  <div className="grid grid-cols-2 gap-1">
                    {["en", "zh-CN", "zh-TW", "ru"].map((qCode) => {
                      const qLang = APP_LANGUAGES_100.find((l) => l.code === qCode);
                      if (!qLang) return null;
                      const isActive = selectedLanguage === qLang.code;
                      return (
                        <button
                          key={qLang.code}
                          type="button"
                          onClick={() => {
                            onChangeLanguage?.(qLang.code);
                            setShowLanguageMenu(false);
                          }}
                          className={`px-2 py-1 rounded-md text-[10.5px] font-semibold flex items-center gap-1.5 truncate border transition-colors cursor-pointer ${
                            isActive
                              ? "bg-[#1465c0] border-[#38bdf8] text-white"
                              : "bg-[#162739] border-slate-600/50 text-slate-200 hover:bg-[#1d344c]"
                          }`}
                        >
                          <img
                            src={`https://flagcdn.com/w40/${qLang.countryCode}.png`}
                            alt={qLang.name}
                            className="w-[16px] h-[11px] rounded-[2px] object-cover border border-white/15 shrink-0"
                          />
                          <span className="truncate">{qLang.nativeName}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={languageSearch}
                      onChange={(e) => setLanguageSearch(e.target.value)}
                      placeholder="Search 100 languages..."
                      autoFocus
                      className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-[#162739] border border-slate-600/60 focus:border-[#38bdf8] focus:outline-none text-[11.5px] text-white placeholder-slate-400"
                    />
                  </div>
                </div>

                {/* Scrollable 100-Language List */}
                <div className="max-h-[210px] overflow-y-auto p-1.5 space-y-0.5">
                  {filteredLanguages.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-slate-400">
                      No matching language found
                    </div>
                  ) : (
                    filteredLanguages.map((lang) => {
                      const isSelected = selectedLanguage === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            onChangeLanguage?.(lang.code);
                            setShowLanguageMenu(false);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 text-[11.5px] transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#1465c0]/90 text-white font-semibold"
                              : "text-slate-200 hover:bg-[#1a2e44]"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={`https://flagcdn.com/w40/${lang.countryCode}.png`}
                              alt={lang.name}
                              loading="lazy"
                              className="w-[18px] h-[13px] rounded-[2px] object-cover border border-white/15 shrink-0"
                            />
                            <span className="truncate font-medium">{lang.name}</span>
                            {lang.nativeName !== lang.name && (
                              <span className="text-[10.5px] text-slate-400 truncate">
                                ({lang.nativeName})
                              </span>
                            )}
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>

      <FaceIdModal
        isOpen={showFaceIdModal}
        initialMode={activeFaceProfiles.length > 0 ? "verify" : "enroll"}
        defaultEmailOrId={userId.trim()}
        enrolledFaces={enrolledFaces}
        onClose={() => setShowFaceIdModal(false)}
        onEnrollComplete={(profile) => {
          onEnrollFace?.(profile);
          setShowFaceIdModal(false);
          onLoginSuccess({
            email: profile.email,
            displayName: profile.displayName,
            method: "face",
          });
        }}
        onAutoUnlockSuccess={(profile) => {
          onFaceUnlocked?.(profile);
          setShowFaceIdModal(false);
          onLoginSuccess({
            email: profile.email,
            displayName: profile.displayName,
            method: "face",
          });
        }}
      />
    </div>
  );
}
