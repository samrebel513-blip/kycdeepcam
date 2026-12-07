import { useState, useEffect } from "react";

export type DeviceModePreference = "auto" | "mobile" | "pc";
export type ActiveDeviceMode = "mobile" | "pc";

const STORAGE_KEY = "kyc_deep_cam_view_mode";

function detectMobileViewportOrAgent(): boolean {
  if (typeof window === "undefined") return false;
  const width = window.innerWidth;
  if (width < 768) return true;

  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isHandheldUa = /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isAndroidTablet = /Android/i.test(ua) && width < 1024;
  return (isHandheldUa && width < 1024) || isAndroidTablet;
}

export function useDeviceMode() {
  const [preference, setPreferenceState] = useState<DeviceModePreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "mobile" || saved === "pc" || saved === "auto") {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return "auto";
  });

  const [detectedMobile, setDetectedMobile] = useState<boolean>(() =>
    detectMobileViewportOrAgent()
  );

  useEffect(() => {
    const updateDetection = () => {
      setDetectedMobile(detectMobileViewportOrAgent());
    };
    updateDetection();
    window.addEventListener("resize", updateDetection);
    window.addEventListener("orientationchange", updateDetection);
    return () => {
      window.removeEventListener("resize", updateDetection);
      window.removeEventListener("orientationchange", updateDetection);
    };
  }, []);

  const setPreference = (next: DeviceModePreference) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const activeMode: ActiveDeviceMode =
    preference === "auto" ? (detectedMobile ? "mobile" : "pc") : preference;

  return {
    preference,
    setPreference,
    activeMode,
    detectedMode: detectedMobile ? ("mobile" as const) : ("pc" as const),
    isMobileMode: activeMode === "mobile"
  };
}
