import { useState, FormEvent } from "react";
import { X, KeyRound, CheckCircle2, AlertCircle, ShoppingBag } from "lucide-react";
import kycDeepCamLogoImg from "../assets/images/kyc_deepcam_logo.png";

export const MAIN_SOFTWARE_LOGO_URL = kycDeepCamLogoImg;

interface PremiumLockModalProps {
  onClose: () => void;
  onBuyNow: () => void;
  onActivateKey: (keyString: string) => Promise<{ ok: boolean; message: string }>;
}

export default function PremiumLockModal({
  onClose,
  onBuyNow,
  onActivateKey,
}: PremiumLockModalProps) {
  const [licenseKey, setLicenseKey] = useState("");
  const [isActivating, setIsActivating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = licenseKey.trim();
    if (!clean) {
      setStatusMsg({ ok: false, message: "Please enter an activation key." });
      return;
    }
    if (isActivating) return;

    setIsActivating(true);
    setStatusMsg(null);
    try {
      const res = await onActivateKey(clean);
      setStatusMsg(res);
      if (res.ok) {
        setTimeout(() => {
          onClose();
        }, 900);
      }
    } catch {
      setStatusMsg({ ok: false, message: "Unable to verify license key." });
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-[#040a14]/75 backdrop-blur-[3px] flex items-center justify-center z-[9999] p-4 pt-12 select-none animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-lock-title"
    >
      <div
        className="w-full max-w-[445px] rounded-2xl border border-amber-300/45 shadow-[0_24px_70px_rgba(2,8,23,0.8)] px-6 pb-6 pt-12 relative text-white"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(196, 140, 42, 0.34) 0%, rgba(14, 30, 52, 0.96) 46%, rgba(8, 18, 34, 0.99) 100%)",
        }}
      >
        {/* Top-center protruding Main Software Logo */}
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-[78px] h-[78px] flex items-center justify-center">
          <img
            src={MAIN_SOFTWARE_LOGO_URL}
            alt="KYC DEEP CAM Logo"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-center drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close activation modal"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-300/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Headline & Body Copy */}
        <div className="text-center space-y-2.5">
          <h2
            id="premium-lock-title"
            className="text-[21px] sm:text-[23px] font-extrabold text-[#f7e7be] leading-tight tracking-tight"
          >
            Welcome to KYC Deep Cam Premium Suite
          </h2>
          <p className="text-[12px] sm:text-[12.5px] text-slate-200/90 leading-relaxed">
            Accessing this premium feature requires an active subscription. To maintain our
            high-security standards and dedicate top-tier resources, we have a strict no free trial
            policy. Please activate your license or upgrade below to gain full access to all
            features.
          </p>
        </div>

        {/* Activation Input & Activate Now Row */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <KeyRound className="w-3.5 h-3.5 text-amber-300/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => {
                  setLicenseKey(e.target.value.toUpperCase());
                  if (statusMsg) setStatusMsg(null);
                }}
                placeholder="Enter Activation Key"
                maxLength={80}
                autoFocus
                className="w-full bg-[#071222]/90 border border-amber-300/55 focus:border-cyan-300 rounded-xl pl-8.5 pr-3 py-2.5 text-xs font-mono font-bold text-white placeholder-slate-400 shadow-[0_0_18px_rgba(34,211,238,0.18)] focus:outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={isActivating}
              className="px-5 py-2.5 rounded-xl border border-amber-300/65 bg-gradient-to-b from-[#1c304b] to-[#0c1a2e] hover:from-[#263f61] hover:to-[#122540] active:scale-[0.99] disabled:opacity-55 text-white text-xs font-bold tracking-wide shadow-[0_0_16px_rgba(245,158,11,0.22)] transition-all cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isActivating ? "Activating..." : "Activate Now"}
            </button>
          </div>

          {statusMsg && (
            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold ${
                statusMsg.ok
                  ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-200"
                  : "bg-red-500/15 border-red-400/45 text-red-200"
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              )}
              <span>{statusMsg.message}</span>
            </div>
          )}
        </form>

        {/* Compact Buy Now Button (replaces the crossed-out subscription cards) */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col items-center gap-2">
          <p className="text-[10.5px] text-slate-300/80 font-medium text-center">
            Don&apos;t have a license key yet? Purchase a subscription to get yours.
          </p>
          <button
            type="button"
            onClick={onBuyNow}
            className="inline-flex items-center justify-center gap-2 px-6 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:brightness-110 active:scale-[0.98] text-slate-950 text-xs font-extrabold shadow-[0_6px_20px_rgba(245,158,11,0.35)] transition-all cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buy Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
