import { useState, FormEvent } from "react";
import { ShieldCheck, Lock, X, CheckCircle2, Info, Eye, EyeOff, AlertCircle } from "lucide-react";
import { MAIN_SOFTWARE_LOGO_URL } from "./PremiumLockModal";

interface AdminAccessModalProps {
  onClose: () => void;
  onUnlockSuccess: () => void;
  isNonAdminUserBlocked?: boolean;
}

export const ADMIN_MASTER_DIGEST =
  "87bec21ee02a7f7097c0abf5363bdaca2b4d2cbf8160e252f14cb0335c8ae3e4";

export async function sha256Hex(input: string): Promise<string> {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Minimal pure-JS SHA-256 fallback for non-secure contexts
  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words: number[] = [];
  const asciiBitLength = input.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let ascii = input + "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? 0 : "") + b.toString(16);
    }
  }
  return result;
}

export default function AdminAccessModal({
  onClose,
  onUnlockSuccess,
  isNonAdminUserBlocked = false,
}: AdminAccessModalProps) {
  const [activationCode, setActivationCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isVerifying || isVerified) return;

    const trimmed = activationCode.trim();
    if (!trimmed) {
      setErrorMsg("Please enter an activation code.");
      return;
    }

    if (isNonAdminUserBlocked) {
      setErrorMsg("Access denied. Administrator account required.");
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);
    try {
      const digest = await sha256Hex(trimmed);
      if (digest === ADMIN_MASTER_DIGEST) {
        setIsVerified(true);
        setTimeout(() => {
          onUnlockSuccess();
        }, 850);
      } else {
        setErrorMsg("Invalid activation code. Access denied.");
      }
    } catch {
      setErrorMsg("Unable to verify activation code.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[3px] flex flex-col items-center justify-center z-[9999] p-4 select-none">
      <div className="w-full max-w-[390px] bg-white rounded-2xl border border-slate-200 shadow-[0_25px_70px_rgba(2,8,23,0.45)] p-6 relative animate-in fade-in duration-150">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Admin Access"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Emblem + Title */}
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-14 h-14 mb-2.5 flex items-center justify-center">
            <img
              src={MAIN_SOFTWARE_LOGO_URL}
              alt="KYC DEEP CAM Logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center brightness-0"
            />
          </div>
          <h2 className="text-[19px] font-extrabold text-slate-900 tracking-tight">
            Admin Access
          </h2>
          <p className="text-[11.5px] text-slate-500 font-medium mt-1">
            Enter Activation Code to unlock Admin Panel &amp; Full Software
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showCode ? "text" : "password"}
              value={activationCode}
              onChange={(e) => {
                setActivationCode(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Enter Activation Code"
              autoComplete="off"
              autoFocus
              disabled={isVerified}
              className="w-full bg-slate-50 border border-slate-300 focus:border-[#0284c7] focus:bg-white focus:ring-2 focus:ring-sky-500/20 rounded-xl pl-9 pr-9 py-2.5 text-[13px] font-semibold text-slate-900 placeholder-slate-400 focus:outline-none transition-all"
            />
            <button
              type="button"
              onClick={() => setShowCode((prev) => !prev)}
              aria-label={showCode ? "Hide code" : "Show code"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[11px] font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isVerifying || isVerified}
            className={`w-full py-2.5 px-4 rounded-xl text-[13px] font-bold text-white flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
              isVerified
                ? "bg-emerald-500 shadow-emerald-500/25"
                : "bg-gradient-to-r from-[#0284c7] to-[#1d4ed8] hover:brightness-110 active:scale-[0.99]"
            }`}
          >
            {isVerified ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Activate</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{isVerifying ? "Verifying..." : "Activate"}</span>
              </>
            )}
          </button>

          {isVerified ? (
            <div className="flex items-center justify-center gap-1.5 text-emerald-600 text-[11.5px] font-bold pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Code verified successfully!</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-1.5 text-slate-400 text-[10.5px] font-medium pt-0.5">
              <Info className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>Only authorized administrators can access this panel.</span>
            </div>
          )}
        </form>
      </div>

      {isVerified && (
        <div className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 shadow-lg animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4" />
          <span>Admin Panel &amp; Full Software Unlocked!</span>
        </div>
      )}
    </div>
  );
}
