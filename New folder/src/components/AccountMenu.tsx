import { useState, useRef, useEffect, FormEvent } from "react";
import {
  User as UserIcon,
  Settings,
  Shield,
  FileText,
  HelpCircle,
  LogOut,
  ChevronDown,
  X,
  CheckCircle2,
  Send,
  ExternalLink,
  Crown,
  Bell,
  Check,
  Headphones,
  KeyRound,
  Clock,
  HardDrive
} from "lucide-react";

import { AdminAnnouncement, SupportMessage } from "./AdminPanel";
import { LicenseKeyRecord, formatLicenseRemaining } from "../data/cryptoWallets";
import { MAIN_SOFTWARE_LOGO_URL } from "./PremiumLockModal";
import GoogleDriveCloudPanel from "./GoogleDriveCloudPanel";
import { KycDeepCamDriveBackupPayload } from "../services/googleDrive";
import { ActiveDeviceMode, DeviceModePreference } from "../hooks/useDeviceMode";

type ModalSection = "profile" | "settings" | "security" | "logs" | "help" | "support" | "pro" | "license" | "drive" | null;
type DropdownType = "profile" | "notifications" | null;

interface AccountMenuProps {
  displayName: string;
  email: string;
  photoURL?: string | null;
  isFirebaseSynced: boolean;
  isGoogleLoading: boolean;
  selectedCountryName?: string;
  notifications: AdminAnnouncement[];
  supportMessages: SupportMessage[];
  onSendSupportMessage: (text: string) => void;
  onMarkAllRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onGoogleSignIn: () => Promise<void>;
  onLogout: () => Promise<void>;
  onOpenPlans?: () => void;
  openSupportSignal?: number;
  openLicenseSignal?: number;
  activeUserLicense?: LicenseKeyRecord | null;
  onActivateUserLicense?: (keyString: string) => Promise<{ ok: boolean; message: string }>;
  driveAccessToken?: string | null;
  isConnectingDrive?: boolean;
  onConnectDrive?: () => Promise<void>;
  onDriveTokenExpired?: () => void;
  onBuildDriveBackupPayload?: () => KycDeepCamDriveBackupPayload;
  onRestoreDriveBackupPayload?: (payload: KycDeepCamDriveBackupPayload) => void;
  deviceModePreference?: DeviceModePreference;
  activeDeviceMode?: ActiveDeviceMode;
  onChangeDeviceMode?: (mode: DeviceModePreference) => void;
  isAdminMasterUnlocked?: boolean;
  onOpenAdminPanel?: () => void;
}

export default function AccountMenu({
  displayName,
  email,
  photoURL,
  isFirebaseSynced,
  isGoogleLoading,
  selectedCountryName = "United States of America",
  notifications,
  supportMessages,
  onSendSupportMessage,
  onMarkAllRead,
  onMarkNotificationRead,
  onGoogleSignIn,
  onLogout,
  onOpenPlans,
  openSupportSignal = 0,
  openLicenseSignal = 0,
  activeUserLicense = null,
  onActivateUserLicense,
  driveAccessToken = null,
  isConnectingDrive = false,
  onConnectDrive,
  onDriveTokenExpired,
  onBuildDriveBackupPayload,
  onRestoreDriveBackupPayload,
  deviceModePreference = "auto",
  activeDeviceMode = "pc",
  onChangeDeviceMode,
  isAdminMasterUnlocked = false,
  onOpenAdminPanel,
}: AccountMenuProps) {
  const [openDropdown, setOpenDropdown] = useState<DropdownType>(null);
  const [activeModal, setActiveModal] = useState<ModalSection>(null);
  const [autoRefreshChart, setAutoRefreshChart] = useState(true);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [desktopNotifications, setDesktopNotifications] = useState(true);
  const [supportDraft, setSupportDraft] = useState("");
  const [licenseKeyDraft, setLicenseKeyDraft] = useState("");
  const [licenseVerifyResult, setLicenseVerifyResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isVerifyingLicense, setIsVerifyingLicense] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const supportChatEndRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (activeModal === "support") {
      supportChatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeModal, supportMessages]);

  useEffect(() => {
    if (openSupportSignal > 0) {
      setOpenDropdown(null);
      setActiveModal("support");
    }
  }, [openSupportSignal]);

  useEffect(() => {
    if (openLicenseSignal > 0) {
      setOpenDropdown(null);
      setLicenseVerifyResult(null);
      setActiveModal("license");
    }
  }, [openLicenseSignal]);

  const openSection = (section: ModalSection) => {
    setOpenDropdown(null);
    setActiveModal(section);
  };

  const handleSupportSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = supportDraft.trim();
    if (!clean) return;
    onSendSupportMessage(clean);
    setSupportDraft("");
  };

  return (
    <>
      <div ref={menuRef} className="relative flex items-center gap-1 shrink-0">
        {/* 1. Pro Plan Badge */}
        <button
          type="button"
          onClick={() => {
            setOpenDropdown(null);
            if (onOpenPlans) {
              onOpenPlans();
            } else {
              openSection("pro");
            }
          }}
          aria-label="Pro Plan status"
          className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#0f172a] via-[#1b2436] to-[#0f172a] hover:brightness-110 border border-amber-400/40 text-white shadow-2xs transition-all cursor-pointer shrink-0"
        >
          <Crown className="w-2.5 h-2.5 text-amber-400 fill-amber-400/30 shrink-0" />
          <span className="text-[9.5px] font-bold tracking-tight whitespace-nowrap">
            Pro Plan
          </span>
        </button>

        {/* 2. Notification Bell with Badge */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() =>
              setOpenDropdown((prev) => (prev === "notifications" ? null : "notifications"))
            }
            aria-expanded={openDropdown === "notifications"}
            aria-label="Notifications"
            className="relative w-6.5 h-6.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/90 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-[#1565c0]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold leading-none flex items-center justify-center border border-white shadow-2xs">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {openDropdown === "notifications" && (
            <div className="absolute right-0 mt-2 w-[270px] max-w-[calc(100vw-24px)] rounded-xl bg-white border border-slate-200 shadow-[0_20px_50px_rgba(2,8,23,0.18)] py-2 z-[900] text-slate-800 select-none">
              <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-slate-900">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 text-[9px] font-bold border border-red-100">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Mark read</span>
                  </button>
                )}
              </div>

              <div className="p-1.5 space-y-1 max-h-[240px] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-6 px-3 text-center space-y-1">
                    <Bell className="w-5 h-5 text-slate-300 mx-auto" />
                    <div className="text-[11.5px] font-bold text-slate-600">
                      No announcements yet
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Official system notifications will appear here.
                    </p>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onMarkNotificationRead(item.id)}
                      className={`w-full text-left p-2.5 rounded-lg transition-colors cursor-pointer flex items-start gap-2 ${
                        item.unread ? "bg-sky-50/75 hover:bg-sky-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                          item.unread ? "bg-blue-600" : "bg-slate-300"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-900 truncate">
                            {item.title}
                          </span>
                          <span className="text-[9px] text-slate-400 font-medium shrink-0">
                            {item.timeLabel}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-600 leading-snug mt-0.5 break-words">
                          {item.message}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. Top-Right Profile Option (Avatar + Name + Chevron Trigger) */}
        <button
          type="button"
          onClick={() =>
            setOpenDropdown((prev) => (prev === "profile" ? null : "profile"))
          }
          aria-expanded={openDropdown === "profile"}
          aria-label="Open account menu"
          className="flex items-center gap-1.5 pl-0.5 pr-1.5 py-0.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 shadow-2xs transition-colors cursor-pointer shrink-0"
        >
          {photoURL ? (
            <img
              src={photoURL}
              alt={displayName}
              className="w-6 h-6 rounded-full object-cover border border-white shadow-2xs shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-[#1565c0] text-white flex items-center justify-center shadow-2xs shrink-0">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
          )}
          <span className="text-[10px] font-bold text-slate-800 max-w-[60px] truncate leading-none">
            {displayName}
          </span>
          <ChevronDown
            className={`w-3 h-3 text-slate-500 transition-transform duration-150 shrink-0 ${
              openDropdown === "profile" ? "rotate-180" : ""
            }`}
          />
        </button>

        {/* Dark Glass Dropdown Menu */}
        {openDropdown === "profile" && (
          <div className="absolute right-0 top-full mt-2 w-[235px] max-w-[calc(100vw-24px)] rounded-xl bg-[#0d1c30] border border-sky-400/20 shadow-[0_20px_50px_rgba(2,8,23,0.55)] py-2 z-[900] text-slate-100 select-none">
            {/* Pointer arrow */}
            <div className="absolute -top-1.5 right-4 w-3 h-3 bg-[#0d1c30] border-l border-t border-sky-400/20 rotate-45" />

            {/* User Info Header */}
            <div className="px-4 py-2.5 flex items-center gap-3 border-b border-slate-700/60">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName}
                  className="w-9 h-9 rounded-full object-cover border border-sky-400/30 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                  <UserIcon className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white truncate leading-tight">
                  {displayName}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {email}
                </div>
              </div>
            </div>

            {/* Menu Items */}
            <div className="py-1.5 px-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => openSection("profile")}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <UserIcon className="w-3.5 h-3.5" />
                </span>
                <span>Profile</span>
              </button>

              <button
                type="button"
                onClick={() => openSection("settings")}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Settings className="w-3.5 h-3.5" />
                </span>
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => openSection("security")}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Shield className="w-3.5 h-3.5" />
                </span>
                <span>Security</span>
              </button>

              <button
                type="button"
                onClick={() => openSection("logs")}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </span>
                <span>Activity Logs</span>
              </button>

              <button
                type="button"
                onClick={() => openSection("support")}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <Headphones className="w-3.5 h-3.5" />
                  </span>
                  <span>Live Support</span>
                </div>
                {supportMessages.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    {supportMessages.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setLicenseVerifyResult(null);
                  openSection("license");
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                    <KeyRound className="w-3.5 h-3.5" />
                  </span>
                  <span>License Keys</span>
                </div>
                {activeUserLicense && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    Active
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openSection("drive")}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0">
                    <HardDrive className="w-3.5 h-3.5" />
                  </span>
                  <span>Google Drive Cloud</span>
                </div>
                {driveAccessToken && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">
                    Synced
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openSection("help")}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-medium text-slate-200 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-3.5 h-3.5" />
                </span>
                <span>Help &amp; Support</span>
              </button>
            </div>

            {/* Divider & Logout */}
            <div className="mt-1 pt-1.5 px-1.5 border-t border-slate-700/60">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(null);
                  onLogout();
                }}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[12.5px] font-semibold text-red-400 hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer text-left"
              >
                <span className="w-6 h-6 rounded-md bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                  <LogOut className="w-3.5 h-3.5" />
                </span>
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal for Profile / Settings / Security / Activity Logs / Help / Pro Plan */}
      {activeModal && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center z-[9999] p-4">
          <div className="w-full max-w-[420px] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center shrink-0">
                  <img
                    src={MAIN_SOFTWARE_LOGO_URL}
                    alt="KYC DEEP CAM"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center brightness-0"
                  />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                  {activeModal === "profile" && "Operator Profile"}
                  {activeModal === "settings" && "System Settings"}
                  {activeModal === "security" && "Security & Access"}
                  {activeModal === "logs" && "Activity Logs"}
                  {activeModal === "support" && "Live Support Chat"}
                  {activeModal === "help" && "Help & Support"}
                  {activeModal === "pro" && "Enterprise Pro Plan"}
                  {activeModal === "license" && "Software Activation License Key"}
                  {activeModal === "drive" && "Google Drive Cloud Storage"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700">
              {activeModal === "profile" && (
                <>
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200/70">
                    {photoURL ? (
                      <img
                        src={photoURL}
                        alt={displayName}
                        className="w-11 h-11 rounded-full object-cover border border-slate-300"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#1565c0] text-white flex items-center justify-center">
                        <UserIcon className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {displayName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{email}</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Target Region</span>
                      <span className="font-bold text-slate-900">{selectedCountryName}</span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Account Status</span>
                      <span className="font-bold flex items-center gap-1.5 text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isFirebaseSynced ? "Verified & Synchronized" : "Active Operator Session"}
                      </span>
                    </div>
                  </div>
                  {!isFirebaseSynced && (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      disabled={isGoogleLoading}
                      className="w-full py-2.5 px-4 bg-[#1565c0] hover:bg-[#1976d2] text-white font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      {isGoogleLoading ? "Synchronizing..." : "Sync Operator Profile"}
                    </button>
                  )}
                </>
              )}

              {activeModal === "settings" && (
                <div className="space-y-3">
                  <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200/70 cursor-pointer">
                    <div>
                      <div className="font-bold text-slate-900">Auto-Refresh Telemetry</div>
                      <div className="text-[11px] text-slate-500">
                        Update live CPU thread activity automatically
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={autoRefreshChart}
                      onChange={(e) => setAutoRefreshChart(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200/70 cursor-pointer">
                    <div>
                      <div className="font-bold text-slate-900">Dispatch Notifications</div>
                      <div className="text-[11px] text-slate-500">
                        Show status banners for verification events
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={desktopNotifications}
                      onChange={(e) => setDesktopNotifications(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                  </label>

                  {onChangeDeviceMode && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-900">Interface Mode</div>
                          <div className="text-[11px] text-slate-500">
                            Active: {activeDeviceMode === "mobile" ? "Android Mobile Mode" : "PC Web Mode"}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-lg border border-slate-200">
                        {(
                          [
                            { id: "auto", label: "Auto" },
                            { id: "mobile", label: "Android" },
                            { id: "pc", label: "PC Web" }
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeDeviceMode(opt.id)}
                            className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                              deviceModePreference === opt.id
                                ? "bg-[#1565c0] text-white shadow-2xs"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeModal === "security" && (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold">
                      End-to-end session encryption and access protection are active.
                    </span>
                  </div>
                  <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200/70 cursor-pointer">
                    <div>
                      <div className="font-bold text-slate-900">Two-Factor Authentication (2FA)</div>
                      <div className="text-[11px] text-slate-500">
                        Require 6-digit verification code on operator sign-in
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={twoFactorEnabled}
                      onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {activeModal === "logs" && (
                <div className="space-y-2">
                  {[
                    { title: "Operator Session Initialized", time: "Just now", tag: "ACTIVE" },
                    { title: "Identity Hub Pipeline Ready", time: "2 mins ago", tag: "VERIFIED" },
                    { title: "Security & Access Policy Verified", time: "5 mins ago", tag: "SECURE" }
                  ].map((item, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/70"
                    >
                      <div>
                        <div className="font-bold text-slate-800">{item.title}</div>
                        <div className="text-[10.5px] text-slate-400">{item.time}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-100 text-[9px] font-bold">
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeModal === "support" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200/80">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold">
                      <Headphones className="w-4 h-4 text-emerald-600" />
                      <span>Support Desk</span>
                    </div>
                    <span className="flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-600">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Real-Time Online</span>
                    </span>
                  </div>

                  <div className="h-[240px] overflow-y-auto p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                    {supportMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-1">
                        <Headphones className="w-6 h-6 text-slate-300" />
                        <div className="text-xs font-bold text-slate-600">Start a live conversation</div>
                        <p className="text-[10.5px]">
                          Send a message below to connect directly with an administrator.
                        </p>
                      </div>
                    ) : (
                      supportMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] px-3 py-2 rounded-2xl text-xs shadow-2xs ${
                              msg.sender === "user"
                                ? "bg-[#1565c0] text-white rounded-br-sm"
                                : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                            }`}
                          >
                            <p className="leading-snug break-words">{msg.text}</p>
                            <div
                              className={`text-[9px] mt-1 ${
                                msg.sender === "user" ? "text-blue-100 text-right" : "text-slate-400"
                              }`}
                            >
                              {msg.time}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={supportChatEndRef} />
                  </div>

                  <form onSubmit={handleSupportSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={supportDraft}
                      onChange={(e) => setSupportDraft(e.target.value)}
                      placeholder="Type a message..."
                      maxLength={500}
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={!supportDraft.trim()}
                      className="px-3.5 py-2 rounded-xl bg-[#1565c0] hover:bg-[#1976d2] disabled:opacity-45 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {activeModal === "help" && (
                <div className="space-y-3.5 text-slate-600 leading-relaxed">
                  <p>
                    Use the top navigation bar to switch between <strong>Dashboard</strong>,{" "}
                    <strong>Gesture machine</strong>, <strong>Global Gmail</strong>, <strong>Gallery</strong>,{" "}
                    <strong>SMS</strong>, <strong>LIVE CAM</strong>, and{" "}
                    <strong>IDENTITY HUB</strong>.
                  </p>
                  <p>
                    Select a target region from the <strong>Countries</strong> generator in the
                    Dashboard sidebar to configure regional verification metadata.
                  </p>
                  <div className="p-3.5 bg-sky-50/80 border border-sky-200/80 rounded-xl space-y-2.5">
                    <div className="font-bold text-slate-900 text-xs">
                      Need Assistance or Technical Support?
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Chat live with an operator administrator or reach out directly on Telegram for
                      setup help and account access.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModal("support")}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1565c0] hover:bg-[#1976d2] text-white font-bold rounded-xl transition-colors shadow-xs cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>Open Live Support Chat</span>
                    </button>
                    <a
                      href="https://t.me/kycc1"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold rounded-xl transition-colors shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Contact Support on Telegram</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  </div>
                </div>
              )}

              {activeModal === "pro" && (
                <div className="space-y-3.5">
                  <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#0f172a] via-[#1b2436] to-[#0f172a] border border-amber-400/35 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center">
                        <Crown className="w-5 h-5 text-amber-400 fill-amber-400/30" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold tracking-wide uppercase">
                          KYC DEEP CAM PRO
                        </div>
                        <div className="text-[10.5px] text-amber-300 font-semibold">
                          Enterprise License Active
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[9px] font-extrabold uppercase">
                      ACTIVE
                    </span>
                  </div>

                  <div className="space-y-2">
                    {[
                      "Unlimited Identity Hub Pipelines & Token Rotation",
                      "60 FPS Live Cam Encrypted Proxy Stream",
                      "Virtual Number OTP & SIM Rental Studio",
                      "Priority 24/7 Operator Support"
                    ].map((feat, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="text-[11px] font-semibold text-slate-700">{feat}</span>
                      </div>
                    ))}
                  </div>

                  <a
                    href="https://t.me/kycc1"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold rounded-xl transition-colors shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Upgrade or Contact Support on Telegram</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                </div>
              )}

              {activeModal === "license" && (
                <div className="space-y-3.5">
                  <p className="text-[11.5px] text-slate-600 leading-relaxed">
                    Enter your software activation license key below to unlock subscription access.
                    Keys support 3 Days, 7 Days, 1 Month, 3 Months, 6 Months, 1 Year, and Lifetime
                    plans.
                  </p>

                  {isAdminMasterUnlocked && (
                    <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-sky-900 flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-sky-600" />
                          <span>Admin Master Access Active</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-bold uppercase">
                          Full Software Unlocked
                        </span>
                      </div>
                      <p className="text-[10.5px] text-sky-800/90 font-medium">
                        Admin Panel and all software features are unlocked for your administrator session.
                      </p>
                      {onOpenAdminPanel && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveModal(null);
                            onOpenAdminPanel();
                          }}
                          className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
                        >
                          Open Admin Panel
                        </button>
                      )}
                    </div>
                  )}

                  {activeUserLicense && (() => {
                    const rem = formatLicenseRemaining(activeUserLicense.expiresAt, Date.now());
                    return (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Activated License</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9.5px] font-bold inline-flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            {activeUserLicense.durationLabel}
                          </span>
                        </div>
                        <div className="text-xs font-mono font-bold text-slate-900">
                          {activeUserLicense.keyString}
                        </div>
                        <div className="text-[10.5px] font-bold text-emerald-700">
                          Validity: {rem.text}
                        </div>
                      </div>
                    );
                  })()}

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = licenseKeyDraft.trim();
                      if (!clean || !onActivateUserLicense || isVerifyingLicense) return;
                      setIsVerifyingLicense(true);
                      try {
                        const res = await onActivateUserLicense(clean);
                        setLicenseVerifyResult(res);
                        if (res.ok) setLicenseKeyDraft("");
                      } finally {
                        setIsVerifyingLicense(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      value={licenseKeyDraft}
                      onChange={(e) => {
                        setLicenseKeyDraft(e.target.value.toUpperCase());
                        if (licenseVerifyResult) setLicenseVerifyResult(null);
                      }}
                      placeholder="Enter license key to activate..."
                      maxLength={80}
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 placeholder-slate-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!licenseKeyDraft.trim() || isVerifyingLicense}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{isVerifyingLicense ? "Activating..." : "Activate License Key"}</span>
                    </button>
                  </form>

                  {licenseVerifyResult && (
                    <div
                      className={`p-2.5 rounded-xl border text-[11px] font-bold ${
                        licenseVerifyResult.ok
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-red-50 border-red-200 text-red-700"
                      }`}
                    >
                      {licenseVerifyResult.message}
                    </div>
                  )}
                </div>
              )}

              {activeModal === "drive" && onConnectDrive && onDriveTokenExpired && onBuildDriveBackupPayload && onRestoreDriveBackupPayload && (
                <GoogleDriveCloudPanel
                  driveAccessToken={driveAccessToken}
                  isConnectingDrive={isConnectingDrive}
                  onConnectDrive={onConnectDrive}
                  onTokenExpired={onDriveTokenExpired}
                  onBuildBackupPayload={onBuildDriveBackupPayload}
                  onRestoreBackupPayload={onRestoreDriveBackupPayload}
                />
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
