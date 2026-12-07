/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from "react";
import {
  Camera,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Webcam,
  IdCard,
  Search,
  ChevronDown,
  Globe,
  Files,
  Facebook,
  Instagram,
  Wrench,
  Tag,
  Bot,
  Palette,
  Gem,
  Settings,
  Music,
  Sliders,
  CheckCircle,
  Play,
  RotateCw,
  RefreshCw,
  FolderOpen,
  SlidersHorizontal,
  Plus,
  Trash2,
  Tv,
  Check,
  SearchCode,
  ShieldCheck,
  AlertCircle,
  Upload,
  LayoutDashboard,
  Menu,
  X,
  LayoutGrid
} from "lucide-react";
import { useDeviceMode } from "./hooks/useDeviceMode";
import { countries, Country } from "./countries";
import DashboardView from "./components/DashboardView";
import LoginPage, { LastAuthHint, LoginAuthMethod } from "./components/LoginPage";
import AccountMenu from "./components/AccountMenu";
import AdminAccessModal, { ADMIN_MASTER_DIGEST, sha256Hex } from "./components/AdminAccessModal";
import AdminPanel, {
  AdminAnnouncement,
  SystemControlSettings,
  SupportMessage,
  ManagedUserRecord,
  DailyVisitorStat
} from "./components/AdminPanel";
import SubscriptionPlansView from "./components/SubscriptionPlansView";
import CryptoGatewayView from "./components/CryptoGatewayView";
import GlobalGmailView from "./components/GlobalGmailView";
import SmsHubView from "./components/SmsHubView";
import PremiumLockModal, { MAIN_SOFTWARE_LOGO_URL } from "./components/PremiumLockModal";
import GlobalTranslator from "./components/GlobalTranslator";
import {
  CRYPTO_WALLETS,
  SUBSCRIPTION_PLANS,
  LICENSE_DURATIONS,
  CryptoCurrencyId,
  CryptoWalletOption,
  SubscriptionPlanOption,
  CryptoOrderRecord,
  LicenseDurationId,
  LicenseKeyRecord,
  generateLicenseKeyCode,
  mergeCryptoWallets,
  sanitizeLicenseDocId
} from "./data/cryptoWallets";
import {
  ActiveRental,
  ActiveSmsOrder,
  DEFAULT_SMS_ADMIN_CONFIG,
  DepositRecord,
  PersistedSmsState,
  PoolQuality,
  SMS_COUNTRIES_CATALOG,
  SMS_MAX_RECHARGE_USD,
  SMS_MIN_RECHARGE_USD,
  SMS_RENTAL_PACKAGES,
  SMS_SERVICES_CATALOG,
  SmsAdminConfig,
  SmsNumberOrder,
  SmsRechargeRequest,
  createDefaultSmsState,
  formatServiceSmsText,
  generateSmsApiKey,
  generateSmsOtpCode,
  generateSmsVirtualNumber
} from "./data/smsAdminTypes";
import {
  GTW_STORAGE_KEY,
  GtwState,
  generateDeliveredGmailCredentials,
  generateGtwActivationCode,
  loadInitialGtwState
} from "./data/gtwAdminTypes";
import { FaceProfileRecord } from "./data/faceAuth";
import {
  auth,
  db,
  gmailAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  testConnection,
  handleFirestoreError,
  OperationType,
  setDriveAccessToken,
  connectGoogleDriveWithPopup,
  type User
} from "./firebase";
import { KycDeepCamDriveBackupPayload } from "./services/googleDrive";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  where
} from "firebase/firestore";

interface DailyVisitRecord {
  dateKey: string;
  visitorKey: string;
  firstVisitedAt: string;
  lastVisitedAt: string;
}

function getLocalDateKey(dateObj: Date = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Official unified logo representing KYC DEEP CAM
function KycDeepCamLogo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center shrink-0 ${className}`}>
      <img
        src={MAIN_SOFTWARE_LOGO_URL}
        alt="KYC DEEP CAM Logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-center brightness-0"
      />
    </div>
  );
}

const AUTH_SESSION_STORAGE_KEY = "kyc_deep_cam_auth_session_v1";
const LAST_AUTH_HINT_STORAGE_KEY = "kyc_deep_cam_last_auth_hint_v1";
const THREE_HOURS_SESSION_MS = 3 * 60 * 60 * 1000;

interface StoredAuthSession {
  email: string;
  displayName: string;
  method: LoginAuthMethod;
  loggedInAt: number;
  expiresAt: number;
}

function readLastAuthHint(): LastAuthHint | null {
  try {
    const raw = localStorage.getItem(LAST_AUTH_HINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.email === "string" && typeof parsed.method === "string") {
      return parsed as LastAuthHint;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeLastAuthHint(hint: LastAuthHint | null): void {
  try {
    if (!hint) {
      localStorage.removeItem(LAST_AUTH_HINT_STORAGE_KEY);
    } else {
      localStorage.setItem(LAST_AUTH_HINT_STORAGE_KEY, JSON.stringify(hint));
    }
  } catch {
    // ignore storage errors
  }
}

function readActiveStoredAuthSession(): StoredAuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (
      !parsed ||
      typeof parsed.email !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      writeLastAuthHint({
        email: parsed.email,
        method: (parsed.method as LoginAuthMethod) || "gmail",
        expiredReason: true,
      });
      return null;
    }
    return {
      email: parsed.email,
      displayName: parsed.displayName || parsed.email.split("@")[0] || "Operator",
      method: (parsed.method as LoginAuthMethod) || "gmail",
      loggedInAt: typeof parsed.loggedInAt === "number" ? parsed.loggedInAt : Date.now(),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

function saveNewStoredAuthSession(identity: {
  email: string;
  displayName: string;
  method: LoginAuthMethod;
}): StoredAuthSession {
  const now = Date.now();
  const next: StoredAuthSession = {
    email: identity.email,
    displayName: identity.displayName || identity.email.split("@")[0] || "Operator",
    method: identity.method,
    loggedInAt: now,
    expiresAt: now + THREE_HOURS_SESSION_MS,
  };
  try {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  writeLastAuthHint({
    email: next.email,
    method: next.method,
    expiredReason: false,
  });
  return next;
}

export default function App() {
  // Navigation: Track active page
  // Pages: "dashboard" | "img-to-vid" | "global-gmail" | "gallery" | "cam-effect" | "live-cam" | "identity-hub"
  const [activePage, setActivePage] = useState<string>("dashboard");

  // Dual Mode: Auto-detected Android/Mobile vs PC/Web (with optional manual override in Settings)
  const {
    preference: deviceModePreference,
    setPreference: setDeviceModePreference,
    activeMode: activeDeviceMode,
    isMobileMode
  } = useDeviceMode();
  const [mobileGeneratorsOpen, setMobileGeneratorsOpen] = useState<boolean>(false);
  const [mobileMoreSheetOpen, setMobileMoreSheetOpen] = useState<boolean>(false);
  const [mobileLiveCamTab, setMobileLiveCamTab] = useState<"browser" | "phone">("browser");
  const [mobileIdentityPreviewDevice, setMobileIdentityPreviewDevice] = useState<boolean>(false);

  useEffect(() => {
    if (!isMobileMode) {
      setMobileGeneratorsOpen(false);
      setMobileMoreSheetOpen(false);
      setMobileLiveCamTab("browser");
      setMobileIdentityPreviewDevice(false);
    }
  }, [isMobileMode]);

  // Identity Hub states
  const [token, setToken] = useState<string>("4-8a4a-4460-9b66-8f6d9ebfbc7a");
  const [service, setService] = useState<string>("Tinder");
  const [previewImage, setPreviewImage] = useState<string>("");
  const [verificationProgress, setVerificationProgress] = useState<number>(0);
  const [verificationTimeRemaining, setVerificationTimeRemaining] = useState<number>(120);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [showCompletedDialog, setShowCompletedDialog] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const verificationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tokenClickCountRef = useRef<number>(0);
  const tokenClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const generateRandomToken = () => {
    const hex = (len: number) =>
      Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    const variant = ["8", "9", "a", "b"][Math.floor(Math.random() * 4)];
    return `${hex(1)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
  };

  const handleTokenBoxClick = () => {
    if (tokenClickTimerRef.current) {
      clearTimeout(tokenClickTimerRef.current);
    }
    tokenClickCountRef.current += 1;
    if (tokenClickCountRef.current >= 3) {
      tokenClickCountRef.current = 0;
      tokenClickTimerRef.current = null;
      setToken((prev) => {
        let next = generateRandomToken();
        while (next === prev) {
          next = generateRandomToken();
        }
        return next;
      });
      return;
    }
    tokenClickTimerRef.current = setTimeout(() => {
      tokenClickCountRef.current = 0;
      tokenClickTimerRef.current = null;
    }, 650);
  };

  // Firebase Auth and Cloud state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [operatorSession, setOperatorSession] = useState<{
    email: string;
    displayName: string;
    method?: LoginAuthMethod;
  } | null>(() => {
    const active = readActiveStoredAuthSession();
    return active
      ? { email: active.email, displayName: active.displayName, method: active.method }
      : null;
  });
  const [lastAuthHint, setLastAuthHint] = useState<LastAuthHint | null>(() => readLastAuthHint());
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [driveAccessToken, setDriveTokenState] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<{ message: string; type: "info" | "error" } | null>(null);
  const authNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justInitiatedLoginRef = useRef<boolean>(false);

  // Admin Access, Real-Time Announcements, Support & System Control state
  const [showAdminAccessModal, setShowAdminAccessModal] = useState<boolean>(false);
  const [showPremiumLockModal, setShowPremiumLockModal] = useState<boolean>(false);
  const [isAdminMode, setIsAdminMode] = useState<boolean>(false);
  const [isAdminMasterUnlocked, setIsAdminMasterUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("kyc_admin_master_session_v1") === "1";
    } catch {
      return false;
    }
  });

  const setAdminMasterSession = (unlocked: boolean) => {
    setIsAdminMasterUnlocked(unlocked);
    try {
      if (unlocked) {
        sessionStorage.setItem("kyc_admin_master_session_v1", "1");
      } else {
        sessionStorage.removeItem("kyc_admin_master_session_v1");
      }
    } catch {
      // ignore storage errors
    }
  };

  const readAnnIdsRef = useRef<Set<string>>(new Set());
  if (readAnnIdsRef.current.size === 0) {
    try {
      const savedRead = localStorage.getItem("kyc_deep_cam_read_ann_ids");
      if (savedRead) {
        const parsed = JSON.parse(savedRead);
        if (Array.isArray(parsed)) {
          parsed.forEach((id) => {
            if (typeof id === "string") readAnnIdsRef.current.add(id);
          });
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_announcements");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_support_messages");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [systemSettings, setSystemSettings] = useState<SystemControlSettings>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_system_settings");
      if (saved) {
        return {
          liveCapture: true,
          cpuMonitoring: true,
          autoBackup: true,
          userRegistration: true,
          sessionTimeoutMins: 180,
          maxConcurrentStreams: 8,
          ...JSON.parse(saved)
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      liveCapture: true,
      cpuMonitoring: true,
      autoBackup: true,
      userRegistration: true,
      sessionTimeoutMins: 180,
      maxConcurrentStreams: 8
    };
  });

  const [userStatuses, setUserStatuses] = useState<
    Record<string, { active?: boolean; role?: string }>
  >(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_user_statuses");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [cloudUserActive, setCloudUserActive] = useState<boolean>(true);

  const [cloudUsers, setCloudUsers] = useState<ManagedUserRecord[]>([]);
  const [hasLoadedCloudUsers, setHasLoadedCloudUsers] = useState<boolean>(false);
  const [cloudPresenceDocs, setCloudPresenceDocs] = useState<
    Array<{ id: string; userId: string; online: boolean; lastSeenAt: string }>
  >([]);
  const [presenceNow, setPresenceNow] = useState<number>(() => Date.now());
  const [localPresenceList, setLocalPresenceList] = useState<
    Array<{ tabId: string; userKey: string; lastSeenAt: number }>
  >([]);
  const [cloudLogs, setCloudLogs] = useState<
    Array<{ id: string; title: string; timeLabel: string; tag: string }>
  >([]);
  const [localDailyVisits, setLocalDailyVisits] = useState<DailyVisitRecord[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_daily_visits");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [cloudDailyVisits, setCloudDailyVisits] = useState<DailyVisitRecord[]>([]);
  const visitorIdRef = useRef<string>("");
  if (!visitorIdRef.current) {
    try {
      const existingVisitorId = localStorage.getItem("kyc_deep_cam_visitor_id");
      if (existingVisitorId && /^[a-zA-Z0-9_\-]{6,64}$/.test(existingVisitorId)) {
        visitorIdRef.current = existingVisitorId;
      } else {
        const freshVisitorId = `vis_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 8)}`;
        localStorage.setItem("kyc_deep_cam_visitor_id", freshVisitorId);
        visitorIdRef.current = freshVisitorId;
      }
    } catch {
      visitorIdRef.current = `vis_${Math.random().toString(36).slice(2, 10)}`;
    }
  }
  const tabSessionIdRef = useRef<string>("");
  if (!tabSessionIdRef.current) {
    try {
      const existingTabId = sessionStorage.getItem("kyc_deep_cam_tab_session_id");
      if (existingTabId && /^[a-zA-Z0-9_\-]{4,32}$/.test(existingTabId)) {
        tabSessionIdRef.current = existingTabId;
      } else {
        const freshId = Math.random().toString(36).slice(2, 10);
        sessionStorage.setItem("kyc_deep_cam_tab_session_id", freshId);
        tabSessionIdRef.current = freshId;
      }
    } catch {
      tabSessionIdRef.current = Math.random().toString(36).slice(2, 10);
    }
  }

  // Subscription Plans & Crypto Gateway real-time state
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanOption["id"]>("pro");
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<CryptoCurrencyId>("usdt-trc20");
  const [openSupportSignal, setOpenSupportSignal] = useState<number>(0);
  const [openLicenseSignal, setOpenLicenseSignal] = useState<number>(0);
  const [cryptoWallets, setCryptoWallets] = useState<CryptoWalletOption[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_crypto_wallets");
      if (saved) {
        return mergeCryptoWallets(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    }
    return mergeCryptoWallets(null);
  });
  const [cryptoOrders, setCryptoOrders] = useState<CryptoOrderRecord[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_crypto_orders");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const cryptoOrdersRef = useRef<CryptoOrderRecord[]>(cryptoOrders);
  cryptoOrdersRef.current = cryptoOrders;
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyRecord[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_license_keys");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const licenseKeysRef = useRef<LicenseKeyRecord[]>(licenseKeys);
  licenseKeysRef.current = licenseKeys;
  const [activeUserLicense, setActiveUserLicense] = useState<LicenseKeyRecord | null>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_active_user_license");
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [faceProfiles, setFaceProfiles] = useState<FaceProfileRecord[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_face_profiles");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [appLanguage, setAppLanguage] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("kyc_deep_cam_app_language");
      if (saved && typeof saved === "string" && saved !== "bn") return saved;
    } catch {
      // ignore storage errors
    }
    return "en";
  });

  // Admin-Controlled SMS Hub state (global locks, per-user wallets, recharge request queue)
  const [smsAdminConfig, setSmsAdminConfig] = useState<SmsAdminConfig>(() => {
    try {
      const saved = localStorage.getItem("kyc_sms_admin_config_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            ...DEFAULT_SMS_ADMIN_CONFIG,
            ...parsed,
            lockedServiceIds: Array.isArray(parsed.lockedServiceIds)
              ? parsed.lockedServiceIds
              : []
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SMS_ADMIN_CONFIG;
  });

  const [smsWalletsMap, setSmsWalletsMap] = useState<Record<string, PersistedSmsState>>(() => {
    const cleanUntouchedSeedWallet = (w: PersistedSmsState): PersistedSmsState => {
      const onlyFakeSeedDeposit =
        !w.deposits ||
        w.deposits.length === 0 ||
        (w.deposits.length === 1 && w.deposits[0]?.id === "dep-301");
      if (
        w.balance === 1.55 &&
        w.deposited === 120 &&
        w.ordersCount === 1435 &&
        onlyFakeSeedDeposit &&
        (!w.waitingOrders || w.waitingOrders.length === 0) &&
        (!w.rentals || w.rentals.length === 0)
      ) {
        return {
          ...w,
          balance: 0,
          deposited: 0,
          ordersCount: 0,
          historyOrders: [],
          deposits: []
        };
      }
      return w;
    };

    try {
      const saved = localStorage.getItem("kyc_sms_wallets_map_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          const normalized: Record<string, PersistedSmsState> = {};
          Object.entries(parsed as Record<string, PersistedSmsState>).forEach(([k, val]) => {
            if (val && typeof val === "object") {
              normalized[k] = cleanUntouchedSeedWallet(val);
            }
          });
          return normalized;
        }
      }
      // Migrate any legacy single-wallet state seamlessly
      const legacyRaw =
        localStorage.getItem("kyc_sms_hub_state_v2") ||
        localStorage.getItem("kyc_sms_hub_state_v1");
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw) as Partial<PersistedSmsState>;
        const base = createDefaultSmsState("default_operator", parsedLegacy.handle || "Operator");
        return {
          default_operator: cleanUntouchedSeedWallet({
            ...base,
            balance: typeof parsedLegacy.balance === "number" ? parsedLegacy.balance : base.balance,
            deposited:
              typeof parsedLegacy.deposited === "number" ? parsedLegacy.deposited : base.deposited,
            ordersCount:
              typeof parsedLegacy.ordersCount === "number"
                ? parsedLegacy.ordersCount
                : base.ordersCount,
            handle:
              typeof parsedLegacy.handle === "string" && parsedLegacy.handle.trim()
                ? parsedLegacy.handle
                : base.handle,
            apiKey:
              typeof parsedLegacy.apiKey === "string" && parsedLegacy.apiKey.trim()
                ? parsedLegacy.apiKey
                : base.apiKey,
            autoCopyOtp:
              typeof parsedLegacy.autoCopyOtp === "boolean"
                ? parsedLegacy.autoCopyOtp
                : base.autoCopyOtp,
            waitingOrders: Array.isArray(parsedLegacy.waitingOrders)
              ? parsedLegacy.waitingOrders
              : [],
            historyOrders: Array.isArray(parsedLegacy.historyOrders)
              ? parsedLegacy.historyOrders
              : base.historyOrders,
            rentals: Array.isArray(parsedLegacy.rentals) ? parsedLegacy.rentals : [],
            deposits: Array.isArray(parsedLegacy.deposits) ? parsedLegacy.deposits : base.deposits,
            tickets: Array.isArray(parsedLegacy.tickets) ? parsedLegacy.tickets : []
          })
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      default_operator: createDefaultSmsState("default_operator", "Operator")
    };
  });
  const smsWalletsMapRef = useRef<Record<string, PersistedSmsState>>(smsWalletsMap);
  smsWalletsMapRef.current = smsWalletsMap;

  const [smsRechargeRequests, setSmsRechargeRequests] = useState<SmsRechargeRequest[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_sms_recharge_requests_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const smsRechargeRequestsRef = useRef<SmsRechargeRequest[]>(smsRechargeRequests);
  smsRechargeRequestsRef.current = smsRechargeRequests;

  const [smsNumberOrders, setSmsNumberOrders] = useState<SmsNumberOrder[]>(() => {
    try {
      const saved = localStorage.getItem("kyc_sms_number_orders_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const smsNumberOrdersRef = useRef<SmsNumberOrder[]>(smsNumberOrders);
  smsNumberOrdersRef.current = smsNumberOrders;

  const [gtwState, setGtwState] = useState<GtwState>(() => loadInitialGtwState());
  const gtwStateRef = useRef<GtwState>(gtwState);
  gtwStateRef.current = gtwState;

  const [notificationReadTick, setNotificationReadTick] = useState(0);

  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const broadcastRealtime = (
    event:
      | { type: "ANNOUNCEMENTS"; payload: AdminAnnouncement[] }
      | { type: "SUPPORT_MESSAGES"; payload: SupportMessage[] }
      | { type: "SYSTEM_SETTINGS"; payload: SystemControlSettings }
      | { type: "CRYPTO_ORDERS"; payload: CryptoOrderRecord[] }
      | { type: "CRYPTO_WALLETS"; payload: CryptoWalletOption[] }
      | { type: "LICENSE_KEYS"; payload: LicenseKeyRecord[] }
      | { type: "LICENSE_KEY_REVOKED"; payload: string }
      | { type: "FACE_PROFILES"; payload: FaceProfileRecord[] }
      | { type: "DAILY_VISITS"; payload: DailyVisitRecord[] }
      | { type: "LOCAL_PRESENCE"; payload: Array<{ tabId: string; userKey: string; lastSeenAt: number }> }
      | { type: "APP_LANGUAGE"; payload: string }
      | { type: "USER_STATUSES"; payload: Record<string, { active?: boolean; role?: string }> }
      | { type: "SMS_ADMIN_CONFIG"; payload: SmsAdminConfig }
      | { type: "SMS_WALLETS_MAP"; payload: Record<string, PersistedSmsState> }
      | { type: "SMS_RECHARGE_REQUESTS"; payload: SmsRechargeRequest[] }
      | { type: "SMS_NUMBER_ORDERS"; payload: SmsNumberOrder[] }
      | { type: "GTW_STATE"; payload: GtwState }
  ) => {
    try {
      broadcastChannelRef.current?.postMessage(event);
    } catch {
      // ignore broadcast errors
    }
  };

  const persistUserStatuses = (
    next: Record<string, { active?: boolean; role?: string }>,
    broadcast = true
  ) => {
    setUserStatuses(next);
    try {
      localStorage.setItem("kyc_deep_cam_user_statuses", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "USER_STATUSES", payload: next });
    }
  };

  const persistAnnouncements = (next: AdminAnnouncement[], broadcast = true) => {
    setAnnouncements(next);
    try {
      localStorage.setItem("kyc_deep_cam_announcements", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "ANNOUNCEMENTS", payload: next });
    }
  };

  const persistSupportMessages = (next: SupportMessage[], broadcast = true) => {
    setSupportMessages(next);
    try {
      localStorage.setItem("kyc_deep_cam_support_messages", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "SUPPORT_MESSAGES", payload: next });
    }
  };

  const persistCryptoWallets = (next: CryptoWalletOption[], broadcast = true) => {
    setCryptoWallets(next);
    try {
      const addresses: Partial<Record<CryptoCurrencyId, string>> = {};
      const qrImages: Partial<Record<CryptoCurrencyId, string>> = {};
      next.forEach((w) => {
        addresses[w.id] = w.address;
        if (w.qrImageUrl) {
          qrImages[w.id] = w.qrImageUrl;
        }
      });
      localStorage.setItem(
        "kyc_deep_cam_crypto_wallets",
        JSON.stringify({ addresses, qrImages })
      );
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "CRYPTO_WALLETS", payload: next });
    }
  };

  const persistCryptoOrders = (next: CryptoOrderRecord[], broadcast = true) => {
    cryptoOrdersRef.current = next;
    setCryptoOrders(next);
    try {
      localStorage.setItem("kyc_deep_cam_crypto_orders", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "CRYPTO_ORDERS", payload: next });
    }
  };

  const persistLicenseKeys = (next: LicenseKeyRecord[], broadcast = true) => {
    licenseKeysRef.current = next;
    setLicenseKeys(next);
    try {
      localStorage.setItem("kyc_deep_cam_license_keys", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "LICENSE_KEYS", payload: next });
    }
  };

  const persistFaceProfiles = (next: FaceProfileRecord[], broadcast = true) => {
    setFaceProfiles(next);
    try {
      localStorage.setItem("kyc_deep_cam_face_profiles", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "FACE_PROFILES", payload: next });
    }
  };

  const handleChangeAppLanguage = (langCode: string) => {
    const clean = langCode || "en";
    setAppLanguage(clean);
    try {
      localStorage.setItem("kyc_deep_cam_app_language", clean);
    } catch {
      // ignore storage errors
    }
    broadcastRealtime({ type: "APP_LANGUAGE", payload: clean });
  };

  const persistSmsAdminConfig = (next: SmsAdminConfig, broadcast = true) => {
    setSmsAdminConfig(next);
    try {
      localStorage.setItem("kyc_sms_admin_config_v1", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "SMS_ADMIN_CONFIG", payload: next });
    }
  };

  const persistSmsWalletsMap = (next: Record<string, PersistedSmsState>, broadcast = true) => {
    smsWalletsMapRef.current = next;
    setSmsWalletsMap(next);
    try {
      localStorage.setItem("kyc_sms_wallets_map_v1", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "SMS_WALLETS_MAP", payload: next });
    }
  };

  const persistSmsRechargeRequests = (next: SmsRechargeRequest[], broadcast = true) => {
    smsRechargeRequestsRef.current = next;
    setSmsRechargeRequests(next);
    try {
      localStorage.setItem("kyc_sms_recharge_requests_v1", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "SMS_RECHARGE_REQUESTS", payload: next });
    }
  };

  const persistSmsNumberOrders = (next: SmsNumberOrder[], broadcast = true) => {
    smsNumberOrdersRef.current = next;
    setSmsNumberOrders(next);
    try {
      localStorage.setItem("kyc_sms_number_orders_v1", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    if (broadcast) {
      broadcastRealtime({ type: "SMS_NUMBER_ORDERS", payload: next });
    }
  };

  const persistReadIds = () => {
    try {
      localStorage.setItem(
        "kyc_deep_cam_read_ann_ids",
        JSON.stringify(Array.from(readAnnIdsRef.current))
      );
    } catch {
      // ignore storage errors
    }
  };

  const isVerifiedFirebaseAdmin = Boolean(
    firebaseUser?.emailVerified && firebaseUser.email === "samrebel513@gmail.com"
  );

  const handlePublishAnnouncement = (title: string, message: string) => {
    const now = new Date();
    const newItem: AdminAnnouncement = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 100),
      message: message.slice(0, 350),
      createdAt: now.toISOString(),
      timeLabel: now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      }),
      unread: true
    };
    persistAnnouncements([newItem, ...announcements]);

    if (auth.currentUser) {
      if (isVerifiedFirebaseAdmin) {
        setDoc(doc(db, "announcements", newItem.id), {
          title: newItem.title,
          message: newItem.message,
          authorId: auth.currentUser.uid.slice(0, 128),
          createdAt: newItem.createdAt.slice(0, 64)
        }).catch(() => {});
      }

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "admin_announcement",
        status: "published",
        targetUrl: `${newItem.title}: ${newItem.message}`.slice(0, 500),
        createdAt: newItem.createdAt.slice(0, 64)
      }).catch(() => {});
    }
  };

  const handleDeleteAnnouncement = (id: string) => {
    persistAnnouncements(announcements.filter((item) => item.id !== id));
    if (isVerifiedFirebaseAdmin && /^[a-zA-Z0-9_\-]+$/.test(id)) {
      deleteDoc(doc(db, "announcements", id)).catch(() => {});
    }
  };

  const handleMarkAllNotificationsRead = () => {
    announcements.forEach((item) => readAnnIdsRef.current.add(item.id));
    smsNumberOrdersRef.current
      .filter((o) => o.status === "approved")
      .forEach((o) => readAnnIdsRef.current.add(`sms-deliv-${o.id}`));
    persistReadIds();
    setNotificationReadTick((t) => t + 1);
    persistAnnouncements(
      announcements.map((item) => ({ ...item, unread: false })),
      false
    );
  };

  const handleMarkNotificationRead = (id: string) => {
    readAnnIdsRef.current.add(id);
    persistReadIds();
    setNotificationReadTick((t) => t + 1);
    persistAnnouncements(
      announcements.map((item) => (item.id === id ? { ...item, unread: false } : item)),
      false
    );
  };

  const handleSendSupportMessage = (
    text: string,
    sender: "user" | "admin",
    targetUserId?: string
  ) => {
    const cleanText = text.trim().slice(0, 500);
    if (!cleanText) return;
    const now = new Date();
    const senderName =
      sender === "admin"
        ? "Admin Support"
        : (
            firebaseUser?.displayName ||
            operatorSession?.displayName ||
            "System Operator"
          ).slice(0, 100);
    const latestOperatorUid = [...supportMessages]
      .reverse()
      .find((m) => m.sender === "user" && m.userId)?.userId;
    const activeUserId = (
      sender === "admin"
        ? targetUserId || latestOperatorUid || firebaseUser?.uid || "local-operator"
        : firebaseUser?.uid ||
          operatorSession?.email?.replace(/[^a-zA-Z0-9_\-]/g, "_") ||
          "local-operator"
    ).slice(0, 128);

    const newMessage: SupportMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: activeUserId,
      sender,
      senderName,
      text: cleanText,
      createdAt: now.toISOString(),
      time: now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      })
    };

    persistSupportMessages([...supportMessages, newMessage]);

    if (auth.currentUser && (sender === "user" || isVerifiedFirebaseAdmin)) {
      const firestoreTargetUid =
        sender === "admin"
          ? (targetUserId || latestOperatorUid || auth.currentUser.uid).slice(0, 128)
          : auth.currentUser.uid;
      setDoc(doc(db, "supportMessages", newMessage.id), {
        userId: firestoreTargetUid,
        sender,
        senderName,
        text: cleanText,
        createdAt: newMessage.createdAt.slice(0, 64)
      }).catch(() => {});
    }
  };

  const handleSaveSystemSettings = (next: SystemControlSettings) => {
    const normalized: SystemControlSettings = {
      liveCapture: Boolean(next.liveCapture),
      cpuMonitoring: Boolean(next.cpuMonitoring),
      autoBackup: Boolean(next.autoBackup),
      userRegistration: Boolean(next.userRegistration),
      sessionTimeoutMins: Math.min(1440, Math.max(1, Number(next.sessionTimeoutMins) || 30)),
      maxConcurrentStreams: Math.min(100, Math.max(1, Number(next.maxConcurrentStreams) || 8))
    };
    setSystemSettings(normalized);
    try {
      localStorage.setItem("kyc_deep_cam_system_settings", JSON.stringify(normalized));
    } catch {
      // ignore storage errors
    }
    broadcastRealtime({ type: "SYSTEM_SETTINGS", payload: normalized });

    if (isVerifiedFirebaseAdmin && auth.currentUser) {
      const nowIso = new Date().toISOString().slice(0, 64);
      setDoc(doc(db, "systemConfig", "global"), {
        liveCapture: normalized.liveCapture,
        cpuMonitoring: normalized.cpuMonitoring,
        autoBackup: normalized.autoBackup,
        userRegistration: normalized.userRegistration,
        sessionTimeoutMins: normalized.sessionTimeoutMins,
        maxConcurrentStreams: normalized.maxConcurrentStreams,
        updatedAt: nowIso
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "system_config",
        status: "updated",
        targetUrl: `timeout:${normalized.sessionTimeoutMins}m • maxDevices:${normalized.maxConcurrentStreams}`.slice(
          0,
          500
        ),
        createdAt: nowIso
      }).catch(() => {});
    }
  };

  const handleToggleUserActive = (userId: string, nextActive: boolean) => {
    const nextMap = {
      ...userStatuses,
      [userId]: { ...(userStatuses[userId] || {}), active: nextActive }
    };
    persistUserStatuses(nextMap);
    setCloudUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, active: nextActive } : u))
    );
    if (isVerifiedFirebaseAdmin && /^[a-zA-Z0-9_\-]+$/.test(userId)) {
      updateDoc(doc(db, "users", userId), {
        active: nextActive,
        updatedAt: new Date().toISOString().slice(0, 64)
      }).catch(() => {});
    }
  };

  const handleChangeUserRole = (userId: string, nextRole: string) => {
    const cleanRole = nextRole.trim().slice(0, 40) || "Pro Plan";
    const nextMap = {
      ...userStatuses,
      [userId]: { ...(userStatuses[userId] || {}), role: cleanRole }
    };
    persistUserStatuses(nextMap);
    setCloudUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: cleanRole } : u))
    );
    if (isVerifiedFirebaseAdmin && /^[a-zA-Z0-9_\-]+$/.test(userId)) {
      updateDoc(doc(db, "users", userId), {
        role: cleanRole,
        updatedAt: new Date().toISOString().slice(0, 64)
      }).catch(() => {});
    }
  };

  const handleSaveCryptoWallets = (nextWallets: CryptoWalletOption[]) => {
    const addresses: Partial<Record<CryptoCurrencyId, string>> = {};
    const qrImages: Partial<Record<CryptoCurrencyId, string>> = {};
    nextWallets.forEach((w) => {
      addresses[w.id] = w.address;
      if (w.qrImageUrl) {
        qrImages[w.id] = w.qrImageUrl;
      }
    });
    const sanitized = mergeCryptoWallets({ addresses, qrImages });
    persistCryptoWallets(sanitized);

    if (isVerifiedFirebaseAdmin && auth.currentUser) {
      const nowIso = new Date().toISOString().slice(0, 64);
      const findAddr = (id: CryptoCurrencyId) =>
        (sanitized.find((w) => w.id === id)?.address || "").trim().slice(0, 160);
      const findQr = (id: CryptoCurrencyId) =>
        (sanitized.find((w) => w.id === id)?.qrImageUrl || "").slice(0, 40000);
      setDoc(doc(db, "cryptoWallets", "global"), {
        btc: findAddr("btc"),
        usdtErc20: findAddr("usdt-erc20"),
        usdtTrc20: findAddr("usdt-trc20"),
        sol: findAddr("sol"),
        usdcSol: findAddr("usdc-sol"),
        btcQr: findQr("btc"),
        usdtErc20Qr: findQr("usdt-erc20"),
        usdtTrc20Qr: findQr("usdt-trc20"),
        solQr: findQr("sol"),
        usdcSolQr: findQr("usdc-sol"),
        updatedAt: nowIso
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "wallets_updated",
        status: "synced",
        targetUrl: "Subscription crypto wallets & QR scanners updated".slice(0, 500),
        createdAt: nowIso
      }).catch(() => {});
    }
  };

  const handleSubmitCryptoOrder = (payload: {
    planId: SubscriptionPlanOption["id"];
    currencyId: CryptoCurrencyId;
    txid: string;
    deliveryContact: string;
    screenshotPreview?: string;
  }) => {
    const plan =
      SUBSCRIPTION_PLANS.find((p) => p.id === payload.planId) || SUBSCRIPTION_PLANS[0];
    const wallet =
      cryptoWallets.find((w) => w.id === payload.currencyId) ||
      cryptoWallets[2] ||
      CRYPTO_WALLETS[2];
    const now = new Date();
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const activeUserId = (
      firebaseUser?.uid ||
      operatorSession?.email?.replace(/[^a-zA-Z0-9_\-]/g, "_") ||
      "local-operator"
    ).slice(0, 128);

    const newOrder: CryptoOrderRecord = {
      id: orderId,
      userId: activeUserId,
      planId: plan.id,
      planName: plan.summaryTitle.slice(0, 80),
      amountUsd: plan.price,
      currencyId: wallet.id,
      currencyLabel: `${wallet.symbol} (${wallet.network})`.slice(0, 40),
      walletAddress: wallet.address.slice(0, 120),
      txid: payload.txid.trim().slice(0, 180),
      deliveryContact: payload.deliveryContact.trim().slice(0, 120),
      status: "verifying",
      screenshotPreview: payload.screenshotPreview,
      createdAt: now.toISOString(),
      timeLabel: now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      })
    };

    persistCryptoOrders([newOrder, ...cryptoOrders]);

    if (auth.currentUser) {
      setDoc(doc(db, "cryptoOrders", orderId), {
        userId: auth.currentUser.uid,
        planId: newOrder.planId,
        planName: newOrder.planName,
        amountUsd: newOrder.amountUsd,
        currencyId: newOrder.currencyId,
        currencyLabel: newOrder.currencyLabel,
        walletAddress: newOrder.walletAddress,
        txid: newOrder.txid,
        deliveryContact: newOrder.deliveryContact,
        status: "verifying",
        createdAt: newOrder.createdAt.slice(0, 64)
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "crypto_order",
        status: "verifying",
        targetUrl: `${newOrder.planName} • ${newOrder.currencyLabel} • ${newOrder.txid}`.slice(0, 500),
        createdAt: newOrder.createdAt.slice(0, 64)
      }).catch(() => {});
    }
  };

  const handleCreateLicenseKey = (
    rawKey: string,
    durationId: LicenseDurationId,
    targetOrderId?: string
  ) => {
    const dur = LICENSE_DURATIONS.find((d) => d.id === durationId) || LICENSE_DURATIONS[0];
    const cleanKey = sanitizeLicenseDocId(rawKey);
    if (!cleanKey) return;
    const now = new Date();
    const expiresAt =
      dur.days === null
        ? ""
        : new Date(now.getTime() + dur.days * 86400000).toISOString().slice(0, 64);
    const createdAt = now.toISOString().slice(0, 64);

    const record: LicenseKeyRecord = {
      id: cleanKey,
      keyString: cleanKey,
      durationId: dur.id,
      durationLabel: dur.badgeLabel,
      status: "active",
      createdAt,
      expiresAt
    };

    const next = [record, ...licenseKeys.filter((k) => k.id !== cleanKey)];
    persistLicenseKeys(next);

    // If assigned to an order (or auto-assigning a manual key to an approved order), deliver it directly to that order's box
    const resolvedOrderId = targetOrderId?.trim() || "";
    const targetOrder = resolvedOrderId
      ? cryptoOrders.find((o) => o.id === resolvedOrderId)
      : undefined;

    if (targetOrder) {
      const approvedTimestamp = (targetOrder.approvedAt || createdAt).slice(0, 64);
      const updatedOrders = cryptoOrders.map((o) =>
        o.id === targetOrder.id
          ? {
              ...o,
              status: "completed" as const,
              approvedAt: approvedTimestamp,
              licenseKey: record.keyString
            }
          : o
      );
      persistCryptoOrders(updatedOrders);

      if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(targetOrder.id)) {
        updateDoc(doc(db, "cryptoOrders", targetOrder.id), {
          status: "completed",
          approvedAt: approvedTimestamp,
          licenseKey: record.keyString
        }).catch(() => {});

        addDoc(collection(db, "verificationLogs"), {
          userId: auth.currentUser.uid,
          type: "crypto_order_key_delivered",
          status: "completed",
          targetUrl: `${targetOrder.planName} • ${record.keyString}`.slice(0, 500),
          createdAt
        }).catch(() => {});
      }
    }

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(cleanKey)) {
      setDoc(doc(db, "licenseKeys", cleanKey), {
        keyString: record.keyString,
        durationId: record.durationId,
        durationLabel: record.durationLabel,
        status: "active",
        createdAt: record.createdAt,
        expiresAt: record.expiresAt
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "license_created",
        status: "active",
        targetUrl: `${record.keyString} (${record.durationLabel})`.slice(0, 500),
        createdAt: record.createdAt
      }).catch(() => {});
    }
  };

  const handleDeleteLicenseKey = (id: string) => {
    persistLicenseKeys(licenseKeys.filter((k) => k.id !== id));
    broadcastRealtime({ type: "LICENSE_KEY_REVOKED", payload: id });
    if (activeUserLicense?.id === id) {
      setActiveUserLicense(null);
      try {
        localStorage.removeItem("kyc_deep_cam_active_user_license");
      } catch {
        // ignore
      }
    }
    if (isVerifiedFirebaseAdmin && /^[a-zA-Z0-9_\-]+$/.test(id)) {
      deleteDoc(doc(db, "licenseKeys", id)).catch(() => {});
    }
  };

  const isNonAdminSignedInUser = Boolean(
    firebaseUser?.email && firebaseUser.email.toLowerCase() !== "samrebel513@gmail.com"
  );

  const isAdminSessionEligible = Boolean(
    isVerifiedFirebaseAdmin ||
      firebaseUser?.email?.toLowerCase() === "samrebel513@gmail.com" ||
      operatorSession?.email?.toLowerCase() === "samrebel513@gmail.com" ||
      isAdminMasterUnlocked
  );

  const handleActivateUserLicenseKey = async (
    rawKey: string
  ): Promise<{ ok: boolean; message: string }> => {
    const trimmedRaw = rawKey.trim();
    const cleanKey = sanitizeLicenseDocId(rawKey);
    if (!cleanKey) {
      return { ok: false, message: "Please enter a valid license key." };
    }

    // Specific Admin Activation Code unlocks both Admin Panel & full software ONLY for Admin, never for normal users
    const adminDigest = await sha256Hex(trimmedRaw);
    if (adminDigest === ADMIN_MASTER_DIGEST) {
      if (isAdminSessionEligible && !isNonAdminSignedInUser) {
        setAdminMasterSession(true);
        return {
          ok: true,
          message: "Admin Activation Verified — Admin Panel & Full Software Unlocked!"
        };
      }
      return {
        ok: false,
        message: "License key not found. Please verify your key with support."
      };
    }

    let matched =
      licenseKeysRef.current.find((k) => sanitizeLicenseDocId(k.keyString) === cleanKey) || null;

    if (!matched) {
      try {
        const savedKeysRaw = localStorage.getItem("kyc_deep_cam_license_keys");
        if (savedKeysRaw) {
          const parsedKeys = JSON.parse(savedKeysRaw);
          if (Array.isArray(parsedKeys)) {
            const fromStorage = parsedKeys.find(
              (k: LicenseKeyRecord) =>
                k && typeof k.keyString === "string" && sanitizeLicenseDocId(k.keyString) === cleanKey
            );
            if (fromStorage) {
              matched = fromStorage;
              licenseKeysRef.current = parsedKeys;
              setLicenseKeys(parsedKeys);
            }
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    if (!matched && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(cleanKey)) {
      try {
        const snap = await getDoc(doc(db, "licenseKeys", cleanKey));
        if (snap.exists()) {
          const data = snap.data();
          matched = {
            id: snap.id,
            keyString: String(data.keyString || snap.id),
            durationId: (data.durationId as LicenseDurationId) || "3_days",
            durationLabel: String(data.durationLabel || "3 Days"),
            status:
              data.status === "expired" || data.status === "revoked" ? data.status : "active",
            createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
            expiresAt: typeof data.expiresAt === "string" ? data.expiresAt : "",
            activatedByUserId:
              typeof data.activatedByUserId === "string" ? data.activatedByUserId : undefined
          };
        }
      } catch {
        // ignore network/permission errors and check local cache
      }
    }

    if (!matched) {
      return {
        ok: false,
        message: "License key not found. Please verify your key with support."
      };
    }

    if (matched.status !== "active") {
      return { ok: false, message: "This license key is no longer active." };
    }

    if (matched.expiresAt && Date.parse(matched.expiresAt) <= Date.now()) {
      return { ok: false, message: "This license key has expired." };
    }

    if (
      matched.activatedByUserId &&
      auth.currentUser &&
      matched.activatedByUserId !== auth.currentUser.uid
    ) {
      return {
        ok: false,
        message: "This license key has already been activated on another account."
      };
    }

    const claimed: LicenseKeyRecord = {
      ...matched,
      activatedByUserId: auth.currentUser?.uid || matched.activatedByUserId
    };
    setActiveUserLicense(claimed);
    try {
      localStorage.setItem("kyc_deep_cam_active_user_license", JSON.stringify(claimed));
    } catch {
      // ignore storage errors
    }

    if (auth.currentUser && !matched.activatedByUserId && /^[a-zA-Z0-9_\-]+$/.test(matched.id)) {
      updateDoc(doc(db, "licenseKeys", matched.id), {
        activatedByUserId: auth.currentUser.uid
      }).catch(() => {});
    }

    return {
      ok: true,
      message: `License key activated! Plan duration: ${claimed.durationLabel}.`
    };
  };

  const handleApproveCryptoOrder = (
    orderId: string,
    customKey?: string,
    customDurationId?: LicenseDurationId
  ) => {
    const now = new Date();
    const nowIso = now.toISOString().slice(0, 64);
    const currentOrders = cryptoOrdersRef.current;
    const targetOrder = currentOrders.find((o) => o.id === orderId);
    const defaultDurationId: LicenseDurationId =
      targetOrder?.planId === "pro"
        ? "6_months"
        : targetOrder?.planId === "advanced"
          ? "1_year"
          : "lifetime";
    const resolvedDurId = customDurationId || defaultDurationId;
    const dur = LICENSE_DURATIONS.find((d) => d.id === resolvedDurId) || LICENSE_DURATIONS[0];
    const cleanKey = sanitizeLicenseDocId(customKey || generateLicenseKeyCode());
    const expiresAt =
      dur.days === null
        ? ""
        : new Date(now.getTime() + dur.days * 86400000).toISOString().slice(0, 64);

    let issuedKeyString = targetOrder?.licenseKey || "";
    if (cleanKey) {
      issuedKeyString = cleanKey;
      const record: LicenseKeyRecord = {
        id: cleanKey,
        keyString: cleanKey,
        durationId: dur.id,
        durationLabel: dur.badgeLabel,
        status: "active",
        createdAt: nowIso,
        expiresAt
      };
      persistLicenseKeys([record, ...licenseKeysRef.current.filter((k) => k.id !== cleanKey)]);

      if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(cleanKey)) {
        setDoc(doc(db, "licenseKeys", cleanKey), {
          keyString: record.keyString,
          durationId: record.durationId,
          durationLabel: record.durationLabel,
          status: "active",
          createdAt: record.createdAt,
          expiresAt: record.expiresAt
        }).catch(() => {});
      }
    }

    const updated = currentOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: "completed" as const,
            approvedAt: nowIso,
            licenseKey: issuedKeyString || o.licenseKey
          }
        : o
    );
    persistCryptoOrders(updated);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "cryptoOrders", orderId), {
        status: "completed",
        approvedAt: nowIso,
        ...(issuedKeyString ? { licenseKey: issuedKeyString } : {})
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "crypto_order_approved",
        status: "completed",
        targetUrl: `${targetOrder?.planName || "Subscription"} • ${issuedKeyString || "Activation Code Issued"}`.slice(
          0,
          500
        ),
        createdAt: nowIso
      }).catch(() => {});
    }
  };

  const handleDeclineCryptoOrder = (orderId: string) => {
    const targetOrder = cryptoOrders.find((o) => o.id === orderId);
    const updated = cryptoOrders.map((o) =>
      o.id === orderId ? { ...o, status: "declined" as const } : o
    );
    persistCryptoOrders(updated);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "cryptoOrders", orderId), {
        status: "declined"
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "crypto_order_declined",
        status: "declined",
        targetUrl: `${targetOrder?.planName || "Subscription"} • ${targetOrder?.txid || orderId}`.slice(
          0,
          500
        ),
        createdAt: new Date().toISOString().slice(0, 64)
      }).catch(() => {});
    }
  };

  // --- Admin-Only SMS Hub Controls & Recharge Approval ---
  const syncSmsWalletDocAsAdmin = (wallet: PersistedSmsState) => {
    if (!isVerifiedFirebaseAdmin || !auth.currentUser) return;
    if (!/^[a-zA-Z0-9_\-]+$/.test(wallet.userId)) return;
    setDoc(doc(db, "smsWallets", wallet.userId), {
      userId: wallet.userId.slice(0, 128),
      displayName: (wallet.displayName || "Operator").slice(0, 100),
      balance: Math.max(0, Math.min(100000, Number(wallet.balance) || 0)),
      deposited: Math.max(0, Math.min(1000000, Number(wallet.deposited) || 0)),
      ordersCount: Math.max(0, Number(wallet.ordersCount) || 0),
      isLocked: Boolean(wallet.isLocked),
      handle: (wallet.handle || "QWE11223311").slice(0, 80),
      apiKey: (wallet.apiKey || "smsp_live_default").slice(0, 80),
      autoCopyOtp: Boolean(wallet.autoCopyOtp),
      updatedAt: (wallet.updatedAt || new Date().toISOString()).slice(0, 64)
    }).catch(() => {});
  };

  const handleSaveSmsAdminConfig = (next: SmsAdminConfig) => {
    if (!isAdminMasterUnlocked) return;
    const normalized: SmsAdminConfig = {
      smsHubLocked: Boolean(next.smsHubLocked),
      buyNumberLocked: Boolean(next.buyNumberLocked),
      rentNumberLocked: Boolean(next.rentNumberLocked),
      rechargeEnabled: Boolean(next.rechargeEnabled),
      lockedServiceIds: Array.isArray(next.lockedServiceIds)
        ? next.lockedServiceIds.filter((s) => typeof s === "string").slice(0, 30)
        : [],
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsAdminConfig(normalized);

    if (isVerifiedFirebaseAdmin && auth.currentUser) {
      setDoc(doc(db, "smsConfig", "global"), normalized).catch(() => {});
    }
  };

  const getOrCreateWalletEntry = (targetUserId: string): PersistedSmsState => {
    const existing = smsWalletsMapRef.current[targetUserId];
    if (existing) return existing;
    const matchedCloud = cloudUsers.find((u) => u.id === targetUserId);
    const label = matchedCloud?.name || (targetUserId === "default_operator" ? "QWE11223311" : targetUserId);
    return createDefaultSmsState(targetUserId, label);
  };

  const handleAdminRechargeSmsWallet = (
    targetUserId: string,
    amountDelta: number,
    note = "Admin Recharge"
  ) => {
    if (!isAdminMasterUnlocked) return;
    const cleanAmt = Number(amountDelta);
    if (!Number.isFinite(cleanAmt) || cleanAmt <= 0 || cleanAmt > 50000) return;

    const current = getOrCreateWalletEntry(targetUserId);
    const nowIso = new Date().toISOString().slice(0, 64);
    const dep: DepositRecord = {
      id: `adm-dep-${Date.now().toString(36)}`,
      amount: Number(cleanAmt.toFixed(2)),
      method: note.slice(0, 60),
      txRef: `ADM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      createdAt: Date.now()
    };
    const updatedWallet: PersistedSmsState = {
      ...current,
      balance: Number((current.balance + cleanAmt).toFixed(2)),
      deposited: Number((current.deposited + cleanAmt).toFixed(2)),
      deposits: [dep, ...current.deposits].slice(0, 60),
      updatedAt: nowIso
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);
  };

  const handleAdminSetSmsBalance = (targetUserId: string, exactBalance: number) => {
    if (!isAdminMasterUnlocked) return;
    const cleanVal = Number(exactBalance);
    if (!Number.isFinite(cleanVal) || cleanVal < 0 || cleanVal > 100000) return;
    const current = getOrCreateWalletEntry(targetUserId);
    const updatedWallet: PersistedSmsState = {
      ...current,
      balance: Number(cleanVal.toFixed(2)),
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);
  };

  const handleAdminToggleSmsUserLock = (targetUserId: string, nextLocked: boolean) => {
    if (!isAdminMasterUnlocked) return;
    const current = getOrCreateWalletEntry(targetUserId);
    const updatedWallet: PersistedSmsState = {
      ...current,
      isLocked: Boolean(nextLocked),
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);
  };

  const handleAdminRegenerateSmsApiKey = (targetUserId: string) => {
    if (!isAdminMasterUnlocked) return;
    const current = getOrCreateWalletEntry(targetUserId);
    const updatedWallet: PersistedSmsState = {
      ...current,
      apiKey: generateSmsApiKey(),
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);
  };

  const handleAdminGrantSmsNumber = (
    targetUserId: string,
    serviceId: string,
    countryCode: string
  ) => {
    if (!isAdminMasterUnlocked) return;
    const srv =
      SMS_SERVICES_CATALOG.find((s) => s.id === serviceId) || SMS_SERVICES_CATALOG[0];
    const ctry =
      SMS_COUNTRIES_CATALOG.find((c) => c.code === countryCode) || SMS_COUNTRIES_CATALOG[0];
    const orderId = `adm-ord-${Math.floor(1000 + Math.random() * 8999)}`;
    const newOrder: ActiveSmsOrder = {
      id: orderId,
      serviceId: srv.id,
      serviceName: srv.name,
      countryCode: ctry.code,
      countryName: ctry.name,
      countryFlag: ctry.flag,
      phoneNumber: generateSmsVirtualNumber(ctry.dial),
      price: 0,
      pool: "high",
      status: "waiting",
      smsCount: 0,
      grantedByAdmin: true,
      createdAt: Date.now(),
      expiresAt: Date.now() + 20 * 60 * 1000
    };
    const current = getOrCreateWalletEntry(targetUserId);
    const updatedWallet: PersistedSmsState = {
      ...current,
      ordersCount: current.ordersCount + 1,
      waitingOrders: [newOrder, ...current.waitingOrders],
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);

    window.setTimeout(() => {
      const latestMap = smsWalletsMapRef.current;
      const latestWallet = latestMap[targetUserId];
      if (!latestWallet) return;
      const stillWaiting = latestWallet.waitingOrders.some(
        (o) => o.id === orderId && o.status === "waiting"
      );
      if (!stillWaiting) return;
      const otp = generateSmsOtpCode();
      const body = formatServiceSmsText(srv.name, otp);
      const withOtp: PersistedSmsState = {
        ...latestWallet,
        waitingOrders: latestWallet.waitingOrders.map((o) =>
          o.id === orderId && o.status === "waiting"
            ? { ...o, status: "received", otpCode: otp, smsBody: body, smsCount: 1 }
            : o
        ),
        updatedAt: new Date().toISOString().slice(0, 64)
      };
      persistSmsWalletsMap({
        ...latestMap,
        [targetUserId]: withOtp
      });
    }, 2200);
  };

  const handleAdminGrantSmsRental = (
    targetUserId: string,
    pkgId: string,
    countryCode: string
  ) => {
    if (!isAdminMasterUnlocked) return;
    const pkg =
      SMS_RENTAL_PACKAGES.find((p) => p.id === pkgId) || SMS_RENTAL_PACKAGES[0];
    const ctry =
      SMS_COUNTRIES_CATALOG.find((c) => c.code === countryCode) || SMS_COUNTRIES_CATALOG[0];
    const otp = generateSmsOtpCode();
    const rental: ActiveRental = {
      id: `adm-sim-${Math.floor(1000 + Math.random() * 8999)}`,
      countryCode: ctry.code,
      countryFlag: ctry.flag,
      countryName: ctry.name,
      phoneNumber: generateSmsVirtualNumber(ctry.dial),
      mode: "dedicated",
      days: pkg.days,
      price: 0,
      grantedByAdmin: true,
      createdAt: Date.now(),
      expiresAt: Date.now() + pkg.days * 86400000,
      messages: [
        {
          id: `rsms-${Date.now()}`,
          sender: "Admin Provisioning",
          text: `Admin granted ${pkg.days}-day SIM ${ctry.dial}. Activation PIN: ${otp}.`,
          otp,
          receivedAt: Date.now()
        }
      ]
    };
    const current = getOrCreateWalletEntry(targetUserId);
    const updatedWallet: PersistedSmsState = {
      ...current,
      ordersCount: current.ordersCount + 1,
      rentals: [rental, ...current.rentals],
      updatedAt: new Date().toISOString().slice(0, 64)
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);
  };

  const handleAdminApproveRecharge = (requestId: string) => {
    if (!isAdminMasterUnlocked) return;
    const req = smsRechargeRequestsRef.current.find((r) => r.id === requestId);
    if (!req || req.status !== "pending") return;

    const nowIso = new Date().toISOString().slice(0, 64);
    const activationCode = req.activationCode || generateLicenseKeyCode().replace(/^KDC-/, "SMS-");
    const nextRequests = smsRechargeRequestsRef.current.map((r) =>
      r.id === requestId
        ? {
            ...r,
            status: "approved" as const,
            resolvedAt: nowIso,
            activationCode,
            adminNote: `Approved • Code: ${activationCode}`
          }
        : r
    );
    persistSmsRechargeRequests(nextRequests);

    const current = getOrCreateWalletEntry(req.userId);
    const dep: DepositRecord = {
      id: `dep-${Date.now().toString(36)}`,
      amount: Number(req.amountUsd.toFixed(2)),
      method: req.method,
      txRef: req.txid,
      createdAt: Date.now()
    };
    const updatedWallet: PersistedSmsState = {
      ...current,
      balance: Number((current.balance + req.amountUsd).toFixed(2)),
      deposited: Number((current.deposited + req.amountUsd).toFixed(2)),
      deposits: [dep, ...current.deposits].slice(0, 60),
      updatedAt: nowIso
    };
    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [req.userId]: updatedWallet
    });
    syncSmsWalletDocAsAdmin(updatedWallet);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(requestId)) {
      updateDoc(doc(db, "smsRechargeRequests", requestId), {
        status: "approved",
        resolvedAt: nowIso,
        activationCode,
        adminNote: `Approved • Code: ${activationCode}`
      }).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "sms_deposit_approved",
        status: "approved",
        targetUrl: `${req.userName} • +$${req.amountUsd.toFixed(2)} (${activationCode})`.slice(0, 500),
        createdAt: nowIso
      }).catch(() => {});
    }
  };

  const handleAdminDeclineRecharge = (requestId: string) => {
    if (!isAdminMasterUnlocked) return;
    const req = smsRechargeRequestsRef.current.find((r) => r.id === requestId);
    const nowIso = new Date().toISOString().slice(0, 64);
    const nextRequests = smsRechargeRequestsRef.current.map((r) =>
      r.id === requestId
        ? { ...r, status: "declined" as const, resolvedAt: nowIso, adminNote: "Declined by Admin" }
        : r
    );
    persistSmsRechargeRequests(nextRequests);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(requestId)) {
      updateDoc(doc(db, "smsRechargeRequests", requestId), {
        status: "declined",
        resolvedAt: nowIso,
        adminNote: "Declined by Admin"
      }).catch(() => {});

      if (req) {
        addDoc(collection(db, "verificationLogs"), {
          userId: auth.currentUser.uid,
          type: "sms_deposit_declined",
          status: "declined",
          targetUrl: `${req.userName} • $${req.amountUsd.toFixed(2)} (${req.method})`.slice(0, 500),
          createdAt: nowIso
        }).catch(() => {});
      }
    }
  };

  const handleAdminDeleteSmsRechargeRequest = (requestId: string) => {
    if (!isAdminMasterUnlocked) return;
    const nextRequests = smsRechargeRequestsRef.current.filter((r) => r.id !== requestId);
    persistSmsRechargeRequests(nextRequests);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(requestId)) {
      deleteDoc(doc(db, "smsRechargeRequests", requestId)).catch(() => {});
    }
  };

  const handleAdminClearSmsRechargeRequests = (mode: "all" | "resolved" = "resolved") => {
    if (!isAdminMasterUnlocked) return;
    const toRemove = smsRechargeRequestsRef.current.filter((r) =>
      mode === "all" ? true : r.status !== "pending"
    );
    const removeIds = new Set(toRemove.map((r) => r.id));
    const remaining = smsRechargeRequestsRef.current.filter((r) => !removeIds.has(r.id));
    persistSmsRechargeRequests(remaining);

    if (isVerifiedFirebaseAdmin && auth.currentUser) {
      toRemove.forEach((r) => {
        if (/^[a-zA-Z0-9_\-]+$/.test(r.id)) {
          deleteDoc(doc(db, "smsRechargeRequests", r.id)).catch(() => {});
        }
      });
    }
  };

  // Operator-safe SMS Hub state updater (blocks self-crediting, deposited inflation, and lock bypass)
  const handleOperatorUpdateSmsState = (
    targetUserId: string,
    defaultDisplay: string,
    updater: (prev: PersistedSmsState) => PersistedSmsState
  ) => {
    const current =
      smsWalletsMapRef.current[targetUserId] ||
      createDefaultSmsState(targetUserId, defaultDisplay);
    const candidate = updater(current);

    // Allow balance increases ONLY for valid cancellation refunds of orders present in current.waitingOrders
    const refundableMax = current.waitingOrders
      .filter((o) => !o.grantedByAdmin)
      .reduce((sum, o) => sum + (Number(o.price) || 0), 0);
    const maxAllowedBalance = Number((current.balance + refundableMax).toFixed(2));
    const safeBalance = Math.max(
      0,
      Math.min(maxAllowedBalance, Number(candidate.balance) || 0)
    );

    const safeNext: PersistedSmsState = {
      ...candidate,
      userId: current.userId,
      balance: Number(safeBalance.toFixed(2)),
      deposited: current.deposited,
      isLocked: current.isLocked,
      updatedAt: new Date().toISOString().slice(0, 64)
    };

    persistSmsWalletsMap({
      ...smsWalletsMapRef.current,
      [targetUserId]: safeNext
    });

    if (
      auth.currentUser &&
      targetUserId === auth.currentUser.uid &&
      safeNext.balance <= current.balance
    ) {
      updateDoc(doc(db, "smsWallets", auth.currentUser.uid), {
        balance: safeNext.balance,
        ordersCount: safeNext.ordersCount,
        handle: (safeNext.handle || "QWE11223311").slice(0, 80),
        apiKey: (safeNext.apiKey || "smsp_live_default").slice(0, 80),
        autoCopyOtp: Boolean(safeNext.autoCopyOtp),
        updatedAt: safeNext.updatedAt
      }).catch(() => {});
    }
  };

  const handleSubmitSmsRechargeRequest = (
    userId: string,
    userName: string,
    userEmail: string,
    amountUsd: number,
    method: string,
    txid: string,
    deliveryContact?: string,
    screenshotPreview?: string
  ) => {
    const cleanAmt = Math.max(
      SMS_MIN_RECHARGE_USD,
      Math.min(SMS_MAX_RECHARGE_USD, Number(amountUsd) || SMS_MIN_RECHARGE_USD)
    );
    const nowIso = new Date().toISOString().slice(0, 64);
    const reqId = `smsreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const record: SmsRechargeRequest = {
      id: reqId,
      userId: userId.slice(0, 128),
      userName: (userName || "System Operator").slice(0, 100),
      userEmail: (userEmail || "operator@kycdeepcam.local").slice(0, 120),
      amountUsd: Number(cleanAmt.toFixed(2)),
      method: (method || "Admin Top-Up").slice(0, 60),
      txid: (txid || "MANUAL").slice(0, 180),
      deliveryContact: deliveryContact ? deliveryContact.slice(0, 120) : undefined,
      screenshotPreview: screenshotPreview || undefined,
      status: "pending",
      createdAt: nowIso
    };
    persistSmsRechargeRequests([record, ...smsRechargeRequestsRef.current]);

    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(reqId)) {
      const firestorePayload: Record<string, unknown> = {
        userId: auth.currentUser.uid,
        userName: record.userName,
        userEmail: record.userEmail,
        amountUsd: record.amountUsd,
        method: record.method,
        txid: record.txid,
        status: "pending",
        createdAt: record.createdAt
      };
      if (record.deliveryContact) {
        firestorePayload.deliveryContact = record.deliveryContact;
      }
      setDoc(doc(db, "smsRechargeRequests", reqId), firestorePayload).catch(() => {});

      addDoc(collection(db, "verificationLogs"), {
        userId: auth.currentUser.uid,
        type: "sms_deposit_request",
        status: "pending",
        targetUrl: `${record.method} • $${record.amountUsd.toFixed(2)} • ${record.txid}`.slice(0, 500),
        createdAt: record.createdAt
      }).catch(() => {});
    }
  };

  const handleSubmitSmsNumberOrder = (
    userId: string,
    userName: string,
    userEmail: string,
    payload: {
      orderId?: string;
      serviceId: string;
      serviceName: string;
      countryCode: string;
      countryName: string;
      countryFlag: string;
      pool: PoolQuality;
      price: number;
      instantMode?: boolean;
      phoneNumber?: string;
      otpCode?: string;
      smsBody?: string;
    }
  ) => {
    const nowIso = new Date().toISOString().slice(0, 64);
    const rawId = payload.orderId?.trim() || "";
    const orderId =
      rawId && /^[a-zA-Z0-9_\-]+$/.test(rawId)
        ? rawId.slice(0, 120)
        : `smsord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanPrice = Number(
      Math.max(0.01, Math.min(5000, Number(payload.price) || 5.25)).toFixed(2)
    );
    const isInstantCompleted = Boolean(payload.instantMode && payload.phoneNumber?.trim());
    const cleanPhone = isInstantCompleted ? payload.phoneNumber!.trim().slice(0, 40) : undefined;
    const cleanOtp =
      isInstantCompleted && payload.otpCode?.trim()
        ? payload.otpCode.trim().slice(0, 40)
        : undefined;
    const cleanBody =
      isInstantCompleted && payload.smsBody?.trim()
        ? payload.smsBody.trim().slice(0, 300)
        : undefined;

    const record: SmsNumberOrder = {
      id: orderId,
      userId: (userId || "default_operator").slice(0, 128),
      userName: (userName || "System Operator").slice(0, 100),
      userEmail: (userEmail || "operator@kycdeepcam.local").slice(0, 120),
      serviceId: (payload.serviceId || "google").slice(0, 40),
      serviceName: (payload.serviceName || "Service").slice(0, 80),
      countryCode: (payload.countryCode || "US").slice(0, 10),
      countryName: (payload.countryName || "United States").slice(0, 60),
      countryFlag: (payload.countryFlag || "🇺🇸").slice(0, 16),
      pool:
        payload.pool === "high" || payload.pool === "budget" ? payload.pool : "balanced",
      price: cleanPrice,
      status: isInstantCompleted ? "completed" : "pending",
      ...(cleanPhone ? { phoneNumber: cleanPhone } : {}),
      ...(cleanOtp ? { otpCode: cleanOtp } : {}),
      ...(cleanBody ? { smsBody: cleanBody } : {}),
      createdAt: nowIso
    };
    persistSmsNumberOrders([record, ...smsNumberOrdersRef.current]);

    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      const firestorePayload: Record<string, unknown> = {
        userId: auth.currentUser.uid,
        userName: record.userName,
        userEmail: record.userEmail,
        serviceId: record.serviceId,
        serviceName: record.serviceName,
        countryCode: record.countryCode,
        countryName: record.countryName,
        countryFlag: record.countryFlag,
        pool: record.pool,
        price: record.price,
        status: record.status,
        createdAt: record.createdAt
      };
      if (cleanPhone) firestorePayload.phoneNumber = cleanPhone;
      if (cleanOtp) firestorePayload.otpCode = cleanOtp;
      if (cleanBody) firestorePayload.smsBody = cleanBody;

      setDoc(doc(db, "smsNumberOrders", orderId), firestorePayload).catch(() => {});
    }
  };

  const handleSyncSmsNumberOrderUpdate = (
    orderId: string,
    patch: { status?: "completed" | "cancelled"; otpCode?: string; smsBody?: string }
  ) => {
    const existingOrd = smsNumberOrdersRef.current.find((o) => o.id === orderId);
    if (!existingOrd || existingOrd.status !== "completed") return;

    const nextStatus = patch.status === "cancelled" ? "cancelled" : "completed";
    const nextOtp = patch.otpCode ? patch.otpCode.trim().slice(0, 40) : existingOrd.otpCode;
    const nextBody = patch.smsBody ? patch.smsBody.trim().slice(0, 300) : existingOrd.smsBody;

    const nextOrders = smsNumberOrdersRef.current.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: nextStatus as SmsNumberOrder["status"],
            ...(nextOtp ? { otpCode: nextOtp } : {}),
            ...(nextBody ? { smsBody: nextBody } : {})
          }
        : o
    );
    persistSmsNumberOrders(nextOrders);

    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      const fsPatch: Record<string, unknown> = { status: nextStatus };
      if (nextOtp) fsPatch.otpCode = nextOtp;
      if (nextBody) fsPatch.smsBody = nextBody;
      updateDoc(doc(db, "smsNumberOrders", orderId), fsPatch).catch(() => {});
    }
  };

  const handleUserDeleteSmsNumberOrder = (orderId: string) => {
    const existingOrd = smsNumberOrdersRef.current.find((o) => o.id === orderId);
    if (existingOrd && existingOrd.status !== "pending") {
      const nextOrders = smsNumberOrdersRef.current.map((o) =>
        o.id === orderId ? { ...o, hiddenByUser: true } : o
      );
      persistSmsNumberOrders(nextOrders);

      if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
        updateDoc(doc(db, "smsNumberOrders", orderId), { hiddenByUser: true }).catch(() => {});
      }
    }
  };

  const handleUserClearSmsOrderHistory = (targetUserId: string) => {
    const affectedIds: string[] = [];
    const nextOrders = smsNumberOrdersRef.current.map((o) => {
      if (o.userId === targetUserId && o.status !== "pending" && !o.hiddenByUser) {
        affectedIds.push(o.id);
        return { ...o, hiddenByUser: true };
      }
      return o;
    });
    if (affectedIds.length > 0) {
      persistSmsNumberOrders(nextOrders);
    }

    if (auth.currentUser && targetUserId === auth.currentUser.uid && affectedIds.length > 0) {
      affectedIds.forEach((id) => {
        if (/^[a-zA-Z0-9_\-]+$/.test(id)) {
          updateDoc(doc(db, "smsNumberOrders", id), { hiddenByUser: true }).catch(() => {});
        }
      });
    }
  };

  const handleAdminDeleteSmsNumberOrder = (orderId: string) => {
    if (!isAdminMasterUnlocked) return;
    const nextOrders = smsNumberOrdersRef.current.filter((o) => o.id !== orderId);
    persistSmsNumberOrders(nextOrders);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      deleteDoc(doc(db, "smsNumberOrders", orderId)).catch(() => {});
    }
  };

  const handleAdminClearSmsNumberOrders = (mode: "all" | "resolved") => {
    if (!isAdminMasterUnlocked) return;
    const current = smsNumberOrdersRef.current;
    const toDelete =
      mode === "all" ? current : current.filter((o) => o.status !== "pending");
    const remaining =
      mode === "all" ? [] : current.filter((o) => o.status === "pending");

    persistSmsNumberOrders(remaining);

    if (isVerifiedFirebaseAdmin && auth.currentUser && toDelete.length > 0) {
      const validIds = toDelete
        .map((o) => o.id)
        .filter((id) => /^[a-zA-Z0-9_\-]+$/.test(id));
      for (let i = 0; i < validIds.length; i += 400) {
        const chunk = validIds.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((id) => {
          batch.delete(doc(db, "smsNumberOrders", id));
        });
        batch.commit().catch(() => {});
      }
    }
  };

  const handleAdminApproveNumberOrder = (
    orderId: string,
    customPhoneNumber?: string,
    customOtpCode?: string
  ) => {
    if (!isAdminMasterUnlocked) return;
    const ord = smsNumberOrdersRef.current.find((o) => o.id === orderId);
    if (!ord || ord.status !== "pending") return;

    const ctry =
      SMS_COUNTRIES_CATALOG.find((c) => c.code === ord.countryCode) ||
      SMS_COUNTRIES_CATALOG[0];
    const phoneNumber = (
      customPhoneNumber?.trim() || generateSmsVirtualNumber(ctry.dial)
    ).slice(0, 40);
    const otpCode = (customOtpCode?.trim() || generateSmsOtpCode()).slice(0, 40);
    const smsBody = formatServiceSmsText(ord.serviceName, otpCode).slice(0, 300);
    const nowIso = new Date().toISOString().slice(0, 64);

    const nextOrders = smsNumberOrdersRef.current.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: "approved" as const,
            phoneNumber,
            otpCode,
            smsBody,
            resolvedAt: nowIso,
            adminNote: "Approved & Delivered by Admin"
          }
        : o
    );
    persistSmsNumberOrders(nextOrders);

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "smsNumberOrders", orderId), {
        status: "approved",
        phoneNumber,
        otpCode,
        smsBody,
        resolvedAt: nowIso,
        adminNote: "Approved & Delivered by Admin"
      }).catch(() => {});
    }
  };

  const handleAdminDeclineNumberOrder = (orderId: string) => {
    if (!isAdminMasterUnlocked) return;
    const ord = smsNumberOrdersRef.current.find((o) => o.id === orderId);
    if (!ord || ord.status !== "pending") return;

    const nowIso = new Date().toISOString().slice(0, 64);
    const nextOrders = smsNumberOrdersRef.current.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: "declined" as const,
            resolvedAt: nowIso,
            adminNote: "Declined & Refunded by Admin"
          }
        : o
    );
    persistSmsNumberOrders(nextOrders);

    // Refund order price back into the user's SMS wallet
    const currentWallet = getOrCreateWalletEntry(ord.userId);
    const refundAmt = Math.max(0, Number(ord.price) || 0);
    if (refundAmt > 0) {
      const updatedWallet: PersistedSmsState = {
        ...currentWallet,
        balance: Number((currentWallet.balance + refundAmt).toFixed(2)),
        updatedAt: nowIso
      };
      persistSmsWalletsMap({
        ...smsWalletsMapRef.current,
        [ord.userId]: updatedWallet
      });
      syncSmsWalletDocAsAdmin(updatedWallet);
    }

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "smsNumberOrders", orderId), {
        status: "declined",
        resolvedAt: nowIso,
        adminNote: "Declined & Refunded by Admin"
      }).catch(() => {});
    }
  };

  // Gmail Trade World State Persistence & Admin Handlers
  const persistGtwState = (next: GtwState) => {
    gtwStateRef.current = next;
    setGtwState(next);
    try {
      localStorage.setItem(GTW_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    broadcastRealtime({ type: "GTW_STATE", payload: next });
  };

  const handleUpdateGtwState = (updater: (prev: GtwState) => GtwState) => {
    const prev = gtwStateRef.current;
    const rawNext = updater(prev);
    const uid = auth.currentUser?.uid;

    const prevOrderIds = new Set(prev.orders.map((o) => o.id));
    const prevSubIds = new Set(prev.subscriptions.map((s) => s.id));
    const addedOrders = rawNext.orders.filter((o) => !prevOrderIds.has(o.id));
    const addedSubs = rawNext.subscriptions.filter((s) => !prevSubIds.has(s.id));

    const next: GtwState = uid
      ? {
          ...rawNext,
          orders: rawNext.orders.map((o) =>
            !prevOrderIds.has(o.id) && !o.userId ? { ...o, userId: uid } : o
          ),
          subscriptions: rawNext.subscriptions.map((s) =>
            !prevSubIds.has(s.id) && !s.userId ? { ...s, userId: uid } : s
          )
        }
      : rawNext;

    persistGtwState(next);

    if (uid) {
      addedOrders.forEach((ord) => {
        if (!/^[a-zA-Z0-9_\-]+$/.test(ord.id)) return;
        setDoc(doc(db, "gtwOrders", ord.id), {
          userId: uid.slice(0, 128),
          orderKind: "account",
          title: (ord.title || "Gmail Account Batch").slice(0, 120),
          qty: Math.max(1, Math.min(10000, Math.round(Number(ord.qty) || 5))),
          total: Math.max(0.01, Math.min(100000, Number(ord.total) || 1)),
          method: (ord.method || "Crypto Payment").slice(0, 80),
          txHash: (ord.txHash || "TX").slice(0, 180),
          buyer: (ord.buyer || "Buyer").slice(0, 120),
          status: "Pending Verification",
          date: (ord.date || new Date().toISOString()).slice(0, 64)
        }).catch(() => {});
      });

      addedSubs.forEach((sub) => {
        if (!/^[a-zA-Z0-9_\-]+$/.test(sub.id)) return;
        setDoc(doc(db, "gtwOrders", sub.id), {
          userId: uid.slice(0, 128),
          orderKind: "subscription",
          title: (sub.packageName || "Unlimited Pass").slice(0, 120),
          qty: 1,
          total: Math.max(0.01, Math.min(100000, Number(sub.pricePaid) || 49)),
          method: (sub.method || "Crypto Payment").slice(0, 80),
          txHash: (sub.txHash || "TX").slice(0, 180),
          buyer: (sub.buyer || "Subscriber").slice(0, 120),
          status: "Pending Verification",
          date: (sub.date || new Date().toISOString()).slice(0, 64)
        }).catch(() => {});
      });
    }
  };

  const handleAdminUpdateGtwState = (updater: (prev: GtwState) => GtwState) => {
    if (!isAdminMasterUnlocked) return;
    handleUpdateGtwState(updater);
  };

  const handleAdminApproveGtwOrder = (orderId: string, customCredentials?: string) => {
    if (!isAdminMasterUnlocked) return;
    const target = gtwStateRef.current.orders.find((o) => o.id === orderId);
    if (!target || target.status !== "Pending Verification") return;
    const deliveredCredentials = (
      customCredentials?.trim() || generateDeliveredGmailCredentials(target.title, target.qty)
    ).slice(0, 2500);
    const activationCode = target.activationCode || generateGtwActivationCode();
    const nowIso = new Date().toISOString().slice(0, 64);

    persistGtwState({
      ...gtwStateRef.current,
      listings: gtwStateRef.current.listings.map((l) =>
        l.title === target.title ? { ...l, stock: Math.max(0, l.stock - target.qty) } : l
      ),
      metrics: {
        ...gtwStateRef.current.metrics,
        accountsSold: gtwStateRef.current.metrics.accountsSold + target.qty
      },
      orders: gtwStateRef.current.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: "Delivered",
              activationCode,
              deliveredCredentials,
              resolvedAt: nowIso
            }
          : o
      )
    });

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "gtwOrders", orderId), {
        status: "Delivered",
        activationCode,
        deliveredCredentials,
        resolvedAt: nowIso
      }).catch(() => {});
    }
  };

  const handleAdminDeclineGtwOrder = (orderId: string) => {
    if (!isAdminMasterUnlocked) return;
    const nowIso = new Date().toISOString().slice(0, 64);
    persistGtwState({
      ...gtwStateRef.current,
      orders: gtwStateRef.current.orders.map((o) =>
        o.id === orderId ? { ...o, status: "Declined", resolvedAt: nowIso } : o
      )
    });

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(orderId)) {
      updateDoc(doc(db, "gtwOrders", orderId), {
        status: "Declined",
        resolvedAt: nowIso
      }).catch(() => {});
    }
  };

  const handleAdminApproveGtwSubscription = (subId: string) => {
    if (!isAdminMasterUnlocked) return;
    const target = gtwStateRef.current.subscriptions.find((s) => s.id === subId);
    const activationCode = target?.activationCode || generateGtwActivationCode();
    const nowIso = new Date().toISOString().slice(0, 64);
    persistGtwState({
      ...gtwStateRef.current,
      subscriptions: gtwStateRef.current.subscriptions.map((s) =>
        s.id === subId ? { ...s, status: "Active", activationCode, resolvedAt: nowIso } : s
      )
    });

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(subId)) {
      updateDoc(doc(db, "gtwOrders", subId), {
        status: "Active",
        activationCode,
        resolvedAt: nowIso
      }).catch(() => {});
    }
  };

  const handleAdminDeclineGtwSubscription = (subId: string) => {
    if (!isAdminMasterUnlocked) return;
    const nowIso = new Date().toISOString().slice(0, 64);
    persistGtwState({
      ...gtwStateRef.current,
      subscriptions: gtwStateRef.current.subscriptions.map((s) =>
        s.id === subId ? { ...s, status: "Declined", resolvedAt: nowIso } : s
      )
    });

    if (isVerifiedFirebaseAdmin && auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(subId)) {
      updateDoc(doc(db, "gtwOrders", subId), {
        status: "Declined",
        resolvedAt: nowIso
      }).catch(() => {});
    }
  };

  const handleEnrollFaceProfile = (profile: FaceProfileRecord) => {
    const uid = auth.currentUser?.uid;
    const finalProfile: FaceProfileRecord = {
      ...profile,
      userId: (uid || profile.userId).slice(0, 128),
      descriptor: profile.descriptor.slice(0, 1024),
      thumbnailDataUrl: (profile.thumbnailDataUrl || "").slice(0, 7800),
      displayName: profile.displayName.slice(0, 100),
      email: profile.email.slice(0, 120),
      enrolledAt: profile.enrolledAt.slice(0, 64),
      lastUnlockedAt: (profile.lastUnlockedAt || profile.enrolledAt).slice(0, 64),
    };
    const next = [finalProfile, ...faceProfiles.filter((f) => f.id !== finalProfile.id)];
    persistFaceProfiles(next);

    if (uid && /^[a-zA-Z0-9_\-]+$/.test(finalProfile.id)) {
      setDoc(doc(db, "faceProfiles", finalProfile.id), {
        userId: uid,
        displayName: finalProfile.displayName,
        email: finalProfile.email,
        descriptor: finalProfile.descriptor,
        thumbnailDataUrl: finalProfile.thumbnailDataUrl || "",
        livenessVerified: true,
        livenessStepsCompleted: 4,
        status: "active",
        enrolledAt: finalProfile.enrolledAt,
        lastUnlockedAt: finalProfile.lastUnlockedAt || finalProfile.enrolledAt,
      }).catch(() => {});
    }
  };

  const handleFaceUnlocked = (profile: FaceProfileRecord) => {
    const nowIso = new Date().toISOString().slice(0, 64);
    const next = faceProfiles.map((f) =>
      f.id === profile.id ? { ...f, lastUnlockedAt: nowIso } : f
    );
    persistFaceProfiles(next);
    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(profile.id)) {
      updateDoc(doc(db, "faceProfiles", profile.id), {
        lastUnlockedAt: nowIso,
      }).catch(() => {});
    }
  };

  const handleToggleFaceProfileStatus = (id: string) => {
    const target = faceProfiles.find((f) => f.id === id);
    if (!target) return;
    const nextStatus: "active" | "revoked" = target.status === "active" ? "revoked" : "active";
    const next = faceProfiles.map((f) =>
      f.id === id ? { ...f, status: nextStatus } : f
    );
    persistFaceProfiles(next);
    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(id)) {
      updateDoc(doc(db, "faceProfiles", id), {
        status: nextStatus,
      }).catch(() => {});
    }
  };

  const handleDeleteFaceProfile = (id: string) => {
    persistFaceProfiles(faceProfiles.filter((f) => f.id !== id));
    if (auth.currentUser && /^[a-zA-Z0-9_\-]+$/.test(id)) {
      deleteDoc(doc(db, "faceProfiles", id)).catch(() => {});
    }
  };

  const showAuthNotice = (message: string, type: "info" | "error" = "info", durationMs = 5000) => {
    if (authNoticeTimeoutRef.current) {
      clearTimeout(authNoticeTimeoutRef.current);
    }
    setAuthNotice({ message, type });
    authNoticeTimeoutRef.current = setTimeout(() => {
      setAuthNotice(null);
      authNoticeTimeoutRef.current = null;
    }, durationMs);
  };

  // Initialize Firebase & Auth listener
  useEffect(() => {
    let isMounted = true;
    testConnection().catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!isMounted) return;

      if (currentUser) {
        const existingSession = readActiveStoredAuthSession();
        const latestHint = readLastAuthHint();
        if (!existingSession && latestHint?.expiredReason && !justInitiatedLoginRef.current) {
          setLastAuthHint(latestHint);
          setOperatorSession(null);
          setFirebaseUser(null);
          setIsAuthReady(true);
          try {
            localStorage.removeItem("gtw_auth_session_v1");
          } catch {
            // ignore
          }
          signOut(auth).catch(() => {});
          return;
        }

        const providerId = currentUser.providerData?.[0]?.providerId || "";
        const inferredMethod: LoginAuthMethod =
          providerId === "google.com"
            ? "gmail"
            : providerId === "phone"
            ? "phone"
            : existingSession?.method || "email";
        const resolvedContact = currentUser.email || currentUser.phoneNumber || "";
        const fallbackDisplayName =
          currentUser.displayName ||
          (currentUser.email ? currentUser.email.split("@")[0] : "") ||
          currentUser.phoneNumber ||
          "Operator";

        if (!existingSession || justInitiatedLoginRef.current) {
          const fresh = saveNewStoredAuthSession({
            email: resolvedContact || "operator@kycdeepcam.local",
            displayName: fallbackDisplayName,
            method: inferredMethod,
          });
          setOperatorSession({
            email: fresh.email,
            displayName: fresh.displayName,
            method: fresh.method,
          });
          setLastAuthHint({ email: fresh.email, method: fresh.method, expiredReason: false });
          justInitiatedLoginRef.current = false;
        } else {
          setOperatorSession({
            email: existingSession.email,
            displayName: existingSession.displayName,
            method: existingSession.method,
          });
        }
      }

      setFirebaseUser(currentUser);
      setIsAuthReady(true);
      if (!currentUser) {
        setDriveAccessToken(null);
        setDriveTokenState(null);
      }
      if (currentUser?.email && currentUser.email.toLowerCase() !== "samrebel513@gmail.com") {
        setIsAdminMode(false);
        setAdminMasterSession(false);
      }
      if (currentUser) {
        setAuthNotice(null);
        try {
          const userDocRef = doc(db, "users", currentUser.uid);
          const existingSnap = await getDoc(userDocRef);
          if (!isMounted) return;
          let resolvedCountryCode = "US";
          if (existingSnap.exists()) {
            const data = existingSnap.data();
            if (typeof data.selectedCountryCode === "string" && data.selectedCountryCode) {
              const matched = countries.find((c) => c.code === data.selectedCountryCode);
              if (matched) {
                setSelectedCountry(matched);
                resolvedCountryCode = matched.code;
              }
            }
          }
          const fallbackDisplayName =
            currentUser.displayName ||
            (currentUser.email ? currentUser.email.split("@")[0] : "") ||
            currentUser.phoneNumber ||
            "Operator";
          const resolvedContact = currentUser.email || currentUser.phoneNumber || "";
          await setDoc(
            userDocRef,
            {
              displayName: fallbackDisplayName.slice(0, 100),
              email: resolvedContact.slice(0, 120),
              ...(currentUser.phoneNumber
                ? { phoneNumber: currentUser.phoneNumber.slice(0, 30) }
                : {}),
              photoURL: (currentUser.photoURL || "").slice(0, 500),
              selectedCountryCode: resolvedCountryCode.slice(0, 10),
              updatedAt: new Date().toISOString().slice(0, 64)
            },
            { merge: true }
          );
        } catch (err) {
          if ((err as { name?: string })?.name === "AbortError") {
            return;
          }
          console.warn("User profile sync notice:", err);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
      if (authNoticeTimeoutRef.current) {
        clearTimeout(authNoticeTimeoutRef.current);
      }
      if (tokenClickTimerRef.current) {
        clearTimeout(tokenClickTimerRef.current);
      }
      if (verificationIntervalRef.current) {
        clearInterval(verificationIntervalRef.current);
      }
    };
  }, []);

  // Cross-tab BroadcastChannel + localStorage real-time sync
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("kyc_deep_cam_realtime");
      broadcastChannelRef.current = channel;
      channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "ANNOUNCEMENTS" && Array.isArray(msg.payload)) {
          setAnnouncements(
            msg.payload.map((item: AdminAnnouncement) => ({
              ...item,
              unread: !readAnnIdsRef.current.has(item.id)
            }))
          );
        } else if (msg.type === "SUPPORT_MESSAGES" && Array.isArray(msg.payload)) {
          setSupportMessages(msg.payload);
        } else if (msg.type === "SYSTEM_SETTINGS" && msg.payload) {
          setSystemSettings(msg.payload);
        } else if (msg.type === "CRYPTO_ORDERS" && Array.isArray(msg.payload)) {
          setCryptoOrders(msg.payload);
        } else if (msg.type === "CRYPTO_WALLETS" && Array.isArray(msg.payload)) {
          setCryptoWallets(msg.payload);
        } else if (msg.type === "LICENSE_KEYS" && Array.isArray(msg.payload)) {
          licenseKeysRef.current = msg.payload;
          setLicenseKeys(msg.payload);
        } else if (msg.type === "FACE_PROFILES" && Array.isArray(msg.payload)) {
          setFaceProfiles(msg.payload);
        } else if (msg.type === "DAILY_VISITS" && Array.isArray(msg.payload)) {
          setLocalDailyVisits(msg.payload);
        } else if (msg.type === "LOCAL_PRESENCE" && Array.isArray(msg.payload)) {
          setLocalPresenceList(msg.payload);
        } else if (msg.type === "APP_LANGUAGE" && typeof msg.payload === "string") {
          setAppLanguage(msg.payload);
        } else if (msg.type === "USER_STATUSES" && msg.payload && typeof msg.payload === "object") {
          setUserStatuses(msg.payload);
        } else if (msg.type === "SMS_ADMIN_CONFIG" && msg.payload && typeof msg.payload === "object") {
          setSmsAdminConfig(msg.payload);
        } else if (msg.type === "SMS_WALLETS_MAP" && msg.payload && typeof msg.payload === "object") {
          smsWalletsMapRef.current = msg.payload;
          setSmsWalletsMap(msg.payload);
        } else if (msg.type === "SMS_RECHARGE_REQUESTS" && Array.isArray(msg.payload)) {
          smsRechargeRequestsRef.current = msg.payload;
          setSmsRechargeRequests(msg.payload);
        } else if (msg.type === "SMS_NUMBER_ORDERS" && Array.isArray(msg.payload)) {
          smsNumberOrdersRef.current = msg.payload;
          setSmsNumberOrders(msg.payload);
        } else if (msg.type === "GTW_STATE" && msg.payload && typeof msg.payload === "object") {
          gtwStateRef.current = msg.payload;
          setGtwState(msg.payload);
        } else if (msg.type === "LICENSE_KEY_REVOKED" && typeof msg.payload === "string") {
          setActiveUserLicense((prev) => {
            if (prev && prev.id === msg.payload) {
              try {
                localStorage.removeItem("kyc_deep_cam_active_user_license");
              } catch {
                // ignore
              }
              return null;
            }
            return prev;
          });
        }
      };
    }

    const handleStorageSync = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === "kyc_deep_cam_announcements") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setAnnouncements(
              parsed.map((item: AdminAnnouncement) => ({
                ...item,
                unread: !readAnnIdsRef.current.has(item.id)
              }))
            );
          }
        } else if (e.key === "kyc_deep_cam_support_messages") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setSupportMessages(parsed);
        } else if (e.key === "kyc_deep_cam_system_settings") {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") setSystemSettings(parsed);
        } else if (e.key === "kyc_deep_cam_crypto_orders") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setCryptoOrders(parsed);
        } else if (e.key === "kyc_deep_cam_crypto_wallets") {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") {
            setCryptoWallets(mergeCryptoWallets(parsed));
          }
        } else if (e.key === "kyc_deep_cam_license_keys") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            licenseKeysRef.current = parsed;
            setLicenseKeys(parsed);
          }
        } else if (e.key === "kyc_deep_cam_face_profiles") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setFaceProfiles(parsed);
        } else if (e.key === "kyc_deep_cam_daily_visits") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalDailyVisits(parsed);
        } else if (e.key === "kyc_deep_cam_app_language") {
          setAppLanguage(e.newValue);
        } else if (e.key === "kyc_deep_cam_user_statuses") {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") setUserStatuses(parsed);
        } else if (e.key === "kyc_sms_admin_config_v1") {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") setSmsAdminConfig(parsed);
        } else if (e.key === "kyc_sms_wallets_map_v1") {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") {
            smsWalletsMapRef.current = parsed;
            setSmsWalletsMap(parsed);
          }
        } else if (e.key === "kyc_sms_recharge_requests_v1") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            smsRechargeRequestsRef.current = parsed;
            setSmsRechargeRequests(parsed);
          }
        } else if (e.key === "kyc_sms_number_orders_v1") {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            smsNumberOrdersRef.current = parsed;
            setSmsNumberOrders(parsed);
          }
        } else if (e.key === GTW_STORAGE_KEY) {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object") {
            gtwStateRef.current = parsed;
            setGtwState(parsed);
          }
        }
      } catch {
        // ignore storage parse errors
      }
    };

    window.addEventListener("storage", handleStorageSync);
    return () => {
      window.removeEventListener("storage", handleStorageSync);
      channel?.close();
      broadcastChannelRef.current = null;
    };
  }, []);

  // Real-time Firestore onSnapshot listeners when Firebase user is authenticated
  useEffect(() => {
    if (!isAuthReady || !firebaseUser) return;

    const unsubAnnouncements = onSnapshot(
      query(collection(db, "announcements"), orderBy("createdAt", "desc")),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteList: AdminAnnouncement[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const created = typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString();
          return {
            id: docSnap.id,
            title: String(data.title || "KYC DEEP CAM"),
            message: String(data.message || ""),
            createdAt: created,
            timeLabel: new Date(created).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit"
            }),
            unread: !readAnnIdsRef.current.has(docSnap.id)
          };
        });
        persistAnnouncements(remoteList, false);
      },
      (err) => {
        console.warn("Announcements stream notice:", err);
      }
    );

    const supportQuery = isVerifiedFirebaseAdmin
      ? query(collection(db, "supportMessages"), orderBy("createdAt", "asc"))
      : query(collection(db, "supportMessages"), where("userId", "==", firebaseUser.uid));

    const unsubSupport = onSnapshot(
      supportQuery,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteMsgs: SupportMessage[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const created = typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString();
            return {
              id: docSnap.id,
              userId: typeof data.userId === "string" ? data.userId : undefined,
              sender: (data.sender === "admin" ? "admin" : "user") as "admin" | "user",
              senderName: typeof data.senderName === "string" ? data.senderName : undefined,
              text: String(data.text || ""),
              createdAt: created,
              time: new Date(created).toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit"
              })
            };
          })
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        persistSupportMessages(remoteMsgs, false);
      },
      (err) => {
        console.warn("Support stream notice:", err);
      }
    );

    const ordersQuery = isVerifiedFirebaseAdmin
      ? query(collection(db, "cryptoOrders"), orderBy("createdAt", "desc"))
      : query(collection(db, "cryptoOrders"), where("userId", "==", firebaseUser.uid));

    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteOrders: CryptoOrderRecord[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const created = typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString();
            const resolvedPlanId: CryptoOrderRecord["planId"] =
              data.planId === "pro" || data.planId === "advanced" || data.planId === "ultimate"
                ? data.planId
                : "pro";
            const resolvedStatus: CryptoOrderRecord["status"] =
              data.status === "completed" ||
              data.status === "approved" ||
              data.status === "declined" ||
              data.status === "verifying" ||
              data.status === "submitted" ||
              data.status === "placed"
                ? data.status
                : "verifying";
            return {
              id: docSnap.id,
              userId: String(data.userId || ""),
              planId: resolvedPlanId,
              planName: String(data.planName || "PRO PLAN"),
              amountUsd: typeof data.amountUsd === "number" ? data.amountUsd : 70,
              currencyId: (data.currencyId as CryptoCurrencyId) || "usdt-trc20",
              currencyLabel: String(data.currencyLabel || "USDT (TRC20)"),
              walletAddress: String(data.walletAddress || ""),
              txid: String(data.txid || ""),
              deliveryContact: String(data.deliveryContact || ""),
              status: resolvedStatus,
              approvedAt: typeof data.approvedAt === "string" ? data.approvedAt : undefined,
              licenseKey: typeof data.licenseKey === "string" ? data.licenseKey : undefined,
              createdAt: created,
              timeLabel: new Date(created).toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit"
              })
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        persistCryptoOrders(remoteOrders, false);
      },
      (err) => {
        console.warn("Orders stream notice:", err);
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, "systemConfig", "global"),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const nextConfig: SystemControlSettings = {
          liveCapture: typeof data.liveCapture === "boolean" ? data.liveCapture : true,
          cpuMonitoring: typeof data.cpuMonitoring === "boolean" ? data.cpuMonitoring : true,
          autoBackup: typeof data.autoBackup === "boolean" ? data.autoBackup : true,
          userRegistration: typeof data.userRegistration === "boolean" ? data.userRegistration : true,
          sessionTimeoutMins:
            typeof data.sessionTimeoutMins === "number" ? data.sessionTimeoutMins : 30,
          maxConcurrentStreams:
            typeof data.maxConcurrentStreams === "number" ? data.maxConcurrentStreams : 8
        };
        setSystemSettings(nextConfig);
        try {
          localStorage.setItem("kyc_deep_cam_system_settings", JSON.stringify(nextConfig));
        } catch {
          // ignore storage errors
        }
      },
      (err) => {
        console.warn("SystemConfig stream notice:", err);
      }
    );

    const unsubWallets = onSnapshot(
      doc(db, "cryptoWallets", "global"),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const merged = mergeCryptoWallets({
          addresses: {
            btc: typeof data.btc === "string" ? data.btc : undefined,
            "usdt-erc20": typeof data.usdtErc20 === "string" ? data.usdtErc20 : undefined,
            "usdt-trc20": typeof data.usdtTrc20 === "string" ? data.usdtTrc20 : undefined,
            sol: typeof data.sol === "string" ? data.sol : undefined,
            "usdc-sol": typeof data.usdcSol === "string" ? data.usdcSol : undefined
          },
          qrImages: {
            btc: typeof data.btcQr === "string" && data.btcQr ? data.btcQr : undefined,
            "usdt-erc20":
              typeof data.usdtErc20Qr === "string" && data.usdtErc20Qr
                ? data.usdtErc20Qr
                : undefined,
            "usdt-trc20":
              typeof data.usdtTrc20Qr === "string" && data.usdtTrc20Qr
                ? data.usdtTrc20Qr
                : undefined,
            sol: typeof data.solQr === "string" && data.solQr ? data.solQr : undefined,
            "usdc-sol":
              typeof data.usdcSolQr === "string" && data.usdcSolQr ? data.usdcSolQr : undefined
          }
        });
        persistCryptoWallets(merged, false);
      },
      (err) => {
        console.warn("CryptoWallets stream notice:", err);
      }
    );

    const unsubSelfProfile = onSnapshot(
      doc(db, "users", firebaseUser.uid),
      (docSnap) => {
        if (!docSnap.exists()) {
          setCloudUserActive(true);
          return;
        }
        const data = docSnap.data();
        setCloudUserActive(data.active !== false);
      },
      () => {}
    );

    const unsubOwnFaces = !isVerifiedFirebaseAdmin
      ? onSnapshot(
          query(collection(db, "faceProfiles"), where("userId", "==", firebaseUser.uid)),
          (snapshot) => {
            if (snapshot.empty && snapshot.metadata.fromCache) return;
            const remoteFaces: FaceProfileRecord[] = snapshot.docs
              .map((docSnap) => {
                const data = docSnap.data();
                const faceStatus: FaceProfileRecord["status"] =
                  data.status === "revoked" ? "revoked" : "active";
                return {
                  id: docSnap.id,
                  userId: String(data.userId || ""),
                  displayName: String(data.displayName || "Face ID Operator"),
                  email: String(data.email || ""),
                  descriptor: String(data.descriptor || ""),
                  thumbnailDataUrl:
                    typeof data.thumbnailDataUrl === "string" ? data.thumbnailDataUrl : "",
                  livenessVerified: data.livenessVerified === true,
                  livenessStepsCompleted:
                    typeof data.livenessStepsCompleted === "number" ? data.livenessStepsCompleted : 4,
                  status: faceStatus,
                  enrolledAt:
                    typeof data.enrolledAt === "string" ? data.enrolledAt : new Date().toISOString(),
                  lastUnlockedAt:
                    typeof data.lastUnlockedAt === "string" ? data.lastUnlockedAt : undefined
                };
              })
              .sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
            setFaceProfiles((prev) => {
              const localOnly = prev.filter(
                (p) => p.userId !== firebaseUser.uid && (!p.userId || p.userId.startsWith("local"))
              );
              const merged = [...remoteFaces, ...localOnly];
              try {
                localStorage.setItem("kyc_deep_cam_face_profiles", JSON.stringify(merged));
              } catch {
                // ignore
              }
              return merged;
            });
          },
          () => {}
        )
      : null;

    const unsubSmsConfig = onSnapshot(
      doc(db, "smsConfig", "global"),
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const nextSmsConfig: SmsAdminConfig = {
          smsHubLocked: data.smsHubLocked === true,
          buyNumberLocked: data.buyNumberLocked === true,
          rentNumberLocked: data.rentNumberLocked === true,
          rechargeEnabled: data.rechargeEnabled !== false,
          lockedServiceIds: Array.isArray(data.lockedServiceIds)
            ? data.lockedServiceIds.filter((s: unknown) => typeof s === "string")
            : [],
          updatedAt:
            typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString()
        };
        persistSmsAdminConfig(nextSmsConfig, false);
      },
      () => {}
    );

    const unsubSelfSmsWallet = onSnapshot(
      doc(db, "smsWallets", firebaseUser.uid),
      (docSnap) => {
        const isFromCache = docSnap.metadata.fromCache;
        if (!docSnap.exists()) {
          if (isFromCache) return;
          const seed = createDefaultSmsState(
            firebaseUser.uid,
            firebaseUser.displayName ||
              firebaseUser.email?.split("@")[0] ||
              "Operator"
          );
          setDoc(doc(db, "smsWallets", firebaseUser.uid), {
            userId: firebaseUser.uid.slice(0, 128),
            displayName: seed.displayName.slice(0, 100),
            balance: seed.balance,
            deposited: seed.deposited,
            ordersCount: seed.ordersCount,
            isLocked: false,
            handle: seed.handle.slice(0, 80),
            apiKey: seed.apiKey.slice(0, 80),
            autoCopyOtp: seed.autoCopyOtp,
            updatedAt: new Date().toISOString().slice(0, 64)
          }).catch(() => {});
          return;
        }
        const data = docSnap.data();
        const isUntouchedLegacyFirestoreSeed =
          data.balance === 1.55 && data.deposited === 120 && data.ordersCount === 1435;
        const existingLocal =
          smsWalletsMapRef.current[firebaseUser.uid] ||
          createDefaultSmsState(
            firebaseUser.uid,
            firebaseUser.displayName ||
              firebaseUser.email?.split("@")[0] ||
              "Operator"
          );
        const mergedWallet: PersistedSmsState = {
          ...existingLocal,
          userId: firebaseUser.uid,
          displayName:
            typeof data.displayName === "string" ? data.displayName : existingLocal.displayName,
          balance: isUntouchedLegacyFirestoreSeed
            ? 0
            : typeof data.balance === "number"
              ? data.balance
              : existingLocal.balance,
          deposited: isUntouchedLegacyFirestoreSeed
            ? 0
            : typeof data.deposited === "number"
              ? data.deposited
              : existingLocal.deposited,
          ordersCount: isUntouchedLegacyFirestoreSeed
            ? 0
            : typeof data.ordersCount === "number"
              ? data.ordersCount
              : existingLocal.ordersCount,
          isLocked: typeof data.isLocked === "boolean" ? data.isLocked : existingLocal.isLocked,
          handle: typeof data.handle === "string" ? data.handle : existingLocal.handle,
          apiKey: typeof data.apiKey === "string" ? data.apiKey : existingLocal.apiKey,
          autoCopyOtp:
            typeof data.autoCopyOtp === "boolean" ? data.autoCopyOtp : existingLocal.autoCopyOtp,
          updatedAt:
            typeof data.updatedAt === "string" ? data.updatedAt : existingLocal.updatedAt
        };
        if (isUntouchedLegacyFirestoreSeed && !isFromCache) {
          updateDoc(doc(db, "smsWallets", firebaseUser.uid), {
            balance: 0,
            deposited: 0,
            ordersCount: 0,
            updatedAt: new Date().toISOString().slice(0, 64)
          }).catch(() => {});
        }
        persistSmsWalletsMap(
          {
            ...smsWalletsMapRef.current,
            [firebaseUser.uid]: mergedWallet
          },
          false
        );
      },
      () => {}
    );

    const smsRechargesQuery = isVerifiedFirebaseAdmin
      ? query(collection(db, "smsRechargeRequests"), orderBy("createdAt", "desc"))
      : query(collection(db, "smsRechargeRequests"), where("userId", "==", firebaseUser.uid));

    const unsubSmsRecharges = onSnapshot(
      smsRechargesQuery,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const prevMap = new Map<string, SmsRechargeRequest>(
          smsRechargeRequestsRef.current.map((r): [string, SmsRechargeRequest] => [r.id, r])
        );
        const remoteReqs: SmsRechargeRequest[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const prevLocal = prevMap.get(docSnap.id);
            const statusVal: SmsRechargeRequest["status"] =
              data.status === "approved" || data.status === "declined" ? data.status : "pending";
            return {
              id: docSnap.id,
              userId: String(data.userId || ""),
              userName: String(data.userName || "Operator"),
              userEmail: String(data.userEmail || ""),
              amountUsd: typeof data.amountUsd === "number" ? data.amountUsd : 0,
              method: String(data.method || "Crypto"),
              txid: String(data.txid || ""),
              deliveryContact:
                typeof data.deliveryContact === "string" && data.deliveryContact
                  ? data.deliveryContact
                  : prevLocal?.deliveryContact,
              screenshotPreview: prevLocal?.screenshotPreview,
              status: statusVal,
              createdAt:
                typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
              resolvedAt:
                typeof data.resolvedAt === "string" ? data.resolvedAt : undefined,
              activationCode:
                typeof data.activationCode === "string" && data.activationCode
                  ? data.activationCode
                  : prevLocal?.activationCode,
              adminNote: typeof data.adminNote === "string" ? data.adminNote : undefined
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        persistSmsRechargeRequests(remoteReqs, false);
      },
      () => {}
    );

    const smsNumberOrdersQuery = isVerifiedFirebaseAdmin
      ? query(collection(db, "smsNumberOrders"), orderBy("createdAt", "desc"))
      : query(collection(db, "smsNumberOrders"), where("userId", "==", firebaseUser.uid));

    const unsubSmsNumberOrders = onSnapshot(
      smsNumberOrdersQuery,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteOrders: SmsNumberOrder[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const statusVal: SmsNumberOrder["status"] =
              data.status === "approved" ||
              data.status === "declined" ||
              data.status === "completed" ||
              data.status === "cancelled"
                ? data.status
                : "pending";
            const poolVal: PoolQuality =
              data.pool === "high" || data.pool === "budget" ? data.pool : "balanced";
            return {
              id: docSnap.id,
              userId: String(data.userId || ""),
              userName: String(data.userName || "Operator"),
              userEmail: String(data.userEmail || ""),
              serviceId: String(data.serviceId || "google"),
              serviceName: String(data.serviceName || "Service"),
              countryCode: String(data.countryCode || "US"),
              countryName: String(data.countryName || "United States"),
              countryFlag: String(data.countryFlag || "🇺🇸"),
              pool: poolVal,
              price: typeof data.price === "number" ? data.price : 0,
              status: statusVal,
              phoneNumber: typeof data.phoneNumber === "string" ? data.phoneNumber : undefined,
              otpCode: typeof data.otpCode === "string" ? data.otpCode : undefined,
              smsBody: typeof data.smsBody === "string" ? data.smsBody : undefined,
              hiddenByUser: data.hiddenByUser === true ? true : undefined,
              createdAt:
                typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
              resolvedAt:
                typeof data.resolvedAt === "string" ? data.resolvedAt : undefined,
              adminNote: typeof data.adminNote === "string" ? data.adminNote : undefined
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        persistSmsNumberOrders(remoteOrders, false);
      },
      () => {}
    );

    const gtwOrdersQuery = isVerifiedFirebaseAdmin
      ? query(collection(db, "gtwOrders"), orderBy("date", "desc"))
      : query(collection(db, "gtwOrders"), where("userId", "==", firebaseUser.uid));

    const unsubGtwOrders = onSnapshot(
      gtwOrdersQuery,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteOrders: GtwState["orders"] = [];
        const remoteSubs: GtwState["subscriptions"] = [];
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const dateVal = typeof data.date === "string" ? data.date : new Date().toISOString();
          const activationCodeVal =
            typeof data.activationCode === "string" && data.activationCode
              ? data.activationCode
              : undefined;
          const resolvedAtVal =
            typeof data.resolvedAt === "string" ? data.resolvedAt : undefined;
          if (data.orderKind === "subscription") {
            remoteSubs.push({
              id: docSnap.id,
              userId: typeof data.userId === "string" ? data.userId : undefined,
              packageName: String(data.title || "Unlimited Pass"),
              pricePaid: typeof data.total === "number" ? data.total : 49,
              method: String(data.method || "Crypto Payment"),
              txHash: String(data.txHash || ""),
              buyer: String(data.buyer || "Subscriber"),
              status: String(data.status || "Pending Verification"),
              date: dateVal,
              activationCode: activationCodeVal,
              resolvedAt: resolvedAtVal
            });
          } else {
            remoteOrders.push({
              id: docSnap.id,
              userId: typeof data.userId === "string" ? data.userId : undefined,
              title: String(data.title || "Gmail Account Batch"),
              qty: typeof data.qty === "number" ? data.qty : 5,
              total: typeof data.total === "number" ? data.total : 0,
              method: String(data.method || "Crypto Payment"),
              txHash: String(data.txHash || ""),
              buyer: String(data.buyer || "Buyer"),
              status: String(data.status || "Pending Verification"),
              date: dateVal,
              activationCode: activationCodeVal,
              deliveredCredentials:
                typeof data.deliveredCredentials === "string"
                  ? data.deliveredCredentials
                  : undefined,
              resolvedAt: resolvedAtVal
            });
          }
        });

        const cur = gtwStateRef.current;
        const remoteOrdIds = new Set(remoteOrders.map((o) => o.id));
        const remoteSubIds = new Set(remoteSubs.map((s) => s.id));
        const localOnlyOrders = cur.orders.filter(
          (o) => !remoteOrdIds.has(o.id) && (!o.userId || o.userId !== firebaseUser.uid)
        );
        const localOnlySubs = cur.subscriptions.filter(
          (s) => !remoteSubIds.has(s.id) && (!s.userId || s.userId !== firebaseUser.uid)
        );
        const mergedOrders = [...remoteOrders, ...localOnlyOrders].sort((a, b) =>
          b.date.localeCompare(a.date)
        );
        const mergedSubs = [...remoteSubs, ...localOnlySubs].sort((a, b) =>
          b.date.localeCompare(a.date)
        );

        const nextGtw: GtwState = {
          ...cur,
          orders: mergedOrders,
          subscriptions: mergedSubs
        };
        gtwStateRef.current = nextGtw;
        setGtwState(nextGtw);
        try {
          localStorage.setItem(GTW_STORAGE_KEY, JSON.stringify(nextGtw));
        } catch {
          // ignore storage errors
        }
      },
      () => {}
    );

    return () => {
      unsubAnnouncements();
      unsubSupport();
      unsubOrders();
      unsubConfig();
      unsubWallets();
      unsubSelfProfile();
      unsubOwnFaces?.();
      unsubSmsConfig();
      unsubSelfSmsWallet();
      unsubSmsRecharges();
      unsubSmsNumberOrders();
      unsubGtwOrders();
    };
  }, [isAuthReady, firebaseUser, isVerifiedFirebaseAdmin]);

  // Real-time license verification stream for the currently claimed user license
  useEffect(() => {
    if (!isAuthReady || !firebaseUser || !activeUserLicense?.id) return;
    if (!/^[a-zA-Z0-9_\-]+$/.test(activeUserLicense.id)) return;

    const unsubLicense = onSnapshot(
      doc(db, "licenseKeys", activeUserLicense.id),
      (docSnap) => {
        const isFromCache = docSnap.metadata.fromCache;
        if (!docSnap.exists()) {
          if (isFromCache) return;
          const localMatch = licenseKeysRef.current.find((k) => k.id === activeUserLicense.id);
          if (localMatch && localMatch.status === "active") {
            return;
          }
          setActiveUserLicense(null);
          try {
            localStorage.removeItem("kyc_deep_cam_active_user_license");
          } catch {
            // ignore
          }
          return;
        }
        const data = docSnap.data();
        const nextStatus =
          data.status === "expired" || data.status === "revoked" ? data.status : "active";
        const nextExpiresAt = typeof data.expiresAt === "string" ? data.expiresAt : "";
        const nextActivatedBy =
          typeof data.activatedByUserId === "string" ? data.activatedByUserId : undefined;
        if (
          nextStatus !== "active" ||
          (nextActivatedBy && nextActivatedBy !== firebaseUser.uid)
        ) {
          setActiveUserLicense(null);
          try {
            localStorage.removeItem("kyc_deep_cam_active_user_license");
          } catch {
            // ignore
          }
          return;
        }
        setActiveUserLicense((prev) => {
          if (!prev) return prev;
          const updated: LicenseKeyRecord = {
            ...prev,
            status: nextStatus,
            expiresAt: nextExpiresAt,
            activatedByUserId: nextActivatedBy || prev.activatedByUserId
          };
          try {
            localStorage.setItem("kyc_deep_cam_active_user_license", JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
      },
      () => {
        // ignore permission/offline errors
      }
    );

    return () => unsubLicense();
  }, [isAuthReady, firebaseUser, activeUserLicense?.id]);

  // Real-time Admin Firestore streams for users, online presence & logs when Admin Panel is active
  useEffect(() => {
    if (!isAdminMode || !isVerifiedFirebaseAdmin) return;

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const list: ManagedUserRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const code = typeof data.selectedCountryCode === "string" ? data.selectedCountryCode : "US";
          const countryName = countries.find((c) => c.code === code)?.name || code;
          const defaultRole = data.email === "samrebel513@gmail.com" ? "Administrator" : "Pro Plan";
          return {
            id: docSnap.id,
            name: String(data.displayName || "Operator"),
            email: String(data.email || data.phoneNumber || ""),
            region: countryName,
            role: typeof data.role === "string" && data.role ? data.role : defaultRole,
            active: data.active !== false
          };
        });
        setCloudUsers(list);
        setHasLoadedCloudUsers(true);
      },
      () => {}
    );

    const unsubPresence = onSnapshot(
      collection(db, "userPresence"),
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            userId: String(data.userId || ""),
            online: data.online === true,
            lastSeenAt: typeof data.lastSeenAt === "string" ? data.lastSeenAt : ""
          };
        });
        setCloudPresenceDocs(items);
        setPresenceNow(Date.now());
      },
      () => {}
    );

    const unsubLogs = onSnapshot(
      query(collection(db, "verificationLogs"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const items = snapshot.docs.slice(0, 15).map((docSnap) => {
          const data = docSnap.data();
          const created = typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString();
          return {
            id: docSnap.id,
            title: `${String(data.type || "event").replace(/_/g, " ")}: ${String(data.targetUrl || "pipeline")}`,
            timeLabel: new Date(created).toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit"
            }),
            tag: String(data.status || "LOG").toUpperCase()
          };
        });
        setCloudLogs(items);
      },
      () => {}
    );

    const unsubLicenseKeys = onSnapshot(
      query(collection(db, "licenseKeys"), orderBy("createdAt", "desc")),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const items: LicenseKeyRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            keyString: String(data.keyString || docSnap.id),
            durationId: (data.durationId as LicenseDurationId) || "3_days",
            durationLabel: String(data.durationLabel || "3 Days"),
            status:
              data.status === "expired" || data.status === "revoked" ? data.status : "active",
            createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString(),
            expiresAt: typeof data.expiresAt === "string" ? data.expiresAt : "",
            activatedByUserId:
              typeof data.activatedByUserId === "string" ? data.activatedByUserId : undefined
          };
        });
        persistLicenseKeys(items, false);
      },
      () => {}
    );

    const unsubFaceProfiles = onSnapshot(
      query(collection(db, "faceProfiles"), orderBy("enrolledAt", "desc")),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const remoteFaces: FaceProfileRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            userId: String(data.userId || ""),
            displayName: String(data.displayName || "Face ID Operator"),
            email: String(data.email || ""),
            descriptor: String(data.descriptor || ""),
            thumbnailDataUrl:
              typeof data.thumbnailDataUrl === "string" ? data.thumbnailDataUrl : "",
            livenessVerified: data.livenessVerified === true,
            livenessStepsCompleted:
              typeof data.livenessStepsCompleted === "number" ? data.livenessStepsCompleted : 4,
            status: data.status === "revoked" ? "revoked" : "active",
            enrolledAt:
              typeof data.enrolledAt === "string" ? data.enrolledAt : new Date().toISOString(),
            lastUnlockedAt:
              typeof data.lastUnlockedAt === "string" ? data.lastUnlockedAt : undefined,
          };
        });
        setFaceProfiles((prev) => {
          const remoteIds = new Set(remoteFaces.map((r) => r.id));
          const localOnly = prev.filter(
            (p) => !remoteIds.has(p.id) && (!p.userId || p.userId.startsWith("local"))
          );
          const merged = [...remoteFaces, ...localOnly];
          try {
            localStorage.setItem("kyc_deep_cam_face_profiles", JSON.stringify(merged));
          } catch {
            // ignore
          }
          return merged;
        });
      },
      () => {}
    );

    const unsubDailyVisits = onSnapshot(
      collection(db, "dailyVisits"),
      (snapshot) => {
        const visits: DailyVisitRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            dateKey: String(data.dateKey || ""),
            visitorKey: String(data.visitorKey || data.userId || docSnap.id),
            firstVisitedAt:
              typeof data.firstVisitedAt === "string"
                ? data.firstVisitedAt
                : new Date().toISOString(),
            lastVisitedAt:
              typeof data.lastVisitedAt === "string"
                ? data.lastVisitedAt
                : new Date().toISOString()
          };
        });
        setCloudDailyVisits(visits);
      },
      () => {}
    );

    const unsubAllSmsWallets = onSnapshot(
      collection(db, "smsWallets"),
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const nextMap = { ...smsWalletsMapRef.current };
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const base =
            nextMap[docSnap.id] ||
            createDefaultSmsState(docSnap.id, String(data.displayName || "Operator"));
          nextMap[docSnap.id] = {
            ...base,
            userId: docSnap.id,
            displayName:
              typeof data.displayName === "string" ? data.displayName : base.displayName,
            balance: typeof data.balance === "number" ? data.balance : base.balance,
            deposited: typeof data.deposited === "number" ? data.deposited : base.deposited,
            ordersCount: typeof data.ordersCount === "number" ? data.ordersCount : base.ordersCount,
            isLocked: typeof data.isLocked === "boolean" ? data.isLocked : base.isLocked,
            handle: typeof data.handle === "string" ? data.handle : base.handle,
            apiKey: typeof data.apiKey === "string" ? data.apiKey : base.apiKey,
            autoCopyOtp: typeof data.autoCopyOtp === "boolean" ? data.autoCopyOtp : base.autoCopyOtp,
            updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : base.updatedAt
          };
        });
        persistSmsWalletsMap(nextMap, false);
      },
      () => {}
    );

    return () => {
      unsubUsers();
      unsubPresence();
      unsubLogs();
      unsubLicenseKeys();
      unsubFaceProfiles();
      unsubDailyVisits();
      unsubAllSmsWallets();
    };
  }, [isAdminMode, isVerifiedFirebaseAdmin]);

  // Real-time Daily Website Visitor tracker (localStorage + BroadcastChannel across tabs & pre-login)
  useEffect(() => {
    const recordLocalDailyVisit = () => {
      const nowDate = new Date();
      const todayKey = getLocalDateKey(nowDate);
      const nowIso = nowDate.toISOString().slice(0, 64);
      const vKey = visitorIdRef.current.slice(0, 128);
      const cutoffDate = new Date(nowDate.getTime() - 30 * 86400000);
      const cutoffKey = getLocalDateKey(cutoffDate);

      try {
        const raw = localStorage.getItem("kyc_deep_cam_daily_visits");
        const parsed: DailyVisitRecord[] = raw ? JSON.parse(raw) : [];
        const valid = (Array.isArray(parsed) ? parsed : []).filter(
          (entry) =>
            entry &&
            typeof entry.dateKey === "string" &&
            typeof entry.visitorKey === "string" &&
            entry.dateKey >= cutoffKey
        );
        const existingIdx = valid.findIndex(
          (entry) => entry.dateKey === todayKey && entry.visitorKey === vKey
        );
        if (existingIdx >= 0) {
          valid[existingIdx] = {
            ...valid[existingIdx],
            lastVisitedAt: nowIso
          };
        } else {
          valid.push({
            dateKey: todayKey,
            visitorKey: vKey,
            firstVisitedAt: nowIso,
            lastVisitedAt: nowIso
          });
        }
        localStorage.setItem("kyc_deep_cam_daily_visits", JSON.stringify(valid));
        setLocalDailyVisits(valid);
        broadcastRealtime({ type: "DAILY_VISITS", payload: valid });
      } catch {
        // ignore storage errors
      }
    };

    recordLocalDailyVisit();
    const visitTicker = setInterval(recordLocalDailyVisit, 30000);
    return () => clearInterval(visitTicker);
  }, []);

  // Real-time Firebase dailyVisits sync for authenticated users
  useEffect(() => {
    if (!isAuthReady || !firebaseUser) return;

    const syncCloudDailyVisit = async () => {
      if (!auth.currentUser) return;
      const nowDate = new Date();
      const todayKey = getLocalDateKey(nowDate);
      const cleanUid = auth.currentUser.uid.replace(/[^a-zA-Z0-9_\-]/g, "");
      const visitDocId = `${todayKey}_${cleanUid}`.slice(0, 128);
      const visitRef = doc(db, "dailyVisits", visitDocId);
      const nowIso = nowDate.toISOString().slice(0, 64);
      const vKey = visitorIdRef.current.slice(0, 128);

      try {
        const existingSnap = await getDoc(visitRef);
        if (!existingSnap.exists()) {
          await setDoc(visitRef, {
            dateKey: todayKey,
            userId: auth.currentUser.uid,
            visitorKey: vKey,
            firstVisitedAt: nowIso,
            lastVisitedAt: nowIso
          });
        } else {
          await updateDoc(visitRef, {
            lastVisitedAt: nowIso,
            visitorKey: vKey
          });
        }
      } catch {
        // ignore offline/permission errors silently
      }
    };

    syncCloudDailyVisit();
    const cloudVisitInterval = setInterval(syncCloudDailyVisit, 60000);
    return () => clearInterval(cloudVisitInterval);
  }, [isAuthReady, firebaseUser]);

  // Real-time Firebase userPresence heartbeat for any signed-in Firebase user
  useEffect(() => {
    if (!isAuthReady || !firebaseUser) return;
    const cleanUid = firebaseUser.uid.replace(/[^a-zA-Z0-9_\-]/g, "");
    const presenceDocId = `${cleanUid}_${tabSessionIdRef.current}`.slice(0, 128);
    const presenceRef = doc(db, "userPresence", presenceDocId);

    const pushHeartbeat = () => {
      if (!auth.currentUser) return;
      setDoc(presenceRef, {
        userId: auth.currentUser.uid,
        online: true,
        lastSeenAt: new Date().toISOString().slice(0, 64)
      }).catch(() => {});
    };

    const markOffline = () => {
      if (!auth.currentUser) return;
      deleteDoc(presenceRef).catch(() => {});
    };

    pushHeartbeat();
    const heartbeatInterval = setInterval(pushHeartbeat, 25000);
    window.addEventListener("pagehide", markOffline);

    return () => {
      clearInterval(heartbeatInterval);
      window.removeEventListener("pagehide", markOffline);
      markOffline();
    };
  }, [isAuthReady, firebaseUser]);

  // Real-time local tab/browser presence heartbeat + freshness ticker (tracks all visitors including Login screen)
  useEffect(() => {
    const activeUserKey = (
      firebaseUser?.uid ||
      operatorSession?.email ||
      visitorIdRef.current
    ).slice(0, 128);
    const tabId = tabSessionIdRef.current;

    const syncLocalPresence = (removeSelf = false) => {
      const now = Date.now();
      setPresenceNow(now);
      try {
        const raw = localStorage.getItem("kyc_deep_cam_local_presence");
        const parsed: Array<{ tabId: string; userKey: string; lastSeenAt: number }> = raw
          ? JSON.parse(raw)
          : [];
        const fresh = (Array.isArray(parsed) ? parsed : []).filter(
          (entry) =>
            entry &&
            typeof entry.tabId === "string" &&
            now - entry.lastSeenAt < 45000 &&
            entry.tabId !== tabId
        );
        if (!removeSelf) {
          fresh.push({ tabId, userKey: activeUserKey, lastSeenAt: now });
        }
        localStorage.setItem("kyc_deep_cam_local_presence", JSON.stringify(fresh));
        setLocalPresenceList(fresh);
        broadcastRealtime({ type: "LOCAL_PRESENCE", payload: fresh });
      } catch {
        // ignore storage errors
      }
    };

    syncLocalPresence(false);
    const interval = setInterval(() => syncLocalPresence(false), 10000);
    const onUnload = () => syncLocalPresence(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === "kyc_deep_cam_local_presence" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setLocalPresenceList(parsed);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(interval);
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("storage", onStorage);
      syncLocalPresence(true);
    };
  }, [firebaseUser, operatorSession]);

  const handleGoogleSignIn = async () => {
    if (isAuthLoading) return;
    setIsAuthLoading(true);
    setAuthNotice(null);
    justInitiatedLoginRef.current = true;
    try {
      const cred = await signInWithPopup(auth, gmailAuthProvider);
      const email = cred.user.email || "";
      const displayName = cred.user.displayName || email.split("@")[0] || "Operator";
      const fresh = saveNewStoredAuthSession({ email, displayName, method: "gmail" });
      setOperatorSession({ email: fresh.email, displayName: fresh.displayName, method: "gmail" });
      setLastAuthHint({ email: fresh.email, method: "gmail", expiredReason: false });
    } catch (err) {
      justInitiatedLoginRef.current = false;
      const errorCode = (err as { code?: string })?.code;
      const errorName = (err as { name?: string })?.name;
      if (
        errorName === "AbortError" ||
        errorCode === "auth/popup-closed-by-user" ||
        errorCode === "auth/cancelled-popup-request"
      ) {
        showAuthNotice("Sign-in window was closed before completing authentication.", "info", 4000);
      } else if (errorCode === "auth/popup-blocked") {
        showAuthNotice("Pop-up was blocked by your browser. Please allow pop-ups and try again.", "error", 6000);
      } else if (errorCode === "auth/network-request-failed") {
        showAuthNotice("Network error during sign-in. Check your connection and try again.", "error", 6000);
      } else if (errorCode === "auth/unauthorized-domain") {
        showAuthNotice("Authentication is not authorized for this domain.", "error", 6000);
      } else {
        const message = err instanceof Error ? err.message : "Unable to complete authentication.";
        showAuthNotice(message, "error", 6000);
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleConnectDrive = async () => {
    if (isConnectingDrive) return;
    setIsConnectingDrive(true);
    setAuthNotice(null);
    try {
      const { accessToken } = await connectGoogleDriveWithPopup();
      setDriveTokenState(accessToken);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to connect Google Drive right now.";
      showAuthNotice(message, "error", 5000);
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleDriveTokenExpired = () => {
    setDriveAccessToken(null);
    setDriveTokenState(null);
  };

  const handleBuildDriveBackupPayload = (): KycDeepCamDriveBackupPayload => ({
    appName: "KYC DEEP CAM",
    version: "1.0.0",
    exportedAt: new Date().toISOString(),
    appLanguage,
    selectedCountryCode: selectedCountry?.code || "US",
    systemSettings,
    cryptoWallets,
    cryptoOrders,
    licenseKeys,
    faceProfiles,
    announcements,
    supportMessages,
    dailyVisits: localDailyVisits
  });

  const handleRestoreDriveBackupPayload = (payload: KycDeepCamDriveBackupPayload) => {
    if (!payload || typeof payload !== "object") return;
    if (typeof payload.appLanguage === "string" && payload.appLanguage !== "bn") {
      handleChangeAppLanguage(payload.appLanguage);
    }
    if (typeof payload.selectedCountryCode === "string") {
      const matched = countries.find((c) => c.code === payload.selectedCountryCode);
      if (matched) setSelectedCountry(matched);
    }
    if (payload.systemSettings && typeof payload.systemSettings === "object") {
      handleSaveSystemSettings({
        ...systemSettings,
        ...(payload.systemSettings as Partial<SystemControlSettings>)
      });
    }
    if (Array.isArray(payload.cryptoWallets)) {
      const nextWallets = payload.cryptoWallets as CryptoWalletOption[];
      handleSaveCryptoWallets(nextWallets);
    }
    if (Array.isArray(payload.cryptoOrders)) {
      persistCryptoOrders(payload.cryptoOrders as CryptoOrderRecord[]);
    }
    if (Array.isArray(payload.licenseKeys)) {
      persistLicenseKeys(payload.licenseKeys as LicenseKeyRecord[]);
    }
    if (Array.isArray(payload.faceProfiles)) {
      persistFaceProfiles(payload.faceProfiles as FaceProfileRecord[]);
    }
    if (Array.isArray(payload.announcements)) {
      persistAnnouncements(payload.announcements as AdminAnnouncement[]);
    }
    if (Array.isArray(payload.supportMessages)) {
      persistSupportMessages(payload.supportMessages as SupportMessage[]);
    }
  };

  const handleGoogleSignOut = async () => {
    const activeEmail =
      firebaseUser?.email || firebaseUser?.phoneNumber || operatorSession?.email || "";
    const activeMethod: LoginAuthMethod =
      operatorSession?.method ||
      (firebaseUser?.providerData?.[0]?.providerId === "google.com"
        ? "gmail"
        : firebaseUser?.providerData?.[0]?.providerId === "phone"
        ? "phone"
        : "email");
    justInitiatedLoginRef.current = false;

    try {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      localStorage.removeItem("gtw_auth_session_v1");
      if (activeEmail) {
        const nextHint: LastAuthHint = {
          email: activeEmail,
          method: activeMethod,
          expiredReason: false,
        };
        writeLastAuthHint(nextHint);
        setLastAuthHint(nextHint);
      }
    } catch {
      // ignore storage errors
    }

    try {
      setDriveAccessToken(null);
      setDriveTokenState(null);
      if (auth.currentUser) {
        const cleanUid = auth.currentUser.uid.replace(/[^a-zA-Z0-9_\-]/g, "");
        const presenceDocId = `${cleanUid}_${tabSessionIdRef.current}`.slice(0, 128);
        await deleteDoc(doc(db, "userPresence", presenceDocId)).catch(() => {});
        await signOut(auth);
      }
      setHasLoadedCloudUsers(false);
      setCloudUsers([]);
      setCloudPresenceDocs([]);
      setCloudDailyVisits([]);
      setCloudUserActive(true);
      setIsAdminMode(false);
      setAdminMasterSession(false);
      setOperatorSession(null);
      setAuthNotice(null);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        setIsAdminMode(false);
        setAdminMasterSession(false);
        setOperatorSession(null);
        setAuthNotice(null);
        return;
      }
      const message = err instanceof Error ? err.message : "Unable to sign out right now.";
      showAuthNotice(message, "error", 5000);
    }
  };

  // Automatic 3-hour session expiry & cross-tab logout enforcement
  useEffect(() => {
    if (!firebaseUser && !operatorSession) return;

    const triggerExpiredLogout = (email: string, method: LoginAuthMethod) => {
      justInitiatedLoginRef.current = false;
      try {
        localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
        localStorage.removeItem("gtw_auth_session_v1");
      } catch {
        // ignore storage errors
      }
      const nextHint: LastAuthHint = {
        email: email || firebaseUser?.email || operatorSession?.email || "",
        method,
        expiredReason: true,
      };
      writeLastAuthHint(nextHint);
      setLastAuthHint(nextHint);
      setDriveAccessToken(null);
      setDriveTokenState(null);
      if (auth.currentUser) {
        const cleanUid = auth.currentUser.uid.replace(/[^a-zA-Z0-9_\-]/g, "");
        const presenceDocId = `${cleanUid}_${tabSessionIdRef.current}`.slice(0, 128);
        deleteDoc(doc(db, "userPresence", presenceDocId)).catch(() => {});
        signOut(auth).catch(() => {});
      }
      setHasLoadedCloudUsers(false);
      setCloudUsers([]);
      setCloudPresenceDocs([]);
      setCloudDailyVisits([]);
      setCloudUserActive(true);
      setIsAdminMode(false);
      setAdminMasterSession(false);
      setOperatorSession(null);
      setFirebaseUser(null);
      showAuthNotice(
        "Your 3-hour session has expired and you were signed out. Please sign in again using your password or previous method.",
        "info",
        8000
      );
    };

    const activeEmail =
      firebaseUser?.email || firebaseUser?.phoneNumber || operatorSession?.email || "";
    const activeMethod: LoginAuthMethod =
      operatorSession?.method ||
      (firebaseUser?.providerData?.[0]?.providerId === "google.com"
        ? "gmail"
        : firebaseUser?.providerData?.[0]?.providerId === "phone"
        ? "phone"
        : "email");

    let activeSession = readActiveStoredAuthSession();
    if (!activeSession) {
      const hint = readLastAuthHint();
      if (hint?.expiredReason) {
        triggerExpiredLogout(hint.email, hint.method);
        return;
      }
      activeSession = saveNewStoredAuthSession({
        email: activeEmail || "operator@kycdeepcam.local",
        displayName:
          firebaseUser?.displayName || operatorSession?.displayName || activeEmail || "Operator",
        method: activeMethod,
      });
    }

    const checkSessionExpiry = () => {
      const currentStored = readActiveStoredAuthSession();
      if (!currentStored) {
        const latestHint = readLastAuthHint();
        triggerExpiredLogout(
          latestHint?.email || activeEmail,
          latestHint?.method || activeMethod
        );
      }
    };

    const remainingMs = Math.max(1000, activeSession.expiresAt - Date.now());
    const exactTimeout = window.setTimeout(checkSessionExpiry, remainingMs);
    const periodicCheck = window.setInterval(checkSessionExpiry, 15000);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") checkSessionExpiry();
    };
    const onStorageSync = (e: StorageEvent) => {
      if (e.key === AUTH_SESSION_STORAGE_KEY && !e.newValue) {
        const latestHint = readLastAuthHint();
        setLastAuthHint(latestHint);
        setOperatorSession(null);
        setIsAdminMode(false);
        setAdminMasterSession(false);
        if (auth.currentUser) {
          signOut(auth).catch(() => {});
        }
        setFirebaseUser(null);
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);
    window.addEventListener("storage", onStorageSync);

    return () => {
      window.clearTimeout(exactTimeout);
      window.clearInterval(periodicCheck);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      window.removeEventListener("storage", onStorageSync);
    };
  }, [firebaseUser, operatorSession]);

  const isSoftwareUnlocked = (() => {
    // Admin master activation unlocks all features exclusively for Admin
    if (isAdminMasterUnlocked) {
      return true;
    }
    if (!activeUserLicense) return false;
    if (activeUserLicense.status !== "active") return false;
    if (activeUserLicense.expiresAt) {
      const expMs = Date.parse(activeUserLicense.expiresAt);
      if (Number.isFinite(expMs) && expMs <= presenceNow) return false;
    }
    const localRecord = licenseKeys.find((k) => k.id === activeUserLicense.id);
    if (localRecord && localRecord.status !== "active") return false;
    return true;
  })();

  // Verification process runner
  const handleRunVerification = () => {
    if (!isSoftwareUnlocked) {
      setShowPremiumLockModal(true);
      return;
    }
    if (isVerifying) return;
    if (verificationIntervalRef.current) {
      clearInterval(verificationIntervalRef.current);
      verificationIntervalRef.current = null;
    }
    setIsVerifying(true);
    setVerificationProgress(0);
    setVerificationTimeRemaining(120);

    const startTime = Date.now();
    const durationMs = 120 * 1000; // 120 seconds

    verificationIntervalRef.current = setInterval(() => {
      const elapsedMs = Date.now() - startTime;
      const pct = Math.min(100, (elapsedMs / durationMs) * 100);
      const remainingSecs = Math.max(0, Math.ceil((durationMs - elapsedMs) / 1000));

      setVerificationProgress(pct);
      setVerificationTimeRemaining(remainingSecs);

      if (elapsedMs >= durationMs) {
        if (verificationIntervalRef.current) {
          clearInterval(verificationIntervalRef.current);
          verificationIntervalRef.current = null;
        }
        setIsVerifying(false);
        setVerificationProgress(100);
        setShowCompletedDialog(true);

        if (auth.currentUser) {
          addDoc(collection(db, "verificationLogs"), {
            userId: auth.currentUser.uid,
            type: "identity_verification",
            status: "completed",
            targetUrl: (service || "identity").slice(0, 500),
            createdAt: new Date().toISOString().slice(0, 64)
          }).catch((err) => {
            try {
              handleFirestoreError(err, OperationType.CREATE, "verificationLogs");
            } catch {
              showAuthNotice("Unable to save verification log to cloud.", "error", 5000);
            }
          });
        }
      }
    }, 250);
  };

  // Live Cam connection sequence
  const handleLiveCamConnect = () => {
    if (!isSoftwareUnlocked) {
      setShowPremiumLockModal(true);
      return;
    }
    if (!systemSettings.liveCapture) {
      showAuthNotice("Live Capture is currently paused from System Control.", "info", 4000);
      return;
    }
    if (liveCamStatus !== "Disconnected") {
      setLiveCamStatus("Disconnected");
      setLiveCamProgress(0);
      return;
    }
    setLiveCamStatus("Connecting...");
    setLiveCamProgress(15);
    setTimeout(() => {
      setLiveCamStatus("Connected");
      setLiveCamProgress(45);
      setTimeout(() => {
        setLiveCamStatus("Loading...");
        setLiveCamProgress(75);
        setTimeout(() => {
          setLiveCamStatus("Ready");
          setLiveCamProgress(100);

          if (auth.currentUser) {
            addDoc(collection(db, "verificationLogs"), {
              userId: auth.currentUser.uid,
              type: "live_cam",
              status: "ready",
              targetUrl: (liveCamUrl || "kyc-gateway.secure").slice(0, 500),
              createdAt: new Date().toISOString().slice(0, 64)
            }).catch((err) => {
              try {
                handleFirestoreError(err, OperationType.CREATE, "verificationLogs");
              } catch {
                showAuthNotice("Unable to save live cam session log to cloud.", "error", 5000);
              }
            });
          }
        }, 1200);
      }, 800);
    }, 1000);
  };

  // Country Dropdown States
  const [isCountriesDropdownOpen, setIsCountriesDropdownOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(countries.find(c => c.code === "US") || countries[0]);
  const [countrySearchQuery, setCountrySearchQuery] = useState("");
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState("");

  // Filter countries list based on search query
  const filteredCountries = countries.filter(c =>
    c.name.toLowerCase().includes(countrySearchQuery.toLowerCase())
  );

  // Background page custom preview states
  const [selectedBg, setSelectedBg] = useState<string>("studio-warm");
  const [bgBlur, setBgBlur] = useState<number>(30);
  const [feather, setFeather] = useState<number>(45);
  const [chromaKeyMode, setChromaKeyMode] = useState<boolean>(false);
  const [isBgProcessing, setIsBgProcessing] = useState<boolean>(false);
  const [bgMessage, setBgMessage] = useState<string>("");

  // IMG to VID custom states
  const [selectedImg, setSelectedImg] = useState<string>("mesh-drone");
  const [motionIntensity, setMotionIntensity] = useState<number>(6);
  const [camTrajectory, setCamTrajectory] = useState<string>("orbit");
  const [isGeneratingVid, setIsGeneratingVid] = useState<boolean>(false);
  const [vidProgress, setVidProgress] = useState<number>(0);
  const [vidGenerated, setVidGenerated] = useState<boolean>(false);

  // Gallery interactive states
  const [galleryFilter, setGalleryFilter] = useState<string>("all");
  const [deletedFiles, setDeletedFiles] = useState<string[]>([]);

  // LIVE CAM custom states
  const [selectedCamDevice, setSelectedCamDevice] = useState<string>("primary-cam");
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [snapshots, setSnapshots] = useState<string[]>([]);
  const [liveCamUrl, setLiveCamUrl] = useState<string>("");
  const [liveCamStatus, setLiveCamStatus] = useState<string>("Disconnected");
  const [liveCamProgress, setLiveCamProgress] = useState<number>(0);

  // Enforce Live Capture toggle in real time
  useEffect(() => {
    if (!systemSettings.liveCapture && liveCamStatus !== "Disconnected") {
      setLiveCamStatus("Disconnected");
      setLiveCamProgress(0);
    }
  }, [systemSettings.liveCapture, liveCamStatus]);

  // General sidebar items (excluding countries which is customized with interactivity)
  const sidebarItems = [
    {
      id: "documents",
      label: "Documents",
      subtitle: "ID, Passport & Utility",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100/80 flex items-center justify-center text-amber-500 shrink-0">
          <Files className="w-4 h-4" />
        </div>
      )
    },
    {
      id: "facebook",
      label: "For Facebook",
      subtitle: "Meta KYC Pipeline",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-[#1877F2] flex items-center justify-center text-white shrink-0">
          <Facebook className="w-4 h-4 fill-white text-[#1877F2]" />
        </div>
      )
    },
    {
      id: "instagram",
      label: "For Instagram",
      subtitle: "3D Head-Turn Liveness",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] flex items-center justify-center text-white shrink-0">
          <Instagram className="w-4 h-4 text-white" />
        </div>
      )
    },
    {
      id: "twitter",
      label: "For Twitter (X)",
      subtitle: "X Blue Identity Pass",
      icon: (
        <div className="w-8 h-8 rounded-lg bg-black flex items-center justify-center text-white font-black text-xs select-none shrink-0">
          X
        </div>
      )
    }
  ];

  const filteredSidebarItems = sidebarItems.filter(
    (item) =>
      item.label.toLowerCase().includes(sidebarSearchQuery.toLowerCase()) ||
      item.subtitle.toLowerCase().includes(sidebarSearchQuery.toLowerCase())
  );

  // remaining category buttons (7 buttons)
  const toolbarItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <LayoutDashboard className="w-3 h-3 text-slate-700 shrink-0" />
    },
    {
      id: "img-to-vid",
      label: "Gesture machine",
      icon: <Film className="w-3 h-3 text-emerald-600 shrink-0" />
    },
    {
      id: "global-gmail",
      label: "Global Gmail",
      icon: <Globe className="w-3 h-3 text-cyan-600 shrink-0" />
    },
    {
      id: "gallery",
      label: "Gallery",
      icon: <ImageIcon className="w-3 h-3 text-amber-500 shrink-0" />
    },
    {
      id: "cam-effect",
      label: "SMS",
      icon: <MessageSquare className="w-3 h-3 text-blue-600 shrink-0" />
    },
    {
      id: "live-cam",
      label: "LIVE CAM",
      icon: <Webcam className="w-3 h-3 text-red-500 shrink-0" />
    },
    {
      id: "identity-hub",
      label: "IDENTITY HUB",
      icon: <IdCard className="w-3 h-3 text-sky-600 shrink-0" />
    }
  ];

  // Background action simulator
  const handleProcessBg = () => {
    setIsBgProcessing(true);
    setBgMessage("Isolating silhouette using depth layers...");
    setTimeout(() => {
      setBgMessage("Applying matte borders...");
      setTimeout(() => {
        setIsBgProcessing(false);
        setBgMessage("Successfully applied mask and composite background!");
      }, 1000);
    }, 1200);
  };

  // Video Generator simulator
  const handleGenerateVid = () => {
    if (!isSoftwareUnlocked) {
      setShowPremiumLockModal(true);
      return;
    }
    setIsGeneratingVid(true);
    setVidProgress(5);
    setVidGenerated(false);
    const interval = setInterval(() => {
      setVidProgress((p) => {
        if (p >= 100) {
          clearInterval(interval);
          setIsGeneratingVid(false);
          setVidGenerated(true);
          return 100;
        }
        return p + 15;
      });
    }, 200);
  };

  if (!isAuthReady && !operatorSession) {
    return <div className="min-h-screen w-full bg-[#06131f]" />;
  }

  if (!firebaseUser && !operatorSession) {
    return (
      <>
        <GlobalTranslator targetLanguage={appLanguage} />
        <LoginPage
          onLoginSuccess={(identity) => {
            justInitiatedLoginRef.current = true;
            const fresh = saveNewStoredAuthSession(identity);
            setOperatorSession({
              email: fresh.email,
              displayName: fresh.displayName,
              method: fresh.method,
            });
            setLastAuthHint({ email: fresh.email, method: fresh.method, expiredReason: false });
            setAuthNotice(null);
          }}
          onGoogleSignIn={handleGoogleSignIn}
          isGoogleLoading={isAuthLoading}
          externalNotice={authNotice}
          lastAuthHint={lastAuthHint}
          allowRegistration={systemSettings.userRegistration}
          enrolledFaces={faceProfiles}
          onEnrollFace={handleEnrollFaceProfile}
          onFaceUnlocked={handleFaceUnlocked}
          selectedLanguage={appLanguage}
          onChangeLanguage={handleChangeAppLanguage}
        />
      </>
    );
  }

  const currentUserId = firebaseUser?.uid || "local-operator";
  const currentUserOverride = userStatuses[currentUserId];
  const isCurrentUserSuspended =
    !isVerifiedFirebaseAdmin &&
    !isAdminMode &&
    !isAdminMasterUnlocked &&
    (!cloudUserActive || currentUserOverride?.active === false);

  if (isCurrentUserSuspended) {
    return (
      <>
        <GlobalTranslator targetLanguage={appLanguage} />
        <div className="min-h-screen w-full bg-[#06131f] flex items-center justify-center p-4 font-sans">
          <div className="w-full max-w-[400px] bg-white rounded-2xl border border-red-200 shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900">Account Suspended</h2>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Your operator access has been temporarily suspended by the administrator. Please contact support or sign out.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGoogleSignOut}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </>
    );
  }

  const activeOperatorUser: ManagedUserRecord = {
    id: currentUserId,
    name:
      firebaseUser?.displayName ||
      firebaseUser?.email?.split("@")[0] ||
      firebaseUser?.phoneNumber ||
      operatorSession?.displayName ||
      "System Operator",
    email:
      firebaseUser?.email ||
      firebaseUser?.phoneNumber ||
      operatorSession?.email ||
      "operator@kycdeepcam.local",
    region:
      selectedCountry?.name === "United States"
        ? "United States of America"
        : selectedCountry?.name || "United States of America",
    role: currentUserOverride?.role || "Enterprise",
    active: currentUserOverride?.active !== false
  };

  const activeCloudPresence = cloudPresenceDocs.filter(
    (entry) =>
      entry.online &&
      entry.lastSeenAt &&
      Number.isFinite(Date.parse(entry.lastSeenAt)) &&
      presenceNow - Date.parse(entry.lastSeenAt) < 90_000
  );
  const onlineCloudUserIds = new Set(activeCloudPresence.map((entry) => entry.userId));
  const freshLocalTabs = localPresenceList.filter(
    (entry) => presenceNow - entry.lastSeenAt < 45_000
  );
  const uniqueLocalUsers = new Set(freshLocalTabs.map((entry) => entry.userKey));

  const mergedAdminUsers: ManagedUserRecord[] = hasLoadedCloudUsers
    ? cloudUsers.map((user) => {
        const override = userStatuses[user.id];
        return {
          ...user,
          role: override?.role ?? user.role,
          active: override?.active !== undefined ? override.active : user.active,
          online: onlineCloudUserIds.has(user.id)
        };
      })
    : [{ ...activeOperatorUser, online: true }];

  const completedRevenueUsd =
    cryptoOrders
      .filter((o) => o.status === "completed")
      .reduce((sum, o) => sum + (Number(o.amountUsd) || 0), 0) +
    smsRechargeRequests
      .filter((r) => r.status === "approved")
      .reduce((sum, r) => sum + (Number(r.amountUsd) || 0), 0) +
    gtwState.orders
      .filter((o) => o.status === "Delivered")
      .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  const liveTotalUsersCount = hasLoadedCloudUsers
    ? cloudUsers.length
    : Math.max(uniqueLocalUsers.size, 1);

  const liveOnlineUsersCount =
    isVerifiedFirebaseAdmin && activeCloudPresence.length > 0
      ? onlineCloudUserIds.size
      : Math.max(uniqueLocalUsers.size, 1);

  const cloudPresenceDocIds = new Set(activeCloudPresence.map((d) => d.id));
  const localOnlyTabs = freshLocalTabs.filter((t) => {
    const cleanKey = t.userKey.replace(/[^a-zA-Z0-9_\-]/g, "");
    const possibleCloudId = `${cleanKey}_${t.tabId}`.slice(0, 128);
    return !cloudPresenceDocIds.has(possibleCloudId);
  });

  const liveActiveSessionsCount = Math.max(
    activeCloudPresence.length + localOnlyTabs.length,
    1
  );

  const liveBrowsingKeys = new Set<string>([
    ...onlineCloudUserIds,
    ...freshLocalTabs.map((t) => t.userKey)
  ]);
  const liveBrowsingNowCount = Math.max(liveBrowsingKeys.size, 1);

  const dailyVisitorsByDate = new Map<string, Set<string>>();
  for (const rec of [...localDailyVisits, ...cloudDailyVisits]) {
    if (!rec.dateKey || !rec.visitorKey) continue;
    let bucket = dailyVisitorsByDate.get(rec.dateKey);
    if (!bucket) {
      bucket = new Set<string>();
      dailyVisitorsByDate.set(rec.dateKey, bucket);
    }
    bucket.add(rec.visitorKey);
  }

  const todayDateKey = getLocalDateKey(new Date(presenceNow));
  const dailyVisitorStats: DailyVisitorStat[] = Array.from({ length: 7 }, (_, idx) => {
    const offset = 6 - idx;
    const d = new Date(presenceNow - offset * 86400000);
    const dk = getLocalDateKey(d);
    const isToday = dk === todayDateKey;
    const label = isToday
      ? "Today"
      : d.toLocaleDateString("en-US", { weekday: "short" });
    return {
      dateKey: dk,
      label,
      count: dailyVisitorsByDate.get(dk)?.size || (isToday ? 1 : 0),
      isToday
    };
  });

  const liveDailyVisitorsToday =
    dailyVisitorStats[dailyVisitorStats.length - 1]?.count || 1;

  const activeSmsUserId = (
    firebaseUser?.uid ||
    operatorSession?.email?.replace(/[^a-zA-Z0-9_\-]/g, "_") ||
    "default_operator"
  ).slice(0, 128);

  const activeSmsDisplayName =
    firebaseUser?.displayName ||
    firebaseUser?.email?.split("@")[0] ||
    firebaseUser?.phoneNumber ||
    operatorSession?.displayName ||
    "Operator";

  const activeSmsWallet =
    smsWalletsMap[activeSmsUserId] ||
    createDefaultSmsState(activeSmsUserId, activeSmsDisplayName);

  const activeUserSmsRecharges = smsRechargeRequests.filter(
    (r) => r.userId === activeSmsUserId
  );

  const activeUserSmsNumberOrders = smsNumberOrders.filter(
    (o) => o.userId === activeSmsUserId && !o.hiddenByUser
  );

  // Build private user-scoped delivery notifications from admin-approved SMS orders
  const userDeliveryNotifications: AdminAnnouncement[] = activeUserSmsNumberOrders
    .filter((o) => o.status === "approved")
    .map((o) => {
      const notifId = `sms-deliv-${o.id}`;
      const stamp = o.resolvedAt || o.createdAt;
      const parsedDate = Date.parse(stamp);
      const timeLabel = Number.isFinite(parsedDate)
        ? new Date(parsedDate).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit"
          })
        : "Delivered";
      return {
        id: notifId,
        title: `${o.serviceName} (${o.countryCode}) Order Delivered`,
        message: `Number: ${o.phoneNumber || "Assigned"} • OTP: ${o.otpCode || "Ready"}. Open SMS Orders to copy your verification code.`,
        createdAt: stamp,
        timeLabel,
        unread: notificationReadTick >= 0 && !readAnnIdsRef.current.has(notifId)
      };
    });

  const gtwDeliveryNotifications: AdminAnnouncement[] = gtwState.orders
    .filter((o) => o.status === "Delivered")
    .slice(0, 8)
    .map((o) => {
      const notifId = `gtw-deliv-${o.id}`;
      const stamp = o.resolvedAt || o.date;
      const parsedDate = Date.parse(stamp);
      const timeLabel = Number.isFinite(parsedDate)
        ? new Date(parsedDate).toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit"
          })
        : "Delivered";
      return {
        id: notifId,
        title: `Gmail Order ${o.id} Delivered (${o.qty}x)`,
        message: `${o.title} is ready in Gmail Trade World → Orders. Open your Orders modal to copy delivered accounts.`,
        createdAt: stamp,
        timeLabel,
        unread: notificationReadTick >= 0 && !readAnnIdsRef.current.has(notifId)
      };
    });

  const mergedHeaderNotifications: AdminAnnouncement[] = [
    ...userDeliveryNotifications,
    ...gtwDeliveryNotifications,
    ...announcements
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const smsWalletsList: PersistedSmsState[] = (() => {
    const mergedMap: Record<string, PersistedSmsState> = { ...smsWalletsMap };
    if (!mergedMap[activeSmsUserId]) {
      mergedMap[activeSmsUserId] = activeSmsWallet;
    }
    mergedAdminUsers.forEach((u) => {
      if (!mergedMap[u.id]) {
        mergedMap[u.id] = createDefaultSmsState(u.id, u.name);
      }
    });
    return Object.values(mergedMap);
  })();

  if (isAdminMode && isAdminMasterUnlocked) {
    return (
      <>
        <GlobalTranslator targetLanguage={appLanguage} />
        <AdminPanel
          isMobileMode={isMobileMode}
          announcements={announcements}
          systemSettings={systemSettings}
          supportMessages={supportMessages}
          liveUsers={mergedAdminUsers}
          liveMetrics={{
            totalUsers: liveTotalUsersCount,
            onlineUsers: liveOnlineUsersCount,
            activeSessions: liveActiveSessionsCount,
            dailyVisitors: liveDailyVisitorsToday,
            liveBrowsingNow: liveBrowsingNowCount,
            totalRevenue: `$${completedRevenueUsd.toLocaleString("en-US")}`,
            liveSupportCount: supportMessages.length
          }}
          dailyVisitorStats={dailyVisitorStats}
          cryptoOrders={cryptoOrders}
          cryptoWallets={cryptoWallets}
          licenseKeys={licenseKeys}
          faceProfiles={faceProfiles}
          recentLogItems={cloudLogs}
          onPublishAnnouncement={handlePublishAnnouncement}
          onDeleteAnnouncement={handleDeleteAnnouncement}
          onSendSupportMessage={(text, sender, targetUserId) =>
            handleSendSupportMessage(text, sender, targetUserId)
          }
          onApproveCryptoOrder={handleApproveCryptoOrder}
          onDeclineCryptoOrder={handleDeclineCryptoOrder}
          onSaveCryptoWallets={handleSaveCryptoWallets}
          onCreateLicenseKey={handleCreateLicenseKey}
          onDeleteLicenseKey={handleDeleteLicenseKey}
          onToggleFaceProfileStatus={handleToggleFaceProfileStatus}
          onDeleteFaceProfile={handleDeleteFaceProfile}
          onToggleUserActive={handleToggleUserActive}
          onChangeUserRole={handleChangeUserRole}
          onSaveSystemSettings={handleSaveSystemSettings}
          smsAdminConfig={smsAdminConfig}
          smsWalletsList={smsWalletsList}
          activeSmsUserId={activeSmsUserId}
          smsRechargeRequests={smsRechargeRequests}
          smsNumberOrders={smsNumberOrders}
          onSaveSmsAdminConfig={handleSaveSmsAdminConfig}
          onAdminRechargeSmsWallet={handleAdminRechargeSmsWallet}
          onAdminSetSmsBalance={handleAdminSetSmsBalance}
          onAdminToggleSmsUserLock={handleAdminToggleSmsUserLock}
          onAdminRegenerateSmsApiKey={handleAdminRegenerateSmsApiKey}
          onAdminGrantSmsNumber={handleAdminGrantSmsNumber}
          onAdminGrantSmsRental={handleAdminGrantSmsRental}
          onAdminApproveRecharge={handleAdminApproveRecharge}
          onAdminDeclineRecharge={handleAdminDeclineRecharge}
          onAdminDeleteRecharge={handleAdminDeleteSmsRechargeRequest}
          onAdminClearRecharges={handleAdminClearSmsRechargeRequests}
          onAdminApproveNumberOrder={handleAdminApproveNumberOrder}
          onAdminDeclineNumberOrder={handleAdminDeclineNumberOrder}
          onAdminDeleteNumberOrder={handleAdminDeleteSmsNumberOrder}
          onAdminClearNumberOrders={handleAdminClearSmsNumberOrders}
          gtwState={gtwState}
          onAdminApproveGtwOrder={handleAdminApproveGtwOrder}
          onAdminDeclineGtwOrder={handleAdminDeclineGtwOrder}
          onAdminApproveGtwSubscription={handleAdminApproveGtwSubscription}
          onAdminDeclineGtwSubscription={handleAdminDeclineGtwSubscription}
          onAdminUpdateGtwState={handleAdminUpdateGtwState}
          onExitAdmin={() => setIsAdminMode(false)}
          onLockAdmin={() => {
            setIsAdminMode(false);
            setAdminMasterSession(false);
          }}
          driveAccessToken={driveAccessToken}
          isConnectingDrive={isConnectingDrive}
          onConnectDrive={handleConnectDrive}
          onDriveTokenExpired={handleDriveTokenExpired}
          onBuildDriveBackupPayload={handleBuildDriveBackupPayload}
          onRestoreDriveBackupPayload={handleRestoreDriveBackupPayload}
        />
      </>
    );
  }

  return (
    <div
      className={
        isMobileMode
          ? "h-[100dvh] w-full bg-[#f5f7fa] flex flex-col overflow-hidden font-sans antialiased selection:bg-blue-100"
          : "min-h-screen w-full bg-[#edeef2] flex items-center justify-center p-2 md:p-4 font-sans antialiased selection:bg-blue-100"
      }
    >
      {/* Application Window (Android Full-Viewport Shell OR Centered PC Desktop Window) */}
      <div
        className={
          isMobileMode
            ? "w-full h-full bg-white flex flex-col overflow-hidden relative"
            : "w-full max-w-[960px] h-[760px] max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.14)] border border-slate-200/90 flex flex-col overflow-hidden relative"
        }
      >
        {/* Top Header: Android App Bar on Mobile OR 7-Button Toolbar on PC */}
        <div
          className={
            isMobileMode
              ? "px-2.5 py-1.5 border-b border-slate-200/80 flex flex-col gap-1 bg-white/95 backdrop-blur-md shrink-0 select-none z-40"
              : "px-2 py-1.5 border-b border-slate-200/80 flex flex-col gap-1.5 bg-white shrink-0 select-none"
          }
        >
          <div className="flex items-center justify-between gap-2">
            {/* Left: Optional Mobile Drawer Button + Application Branding */}
            <div className="flex items-center gap-2 shrink-0 select-none">
              {isMobileMode && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreSheetOpen(false);
                    setIsCountriesDropdownOpen(false);
                    setMobileGeneratorsOpen(true);
                  }}
                  aria-label="Open generators drawer"
                  className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 active:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
                >
                  <Menu className="w-4.5 h-4.5" />
                </button>
              )}
              <div className="flex items-center gap-1.5 shrink-0 select-none">
                <KycDeepCamLogo className={isMobileMode ? "w-7 h-7 shrink-0" : "w-6 h-6 shrink-0"} />
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="font-extrabold text-[10.5px] leading-none tracking-wide font-sans text-slate-900 uppercase whitespace-nowrap">
                      KYC DEEP CAM
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  </div>
                  <span className="text-[6.5px] text-slate-400 font-bold tracking-wider uppercase mt-0.5 whitespace-nowrap">
                    {isMobileMode ? "ANDROID MOBILE HUB" : "SECURE IDENTITY HUB"}
                  </span>
                </div>
              </div>
            </div>

            {/* Center: Compact Navigation Toolbar (PC Web Mode only — 7 buttons visible) */}
            {!isMobileMode && (
              <div className="flex-1 min-w-0 flex items-center justify-start gap-0.5 flex-nowrap overflow-x-auto scrollbar-none">
                {toolbarItems.map((btn) => {
                  const isActive = activePage === btn.id;
                  return (
                    <button
                      key={btn.id}
                      id={`btn-${btn.id}`}
                      onClick={() => {
                        setActivePage(btn.id);
                        setIsCountriesDropdownOpen(false);
                      }}
                      className={`relative flex items-center gap-1 px-1 py-1 rounded-md transition-all text-[9.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                        isActive
                          ? "bg-slate-100 border-slate-200/90 text-slate-900 font-bold shadow-2xs"
                          : "bg-transparent border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      {btn.icon}
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Right side: Account Profile Avatar + Dropdown Menu */}
            <AccountMenu
              displayName={
                firebaseUser?.displayName ||
                firebaseUser?.email?.split("@")[0] ||
                firebaseUser?.phoneNumber ||
                operatorSession?.displayName ||
                "System Operator"
              }
              email={
                firebaseUser?.email ||
                firebaseUser?.phoneNumber ||
                operatorSession?.email ||
                "operator@kycdeepcam.local"
              }
              photoURL={firebaseUser?.photoURL}
              isFirebaseSynced={Boolean(firebaseUser)}
              isGoogleLoading={isAuthLoading}
              selectedCountryName={
                selectedCountry?.name === "United States"
                  ? "United States of America"
                  : selectedCountry?.name || "United States of America"
              }
              notifications={mergedHeaderNotifications}
              supportMessages={supportMessages}
              onSendSupportMessage={(text) => handleSendSupportMessage(text, "user")}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onMarkNotificationRead={handleMarkNotificationRead}
              onGoogleSignIn={handleGoogleSignIn}
              onLogout={handleGoogleSignOut}
              onOpenPlans={() => {
                setActivePage("plans");
                setIsCountriesDropdownOpen(false);
              }}
              openSupportSignal={openSupportSignal}
              openLicenseSignal={openLicenseSignal}
              activeUserLicense={activeUserLicense}
              onActivateUserLicense={handleActivateUserLicenseKey}
              driveAccessToken={driveAccessToken}
              isConnectingDrive={isConnectingDrive}
              onConnectDrive={handleConnectDrive}
              onDriveTokenExpired={handleDriveTokenExpired}
              onBuildDriveBackupPayload={handleBuildDriveBackupPayload}
              onRestoreDriveBackupPayload={handleRestoreDriveBackupPayload}
              deviceModePreference={deviceModePreference}
              activeDeviceMode={activeDeviceMode}
              onChangeDeviceMode={setDeviceModePreference}
              isAdminMasterUnlocked={isAdminMasterUnlocked}
              onOpenAdminPanel={() => setIsAdminMode(true)}
            />
          </div>

          {authNotice && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-[11px] font-semibold ${
                authNotice.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{authNotice.message}</span>
              </div>
              <button
                onClick={() => setAuthNotice(null)}
                className="text-[10px] font-bold uppercase tracking-wider opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

        </div>

        {/* Main Application Area (Sidebar + Workspace Split) */}
        <div className="flex flex-1 overflow-hidden relative">
          
          {/* Left Sidebar (PC Web Mode only: Dashboard, Subscription Plans, Crypto Gateway) */}
          {!isMobileMode &&
            (activePage === "dashboard" ||
              activePage === "plans" ||
              activePage === "crypto-gateway") && (
            <div className="w-[216px] bg-[#f8fafc] border-r border-slate-200/70 flex flex-col px-2.5 py-3 shrink-0 overflow-y-auto scrollbar-none select-none relative">
              
              {/* Identity Hub logo card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col items-center justify-center mb-3.5 shrink-0">
                <KycDeepCamLogo className="w-14 h-14 mb-2.5" />
                <div className="w-full text-center">
                  <span className="text-slate-900 font-black text-[12.5px] tracking-wider block uppercase font-sans">
                    KYC DEEP CAM
                  </span>
                  <span className="text-slate-400 font-semibold text-[9px] tracking-widest block uppercase mt-0.5">
                    SECURE IDENTITY HUB
                  </span>
                </div>
              </div>

              {/* All Generators Header Row */}
              <div className="flex items-center justify-between px-0.5 mb-2.5 select-none">
                <span className="font-extrabold text-[#d97706] text-[10.5px] tracking-wider uppercase">
                  ALL GENERATORS
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  5 MODULES
                </span>
              </div>

              {/* Search Box */}
              <div className="relative mb-3 shrink-0">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={sidebarSearchQuery}
                  onChange={(e) => setSidebarSearchQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full bg-white border border-slate-200/80 rounded-xl pl-8.5 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 shadow-2xs"
                />
              </div>

              {/* Interactive Countries Sidebar Item */}
              {(sidebarSearchQuery.trim() === "" ||
                "countries".includes(sidebarSearchQuery.toLowerCase()) ||
                (selectedCountry?.name || "").toLowerCase().includes(sidebarSearchQuery.toLowerCase())) && (
                <div className="mb-2 shrink-0 relative">
                  <button
                    id="countries-trigger-btn"
                    onClick={() => {
                      if (!isSoftwareUnlocked) {
                        setShowPremiumLockModal(true);
                        return;
                      }
                      setIsCountriesDropdownOpen(!isCountriesDropdownOpen);
                    }}
                    className={`w-full flex items-center justify-between bg-white border rounded-xl px-3 py-2.5 hover:bg-slate-50 active:bg-slate-100/70 transition-all shadow-2xs cursor-pointer ${
                      isCountriesDropdownOpen ? "border-blue-400 ring-1 ring-blue-100" : "border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500 shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col items-start min-w-0">
                        <span className="text-xs font-bold text-slate-800 tracking-tight">
                          Countries
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium truncate max-w-[140px]">
                          {selectedCountry?.name === "United States"
                            ? "United States of America"
                            : selectedCountry?.name || "United States of America"}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${isCountriesDropdownOpen ? "rotate-180 text-blue-500" : ""}`} />
                  </button>
                </div>
              )}

              {/* 4 Module Cards */}
              <div className="space-y-2 flex-1 overflow-y-auto scrollbar-none pb-2">
                {filteredSidebarItems.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    id={`item-${item.id}`}
                    onClick={() => {
                      if (!isSoftwareUnlocked) {
                        setShowPremiumLockModal(true);
                        return;
                      }
                      const serviceMap: Record<string, string> = {
                        documents: "Documents",
                        facebook: "Facebook",
                        instagram: "Instagram",
                        twitter: "Twitter (X)"
                      };
                      if (serviceMap[item.id]) {
                        setService(serviceMap[item.id]);
                      }
                      setActivePage("identity-hub");
                      setIsCountriesDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between bg-white border border-slate-200/80 rounded-xl px-3 py-2.5 hover:bg-slate-50 active:bg-slate-100/70 transition-all shadow-2xs cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.icon}
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-slate-800 tracking-tight truncate">
                          {item.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>

            </div>
          )}

          {/* Floating Dropdown overlay next to Left Sidebar for Countries (PC Web Mode) */}
          {!isMobileMode &&
            (activePage === "dashboard" ||
              activePage === "plans" ||
              activePage === "crypto-gateway") &&
            isCountriesDropdownOpen && (
            <div className="absolute left-[220px] top-4 w-[255px] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col z-50 animate-in fade-in slide-in-from-left-2 duration-150 max-h-[500px]">
              
              {/* Dropdown Header & Search Box */}
              <div className="p-3 border-b border-neutral-100 bg-neutral-50/50 rounded-t-xl">
                <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-2">
                  Select Target Country
                </span>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-neutral-400" />
                  <input
                    type="text"
                    value={countrySearchQuery}
                    onChange={(e) => setCountrySearchQuery(e.target.value)}
                    placeholder="Search country..."
                    className="w-full bg-white border border-neutral-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
                    autoFocus
                  />
                </div>
              </div>

              {/* Country List (Approx. 200 items) */}
              <div className="overflow-y-auto max-h-[350px] p-1.5 space-y-0.5">
                {filteredCountries.length > 0 ? (
                  filteredCountries.map((c) => {
                    const isSelected = selectedCountry?.code === c.code;
                    return (
                      <button
                        key={c.code}
                        onClick={() => {
                          setSelectedCountry(c);
                          setIsCountriesDropdownOpen(false);
                          setCountrySearchQuery("");
                          if (auth.currentUser) {
                            setDoc(
                              doc(db, "users", auth.currentUser.uid),
                              {
                                email: (auth.currentUser.email || "").slice(0, 120),
                                selectedCountryCode: c.code.slice(0, 10),
                                updatedAt: new Date().toISOString().slice(0, 64)
                              },
                              { merge: true }
                            ).catch((err) => {
                              console.warn("Unable to sync country preference:", err);
                            });
                          }
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? "bg-blue-50 text-blue-600 font-extrabold"
                            : "text-neutral-700 hover:bg-neutral-50 active:bg-neutral-100"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-base select-none">{c.flag}</span>
                          <span>{c.name}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-blue-500" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs text-neutral-400 font-semibold">
                    No countries found
                  </div>
                )}
              </div>

              {/* Selected Country Footer Info */}
              <div className="p-2 bg-neutral-50 border-t border-neutral-100 rounded-b-xl flex items-center justify-between text-[10px] text-neutral-500 font-bold px-3">
                <span>Selected: {selectedCountry?.code}</span>
                <span>Total: {countries.length}</span>
              </div>
            </div>
          )}

          {/* Main Workspace Area (Right Panel on PC / Full Scrollable Area on Android Mobile) */}
          <div className="flex-1 bg-[#f5f7fa] relative flex flex-col overflow-hidden select-none">
            
            {/* Active page views dispatcher */}
            <div
              className={
                activePage === "global-gmail"
                  ? "flex-1 overflow-y-auto overscroll-contain bg-[#0b111b]"
                  : activePage === "cam-effect"
                    ? "flex-1 overflow-y-auto overscroll-contain bg-[#121417] flex flex-col"
                    : isMobileMode
                      ? "flex-1 overflow-y-auto overscroll-contain p-2 flex flex-col"
                      : "flex-1 overflow-y-auto p-4"
              }
            >
              {/* Android Quick Action Bar on Dashboard */}
              {isMobileMode && activePage === "dashboard" && (
                <div className="flex items-center gap-1.5 mb-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSoftwareUnlocked) {
                        setShowPremiumLockModal(true);
                        return;
                      }
                      setIsCountriesDropdownOpen(true);
                    }}
                    className="flex-1 min-w-0 min-h-[38px] flex items-center justify-between gap-2 bg-white border border-slate-200/90 rounded-xl px-2.5 py-1 shadow-2xs active:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-sm shrink-0">{selectedCountry?.flag || "🇺🇸"}</span>
                      <div className="text-left min-w-0">
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block leading-none">
                          Country
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 truncate block leading-tight mt-0.5">
                          {selectedCountry?.name || "United States"}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileGeneratorsOpen(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs active:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-amber-400" />
                    <span>Generators</span>
                  </button>
                </div>
              )}

              {/* PAGE 1: DASHBOARD */}
              {activePage === "dashboard" && (
                <DashboardView
                  onNavigate={setActivePage}
                  selectedCountry={selectedCountry}
                  onRequestAdminAccess={() => {
                    if (isAdminMasterUnlocked) {
                      setIsAdminMode(true);
                    } else {
                      setShowAdminAccessModal(true);
                    }
                  }}
                  onRequirePremiumLock={!isSoftwareUnlocked ? () => setShowPremiumLockModal(true) : undefined}
                  cpuMonitoringEnabled={systemSettings.cpuMonitoring}
                  maxConcurrentDevices={systemSettings.maxConcurrentStreams ?? 8}
                  isMobileMode={isMobileMode}
                />
              )}

              {/* SUBSCRIPTION PLANS PAGE */}
              {activePage === "plans" && (
                <SubscriptionPlansView
                  selectedPlanId={selectedPlanId}
                  selectedCurrencyId={selectedCurrencyId}
                  wallets={cryptoWallets}
                  onSelectCurrency={setSelectedCurrencyId}
                  onSelectPlanAndProceed={(planId, currencyId) => {
                    setSelectedPlanId(planId);
                    if (currencyId) setSelectedCurrencyId(currencyId);
                    setActivePage("crypto-gateway");
                  }}
                  onOpenSupport={() => setOpenSupportSignal((prev) => prev + 1)}
                  onOpenLicenseModal={() => setOpenLicenseSignal((prev) => prev + 1)}
                  isMobileMode={isMobileMode}
                />
              )}

              {/* SUBMIT & TRACKING GATEWAY: CRYPTO PURCHASE */}
              {activePage === "crypto-gateway" && (
                <CryptoGatewayView
                  selectedPlanId={selectedPlanId}
                  selectedCurrencyId={selectedCurrencyId}
                  wallets={cryptoWallets}
                  activeOrder={
                    cryptoOrders.find((o) => o.planId === selectedPlanId) ||
                    cryptoOrders[0] ||
                    null
                  }
                  onSelectCurrency={setSelectedCurrencyId}
                  onReturnToPlans={() => setActivePage("plans")}
                  onSubmitOrder={handleSubmitCryptoOrder}
                  onActivateKey={handleActivateUserLicenseKey}
                  onOpenSupport={() => setOpenSupportSignal((prev) => prev + 1)}
                  isMobileMode={isMobileMode}
                />
              )}

              {/* PAGE 2: IMG TO VID */}
              {activePage === "img-to-vid" &&
                (isMobileMode ? (
                  <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
                    <div className="flex items-center justify-between border-b border-neutral-200/70 pb-1.5 shrink-0">
                      <h2 className="text-xs font-black text-neutral-800 tracking-tight flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-emerald-600" />
                        <span>IMAGE-TO-VIDEO</span>
                      </h2>
                      <span className="text-[9.5px] font-bold text-neutral-400">60 FPS MATRIX</span>
                    </div>

                    {/* Source Frames */}
                    <div className="bg-white rounded-xl border border-neutral-200/70 p-2.5 shadow-2xs space-y-1.5 shrink-0">
                      <span className="text-[9.5px] font-bold text-neutral-500 uppercase tracking-wider block">
                        Source Frame
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { id: "mesh-drone", name: "Quadcopter", details: "3D Mesh", col: "bg-teal-500" },
                          { id: "portrait-kyc", name: "Passport", details: "Bio Face", col: "bg-blue-500" },
                          { id: "alpine-calib", name: "Alpine", details: "Focal", col: "bg-purple-500" }
                        ].map((img) => (
                          <button
                            key={img.id}
                            onClick={() => {
                              setSelectedImg(img.id);
                              setVidGenerated(false);
                            }}
                            className={`relative h-14 rounded-lg overflow-hidden border text-left flex flex-col justify-end p-1.5 transition-all cursor-pointer ${
                              selectedImg === img.id
                                ? "border-blue-500 ring-1 ring-blue-200"
                                : "border-neutral-200"
                            }`}
                          >
                            <div className={`absolute inset-0 opacity-10 ${img.col}`} />
                            <div className="relative z-10 min-w-0">
                              <span className="text-[8.5px] font-mono text-neutral-500 block font-bold leading-none">
                                {img.details}
                              </span>
                              <span className="text-[10.5px] font-black text-neutral-800 truncate block mt-0.5">
                                {img.name}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Trajectory + Velocity + Action */}
                    <div className="bg-white rounded-xl border border-neutral-200/70 p-2.5 shadow-2xs space-y-2 shrink-0">
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { id: "orbit", label: "Spherical Orbit" },
                          { id: "pan-right", label: "Lateral Pan Right" },
                          { id: "zoom-in", label: "Dolly Zoom In" },
                          { id: "tilt-up", label: "Vertical Pitch Up" }
                        ].map((traj) => (
                          <button
                            key={traj.id}
                            onClick={() => setCamTrajectory(traj.id)}
                            className={`px-2 py-1.5 text-[10.5px] rounded-lg border text-left transition-all font-semibold cursor-pointer truncate ${
                              camTrajectory === traj.id
                                ? "border-blue-500 bg-blue-50/50 text-neutral-900 font-bold"
                                : "border-neutral-200 text-neutral-600"
                            }`}
                          >
                            {traj.label}
                          </button>
                        ))}
                      </div>

                      <div>
                        <div className="flex justify-between text-[10.5px] font-bold text-neutral-600 mb-0.5">
                          <span>Motion Velocity</span>
                          <span>Scale {motionIntensity}/10</span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="10"
                          value={motionIntensity}
                          onChange={(e) => setMotionIntensity(Number(e.target.value))}
                          className="w-full accent-emerald-500 h-1 bg-neutral-100 rounded-lg cursor-pointer"
                        />
                      </div>

                      <button
                        onClick={handleGenerateVid}
                        disabled={isGeneratingVid}
                        className="w-full bg-[#ef4444] text-white py-2 rounded-xl text-xs font-bold hover:bg-red-600 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                      >
                        {isGeneratingVid ? "Synthesizing..." : "Generate 3D Camera Loop"}
                      </button>
                    </div>

                    {/* Compact Output Viewer */}
                    <div className="flex-1 min-h-[110px] bg-white rounded-xl border border-neutral-200/70 p-2.5 shadow-2xs flex flex-col items-center justify-center">
                      {isGeneratingVid ? (
                        <div className="text-center space-y-2 w-full max-w-[190px]">
                          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                          <div className="text-[11px] font-bold text-neutral-700">
                            Generating... {vidProgress}%
                          </div>
                          <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full transition-all duration-200"
                              style={{ width: `${vidProgress}%` }}
                            />
                          </div>
                        </div>
                      ) : vidGenerated ? (
                        <div className="w-full h-full flex flex-col justify-between gap-1.5">
                          <div className="bg-black rounded-lg h-[82px] relative overflow-hidden flex items-center justify-center">
                            <div className="flex items-center gap-2">
                              <Film className="w-6 h-6 text-emerald-500 animate-bounce" />
                              <span className="text-[11px] font-mono text-emerald-400 font-bold">
                                LOOP_MATRIX_OK.mp4
                              </span>
                            </div>
                            <div className="absolute bottom-1.5 right-1.5 bg-emerald-500 text-white text-[8.5px] px-1.5 py-0.5 rounded font-mono font-bold">
                              60 FPS
                            </div>
                          </div>
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => setVidGenerated(false)}
                              className="px-2.5 py-1 border border-neutral-200 rounded-lg text-[10.5px] font-bold text-neutral-600 cursor-pointer"
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const exportSummary = [
                                  `KYC DEEP CAM - Gesture Export`,
                                  `Source: ${selectedImg}`,
                                  `Trajectory: ${camTrajectory}`,
                                  `Motion Scale: ${motionIntensity}/10`,
                                  `Exported: ${new Date().toISOString()}`
                                ].join("\n");
                                const blob = new Blob([exportSummary], { type: "text/plain;charset=utf-8" });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = `LOOP_MATRIX_${selectedImg}.txt`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(url);
                              }}
                              className="px-2.5 py-1 bg-neutral-900 text-white rounded-lg text-[10.5px] font-bold cursor-pointer"
                            >
                              Save Export
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center space-y-1">
                          <Film className="w-7 h-7 text-neutral-300 mx-auto" />
                          <div className="text-[10.5px] font-bold text-neutral-500">
                            Video player idle. Select settings above.
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                <div className="space-y-4">
                  <div className="border-b border-neutral-100 pb-3">
                    <h2 className="text-sm font-black text-neutral-800 tracking-tight flex items-center gap-2">
                      <Film className="w-4 h-4 text-emerald-600" />
                      IMAGE-TO-VIDEO GENERATOR
                    </h2>
                    <p className="text-[11px] text-neutral-400 font-semibold mt-0.5">
                      Synthesize seamless camera pans and dynamic angle translations from portraits.
                    </p>
                  </div>

                  {/* Sample image selection */}
                  <div className="bg-white rounded-xl border border-neutral-200/60 p-4 shadow-sm space-y-3">
                    <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block">
                      Select Source Frame
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {[
                        { id: "mesh-drone", name: "Camera Quadcopter", details: "3D CAD Mesh", col: "bg-teal-500" },
                        { id: "portrait-kyc", name: "Facial Passport", details: "Bio Landmark", col: "bg-blue-500" },
                        { id: "alpine-calib", name: "Alpine Calibration", details: "Focal Matrix", col: "bg-purple-500" }
                      ].map((img) => (
                        <button
                          key={img.id}
                          onClick={() => {
                            setSelectedImg(img.id);
                            setVidGenerated(false);
                          }}
                          className={`group relative h-24 rounded-lg overflow-hidden border text-left flex flex-col justify-end p-2.5 transition-all cursor-pointer ${
                            selectedImg === img.id
                              ? "border-blue-500 ring-2 ring-blue-100"
                              : "border-neutral-200 hover:border-neutral-300"
                          }`}
                        >
                          <div className={`absolute inset-0 opacity-10 group-hover:opacity-15 transition-opacity ${img.col}`} />
                          <div className="relative z-10">
                            <span className="text-[10px] font-mono text-neutral-400 block font-bold">
                              {img.details}
                            </span>
                            <span className="text-xs font-black text-neutral-800 truncate block">
                              {img.name}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Trajectory Controls */}
                    <div className="bg-white rounded-xl border border-neutral-200/60 p-4 shadow-sm space-y-4 flex flex-col justify-between">
                      <div className="space-y-4">
                        <div>
                          <label className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-2">
                            Camera Angle Trajectory
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { id: "orbit", label: "Spherical Orbit" },
                              { id: "pan-right", label: "Lateral Pan Right" },
                              { id: "zoom-in", label: "Dolly Zoom In" },
                              { id: "tilt-up", label: "Vertical Pitch Up" }
                            ].map((traj) => (
                              <button
                                key={traj.id}
                                onClick={() => setCamTrajectory(traj.id)}
                                className={`px-2.5 py-2 text-xs rounded-lg border text-left transition-all font-semibold cursor-pointer ${
                                  camTrajectory === traj.id
                                    ? "border-blue-500 bg-blue-50/40 text-neutral-900 font-bold"
                                    : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                                }`}
                              >
                                {traj.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-bold text-neutral-600 mb-1">
                            <span>Motion Loop Velocity</span>
                            <span>Scale {motionIntensity}/10</span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max="10"
                            value={motionIntensity}
                            onChange={(e) => setMotionIntensity(Number(e.target.value))}
                            className="w-full accent-emerald-500 h-1 bg-neutral-100 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>

                      <button
                        onClick={handleGenerateVid}
                        disabled={isGeneratingVid}
                        className="w-full bg-[#ef4444] text-white py-2.5 rounded-xl text-xs font-bold hover:bg-red-600 transition-colors cursor-pointer shadow-sm mt-4 disabled:opacity-50"
                      >
                        {isGeneratingVid ? "Synthesizing Motion Vector..." : "Generate 3D Camera Loop"}
                      </button>
                    </div>

                    {/* Motion Video Output Viewer */}
                    <div className="bg-white rounded-xl border border-neutral-200/60 p-4 shadow-sm flex flex-col items-center justify-center min-h-[220px]">
                      {isGeneratingVid ? (
                        <div className="text-center space-y-3 w-full max-w-[200px]">
                          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                          <div className="text-xs font-bold text-neutral-700">Generating camera vectors...</div>
                          <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-emerald-500 h-full transition-all duration-200" style={{ width: `${vidProgress}%` }} />
                          </div>
                        </div>
                      ) : vidGenerated ? (
                        <div className="w-full h-full flex flex-col justify-between">
                          <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-2">
                            Generated Video Frame Loop
                          </div>
                          <div className="bg-black rounded-lg h-[160px] relative overflow-hidden flex items-center justify-center">
                            <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center p-4">
                              <Film className="w-12 h-12 text-emerald-500 animate-bounce mb-2" />
                              <span className="text-xs font-mono text-emerald-400 font-bold">LOOP_MATRIX_OK.mp4</span>
                            </div>
                            <div className="absolute bottom-2 right-2 bg-emerald-500 text-white text-[9px] px-1.5 py-0.5 rounded font-mono font-bold">
                              60 FPS
                            </div>
                          </div>
                          <div className="mt-3 flex gap-2 justify-end">
                            <button
                              onClick={() => setVidGenerated(false)}
                              className="px-3 py-1.5 border border-neutral-200 rounded-lg text-xs font-bold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                            >
                              Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const exportSummary = [
                                  `KYC DEEP CAM - Gesture Export`,
                                  `Source: ${selectedImg}`,
                                  `Trajectory: ${camTrajectory}`,
                                  `Motion Scale: ${motionIntensity}/10`,
                                  `Exported: ${new Date().toISOString()}`
                                ].join("\n");
                                const blob = new Blob([exportSummary], { type: "text/plain;charset=utf-8" });
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement("a");
                                link.href = url;
                                link.download = `LOOP_MATRIX_${selectedImg}.txt`;
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                URL.revokeObjectURL(url);
                              }}
                              className="px-3 py-1.5 bg-neutral-900 text-white rounded-lg text-xs font-bold hover:bg-black cursor-pointer"
                            >
                              Save Export
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center p-6 space-y-2">
                          <Film className="w-10 h-10 text-neutral-300 mx-auto" />
                          <div className="text-xs font-bold text-neutral-500">Video player idle. Select settings and generate.</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                ))}

              {/* PAGE 3: GLOBAL GMAIL (GMAIL TRADE WORLD) */}
              {activePage === "global-gmail" && (
                <GlobalGmailView
                  isMobileMode={isMobileMode}
                  gtwState={gtwState}
                  onUpdateGtwState={handleUpdateGtwState}
                  cryptoWallets={cryptoWallets}
                  operatorEmail={firebaseUser?.email || operatorSession?.email || undefined}
                  operatorDisplayName={
                    activeOperatorUser.name !== "Operator" ? activeOperatorUser.name : undefined
                  }
                  onSendSupportToAdmin={(text) => handleSendSupportMessage(text, "user")}
                />
              )}

              {/* PAGE 4: GALLERY */}
              {activePage === "gallery" && (
                <div
                  className={isMobileMode ? "space-y-2" : "space-y-4"}
                  onClickCapture={(e) => {
                    if (!isSoftwareUnlocked) {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowPremiumLockModal(true);
                    }
                  }}
                >
                  <div className={`border-b border-neutral-200/70 ${isMobileMode ? "pb-2 flex items-center justify-between gap-2" : "pb-3 flex flex-wrap items-center justify-between gap-2"}`}>
                    <div className="min-w-0">
                      <h2 className={`${isMobileMode ? "text-xs" : "text-sm"} font-black text-neutral-800 tracking-tight flex items-center gap-1.5`}>
                        <ImageIcon className={`${isMobileMode ? "w-3.5 h-3.5" : "w-4 h-4"} text-green-500`} />
                        MEDIA VAULT HISTORY
                      </h2>
                      {!isMobileMode && (
                        <p className="text-[11px] text-neutral-400 font-semibold mt-0.5">
                          Inspect compiled biometric outputs and liveness snapshots.
                        </p>
                      )}
                    </div>

                    {/* Filter categories */}
                    <div className={`flex ${isMobileMode ? "gap-1 bg-neutral-100 p-0.5 rounded-lg shrink-0" : "gap-1.5 bg-neutral-100 p-1 rounded-lg flex-wrap"}`}>
                      {[
                        { id: "all", label: isMobileMode ? "All" : "All Media" },
                        { id: "png", label: "Frames" },
                        { id: "mp4", label: "Video" },
                        { id: "obj", label: isMobileMode ? "CAD" : "3D CAD" }
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => setGalleryFilter(cat.id)}
                          className={`${isMobileMode ? "px-1.5 py-0.5 text-[9.5px]" : "px-2 py-1 text-[10px]"} rounded font-bold cursor-pointer ${
                            galleryFilter === cat.id ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Vault bento-grid */}
                  <div className={`grid grid-cols-2 md:grid-cols-3 ${isMobileMode ? "gap-2" : "gap-3"}`}>
                    {[
                      { id: "g1", file: "IMG_0821_Background.png", type: "png", resolution: "4K UHD", size: "12.4 MB" },
                      { id: "g2", file: "Motion_Loop_Drone.mp4", type: "mp4", resolution: "1080p", size: "45.2 MB" },
                      { id: "g3", file: "Webcam_Sensor_Mesh.obj", type: "obj", resolution: "120k Poly", size: "8.1 MB" },
                      { id: "g4", file: "Identity_Passport_Crop.png", type: "png", resolution: "8MP Raw", size: "1.2 MB" },
                      { id: "g5", file: "CAM_Shader_TealOrange.png", type: "png", resolution: "4K UHD", size: "5.4 MB" },
                      { id: "g6", file: "Calibration_Cube_Scan.obj", type: "obj", resolution: "30k Poly", size: "2.3 MB" }
                    ]
                      .filter((item) => galleryFilter === "all" || item.type === galleryFilter)
                      .filter((item) => !deletedFiles.includes(item.id))
                      .map((item) => (
                        <div key={item.id} className={`bg-white rounded-xl border border-neutral-200/60 shadow-2xs flex flex-col justify-between hover:border-neutral-300 transition-all ${isMobileMode ? "p-2.5" : "p-3 shadow-sm"}`}>
                          <div className={`flex items-start justify-between ${isMobileMode ? "mb-1" : "mb-2"}`}>
                            <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded text-white ${
                              item.type === "png" ? "bg-green-500" : item.type === "mp4" ? "bg-emerald-600" : "bg-blue-500"
                            }`}>
                              {item.type.toUpperCase()}
                            </span>
                            <button
                              onClick={() => setDeletedFiles([...deletedFiles, item.id])}
                              className="text-neutral-300 hover:text-red-500 transition-colors p-0.5 rounded hover:bg-neutral-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className={`${isMobileMode ? "text-[11px]" : "text-xs mb-1"} font-bold text-neutral-800 truncate`} title={item.file}>
                            {item.file}
                          </div>

                          <div className={`flex items-center justify-between text-[9.5px] text-neutral-400 font-bold border-t border-neutral-100 ${isMobileMode ? "pt-1.5 mt-1.5" : "pt-2 mt-2"}`}>
                            <span>{item.resolution}</span>
                            <span>{item.size}</span>
                          </div>
                        </div>
                      ))}
                    {deletedFiles.length >= 6 && (
                      <div className="col-span-full py-12 text-center text-xs text-neutral-400 font-semibold space-y-2">
                        <ImageIcon className="w-9 h-9 mx-auto opacity-30" />
                        <div>No items left in history log.</div>
                        <button
                          onClick={() => setDeletedFiles([])}
                          className="px-3 py-1.5 bg-neutral-900 text-white rounded-lg text-xs font-bold hover:bg-black mt-2 cursor-pointer"
                        >
                          Restore Vault
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PAGE 5: SMS HUB (Virtual OTP & SIM Rentals — Admin Controlled) */}
              {activePage === "cam-effect" && (
                <SmsHubView
                  isMobileMode={isMobileMode}
                  displayName={activeSmsDisplayName}
                  operatorEmail={firebaseUser?.email || operatorSession?.email || undefined}
                  cryptoWallets={cryptoWallets}
                  isSoftwareUnlocked={isSoftwareUnlocked}
                  onRequirePremiumLock={() => setShowPremiumLockModal(true)}
                  onOpenSupport={() => setOpenSupportSignal((prev) => prev + 1)}
                  onOpenPlans={() => {
                    setActivePage("plans");
                    setIsCountriesDropdownOpen(false);
                  }}
                  smsState={activeSmsWallet}
                  onUpdateSmsState={(updater) =>
                    handleOperatorUpdateSmsState(
                      activeSmsUserId,
                      activeSmsDisplayName,
                      updater
                    )
                  }
                  smsAdminConfig={smsAdminConfig}
                  rechargeRequests={activeUserSmsRecharges}
                  onSubmitRechargeRequest={(amt, method, txid, deliveryContact, screenshotPreview) =>
                    handleSubmitSmsRechargeRequest(
                      activeSmsUserId,
                      activeOperatorUser.name,
                      activeOperatorUser.email,
                      amt,
                      method,
                      txid,
                      deliveryContact,
                      screenshotPreview
                    )
                  }
                  numberOrders={activeUserSmsNumberOrders}
                  onSubmitNumberOrder={(payload) =>
                    handleSubmitSmsNumberOrder(
                      activeSmsUserId,
                      activeOperatorUser.name,
                      activeOperatorUser.email,
                      payload
                    )
                  }
                  onSyncNumberOrderUpdate={handleSyncSmsNumberOrderUpdate}
                  onUserDeleteNumberOrder={handleUserDeleteSmsNumberOrder}
                  onUserClearNumberHistory={() => handleUserClearSmsOrderHistory(activeSmsUserId)}
                  onSubmitSupportToAdmin={(topic, message) =>
                    handleSendSupportMessage(`[SMS Support - ${topic}] ${message}`, "user")
                  }
                />
              )}

              {/* PAGE 6: LIVE CAM */}
              {activePage === "live-cam" &&
                (isMobileMode ? (
                  <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
                    {/* Compact Header + Segmented View Switcher */}
                    <div className="flex items-center justify-between gap-2 border-b border-neutral-200/70 pb-1.5 shrink-0">
                      <h2 className="text-xs font-black text-neutral-800 tracking-tight flex items-center gap-1.5 truncate">
                        <Webcam className="w-3.5 h-3.5 text-neutral-800 shrink-0" />
                        <span>LIVE CAM STREAMER</span>
                      </h2>
                      <div className="flex items-center bg-neutral-200/70 p-0.5 rounded-lg shrink-0">
                        <button
                          type="button"
                          onClick={() => setMobileLiveCamTab("browser")}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            mobileLiveCamTab === "browser" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                          }`}
                        >
                          Browser
                        </button>
                        <button
                          type="button"
                          onClick={() => setMobileLiveCamTab("phone")}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            mobileLiveCamTab === "phone" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600"
                          }`}
                        >
                          Phone Proxy
                        </button>
                      </div>
                    </div>

                    {/* Compact URL Input + Connect Button Row */}
                    <div className="bg-white p-2 rounded-xl border border-neutral-200/70 shadow-2xs flex items-center gap-1.5 shrink-0">
                      <input
                        type="text"
                        value={liveCamUrl}
                        onClick={(e) => {
                          if (!isSoftwareUnlocked) {
                            e.currentTarget.blur();
                            setShowPremiumLockModal(true);
                          }
                        }}
                        onFocus={(e) => {
                          if (!isSoftwareUnlocked) {
                            e.currentTarget.blur();
                            setShowPremiumLockModal(true);
                          }
                        }}
                        onChange={(e) => {
                          if (!isSoftwareUnlocked) {
                            setShowPremiumLockModal(true);
                            return;
                          }
                          setLiveCamUrl(e.target.value);
                        }}
                        placeholder="Paste website URL..."
                        className="flex-1 min-w-0 bg-neutral-50 border border-neutral-300 rounded-lg px-2.5 py-1.5 text-[11px] text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#0078d7] font-mono"
                      />
                      <button
                        onClick={handleLiveCamConnect}
                        disabled={isSoftwareUnlocked && (!systemSettings.liveCapture || liveCamStatus === "Connecting...")}
                        className={`px-3 py-1.5 text-[11px] font-bold rounded-lg border shrink-0 transition-all ${
                          isSoftwareUnlocked && (!systemSettings.liveCapture || liveCamStatus === "Connecting...")
                            ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed"
                            : liveCamStatus === "Disconnected"
                              ? "bg-neutral-900 border-neutral-800 text-white cursor-pointer"
                              : "bg-white border-red-300 text-red-600 cursor-pointer"
                        }`}
                      >
                        {!systemSettings.liveCapture
                          ? "Paused"
                          : liveCamStatus === "Connecting..."
                            ? "..."
                            : liveCamStatus === "Disconnected"
                              ? "Connect"
                              : "Disconnect"}
                      </button>
                    </div>

                    {!systemSettings.liveCapture && (
                      <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold shrink-0">
                        Live Capture is paused by administrator.
                      </div>
                    )}

                    {/* Main Active Viewport (fills remaining screen height cleanly) */}
                    {mobileLiveCamTab === "browser" ? (
                      <div className="flex-1 min-h-[240px] flex flex-col bg-white rounded-xl border border-neutral-200/70 shadow-2xs overflow-hidden">
                        <div className="bg-neutral-50 border-b border-neutral-200/80 px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <div className="flex gap-1 shrink-0">
                              <div className="w-2 h-2 rounded-full bg-[#ff5f56]" />
                              <div className="w-2 h-2 rounded-full bg-[#ffbd2e]" />
                              <div className="w-2 h-2 rounded-full bg-[#27c93f]" />
                            </div>
                            <div className="bg-white border border-neutral-300 rounded px-2 py-0.5 flex items-center gap-1 text-[10px] text-neutral-600 font-mono min-w-0 flex-1">
                              <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                              <span className="truncate text-neutral-700 font-semibold">
                                {liveCamStatus === "Ready" ? (liveCamUrl || "https://kyc-gateway.secure/session_8812a") : "about:blank"}
                              </span>
                            </div>
                          </div>
                          <span className="text-[9px] font-mono text-neutral-400 font-bold shrink-0">v1.02</span>
                        </div>

                        <div className="flex-1 flex items-center justify-center p-2.5 bg-neutral-100 min-h-0">
                          <div className="border border-neutral-200 bg-white shadow-xs rounded-lg h-full w-full max-w-[300px] overflow-hidden flex flex-col justify-between">
                            {liveCamStatus === "Disconnected" ? (
                              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2.5">
                                <div className="w-10 h-10 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center">
                                  <Globe className="w-5 h-5 text-neutral-300" />
                                </div>
                                <div>
                                  <h3 className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">
                                    Browser Standby
                                  </h3>
                                  <p className="text-[9.5px] text-neutral-400 font-semibold mt-0.5">
                                    Enter target website URL above and tap Connect.
                                  </p>
                                </div>
                                <div className="w-full max-w-[200px] bg-neutral-50 p-2 rounded-lg border border-neutral-200/50 text-left space-y-0.5 text-[9px] text-neutral-500 font-bold">
                                  <div className="flex gap-1.5 items-center"><span className="text-emerald-500">✔</span><span>Dynamic Sandbox</span></div>
                                  <div className="flex gap-1.5 items-center"><span className="text-emerald-500">✔</span><span>Camera Injection</span></div>
                                  <div className="flex gap-1.5 items-center"><span className="text-emerald-500">✔</span><span>Face Mesh Diagnostics</span></div>
                                </div>
                              </div>
                            ) : liveCamStatus === "Connecting..." || liveCamStatus === "Connected" || liveCamStatus === "Loading..." ? (
                              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2">
                                <RotateCw className="w-7 h-7 text-[#0078d7] animate-spin" />
                                <h3 className="text-[11px] font-bold text-neutral-700 uppercase tracking-widest">
                                  {liveCamStatus}
                                </h3>
                              </div>
                            ) : (
                              <div className="flex-1 flex flex-col h-full justify-between">
                                <div className="bg-neutral-900 text-white px-2.5 py-1.5 flex items-center justify-between shrink-0">
                                  <span className="text-[8.5px] font-black tracking-widest uppercase text-emerald-400">
                                    KYC MATRIX PIPELINE
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[8px] font-bold">
                                    SECURE
                                  </span>
                                </div>
                                <div className="flex-1 p-2.5 flex flex-col justify-between bg-neutral-50 min-h-0">
                                  <div className="bg-white rounded-lg border border-neutral-200 p-2 flex items-center gap-3 relative">
                                    <div className="w-12 h-12 rounded-full bg-neutral-100 border border-dashed border-emerald-500/50 flex items-center justify-center shrink-0">
                                      <svg className="w-7 h-7 text-neutral-400" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                      </svg>
                                    </div>
                                    <div className="min-w-0">
                                      <span className="text-[10px] font-black text-neutral-800 block uppercase">Identity Matcher</span>
                                      <span className="text-[8.5px] font-mono text-emerald-600 font-bold block">Confidence: 98.42%</span>
                                      <span className="text-[8px] text-neutral-400 font-mono block">Proxy: 127.0.0.1:8112</span>
                                    </div>
                                  </div>
                                  <div className="bg-neutral-900 rounded-lg p-2 font-mono text-[8px] text-emerald-400 space-y-0.5">
                                    <div>[info] Tunnel handshake validated (18ms)</div>
                                    <div className="text-emerald-300">[matrix] Landmarks plotted. Stream running.</div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 min-h-[240px] flex items-center justify-center bg-white rounded-xl border border-neutral-200/70 p-2.5 shadow-2xs">
                        <div className="relative w-[195px] h-full max-h-[275px] bg-neutral-950 rounded-[28px] p-1.5 border-4 border-neutral-800 flex flex-col overflow-hidden shadow-md">
                          <div className="flex-1 bg-white rounded-[20px] overflow-hidden flex flex-col p-2.5 justify-between bg-neutral-50 text-center">
                            <div className="text-[8px] font-bold text-neutral-500 font-mono flex justify-between">
                              <span>9:41</span>
                              <span>5G</span>
                            </div>
                            {liveCamStatus === "Disconnected" ? (
                              <div className="my-auto space-y-1.5">
                                <p className="text-[9.5px] font-black text-neutral-400 uppercase tracking-widest">PROXY OFFLINE</p>
                                <p className="text-[8px] text-neutral-400 font-bold uppercase">Tap Connect above</p>
                              </div>
                            ) : liveCamStatus === "Ready" ? (
                              <div className="my-auto space-y-1.5">
                                <div className="w-11 h-11 rounded-full border border-emerald-500 bg-emerald-50/30 mx-auto flex items-center justify-center">
                                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div className="text-[9px] font-black text-neutral-700 uppercase">LIVE PROXY ACTIVE</div>
                                <div className="text-[8px] font-mono text-emerald-600 font-bold">60.0 FPS · 18ms</div>
                              </div>
                            ) : (
                              <div className="my-auto space-y-1.5">
                                <RotateCw className="w-6 h-6 text-indigo-500 animate-spin mx-auto" />
                                <p className="text-[9px] font-extrabold text-neutral-800 uppercase">{liveCamStatus}</p>
                              </div>
                            )}
                            <div className="w-12 h-1 bg-neutral-300 mx-auto rounded-full" />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Compact Status Footer */}
                    <div className="bg-white border border-neutral-200/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] font-bold text-neutral-600 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <div
                          className={`w-2 h-2 rounded-full ${
                            liveCamStatus === "Disconnected"
                              ? "bg-neutral-400"
                              : liveCamStatus === "Ready"
                                ? "bg-emerald-500"
                                : "bg-indigo-500 animate-pulse"
                          }`}
                        />
                        <span>{liveCamStatus}</span>
                      </div>
                      <span className="font-mono text-[9px] text-neutral-400">
                        PROXY: {liveCamStatus === "Ready" ? "ACTIVE" : "STANDBY"} · {liveCamStatus === "Ready" ? "60 FPS" : "0 FPS"}
                      </span>
                    </div>
                  </div>
                ) : (
                <div className="space-y-4">
                  {/* Page Header */}
                  <div className="border-b border-neutral-100 pb-3 select-none">
                    <h2 className="text-sm font-black text-neutral-800 tracking-tight flex items-center gap-2">
                      <Webcam className="w-4 h-4 text-neutral-800" />
                      LIVE CAM SESSION STREAMER
                    </h2>
                    <p className="text-[11px] text-neutral-400 font-semibold mt-0.5">
                      Establish real-time connections, stream, and manage live browser targets on virtual sandboxes.
                    </p>
                  </div>

                  {/* Main Desktop Workspace */}
                  <div className="grid grid-cols-12 gap-6 items-start">
                    
                    {/* LEFT PANEL */}
                    <div className="col-span-12 md:col-span-4 space-y-4">
                      {/* URL / Session Input */}
                      <div className="flex flex-col bg-white p-4 rounded-xl border border-neutral-200/60 shadow-sm space-y-3">
                        <div className="flex flex-col">
                          <label className="text-xs font-bold text-neutral-700 font-sans tracking-wide mb-1.5 select-none">
                            URL / Session URL
                          </label>
                          <input
                            type="text"
                            value={liveCamUrl}
                            onClick={(e) => {
                              if (!isSoftwareUnlocked) {
                                e.currentTarget.blur();
                                setShowPremiumLockModal(true);
                              }
                            }}
                            onFocus={(e) => {
                              if (!isSoftwareUnlocked) {
                                e.currentTarget.blur();
                                setShowPremiumLockModal(true);
                              }
                            }}
                            onChange={(e) => {
                              if (!isSoftwareUnlocked) {
                                setShowPremiumLockModal(true);
                                return;
                              }
                              setLiveCamUrl(e.target.value);
                            }}
                            placeholder="Paste any website URL..."
                            className="w-full bg-white border border-neutral-300 rounded-md px-3 py-1.5 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#0078d7] focus:ring-1 focus:ring-[#0078d7]/50 font-mono shadow-inner"
                          />
                        </div>

                        {!systemSettings.liveCapture && (
                          <div className="px-2.5 py-2 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10.5px] font-bold">
                            Live Capture is paused by administrator.
                          </div>
                        )}

                        <button
                          onClick={handleLiveCamConnect}
                          disabled={isSoftwareUnlocked && (!systemSettings.liveCapture || liveCamStatus === "Connecting...")}
                          className={`w-full py-2 text-xs font-bold rounded-md shadow-sm transition-all border ${
                            isSoftwareUnlocked && (!systemSettings.liveCapture || liveCamStatus === "Connecting...")
                              ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed"
                              : liveCamStatus === "Disconnected"
                                ? "bg-neutral-900 border-neutral-800 hover:bg-black text-white cursor-pointer"
                                : "bg-white border-neutral-300 hover:border-red-500 hover:text-red-600 active:bg-neutral-50 text-neutral-800 cursor-pointer"
                          }`}
                        >
                          {!systemSettings.liveCapture
                            ? "Live Capture Paused"
                            : liveCamStatus === "Connecting..."
                              ? "Connecting..."
                              : liveCamStatus === "Disconnected"
                                ? "Connect Now"
                                : "Disconnect"}
                        </button>
                      </div>

                      {/* Mobile device preview */}
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-2 select-none">
                          Smartphone Proxy Preview
                        </span>
                        
                        <div className="relative w-full max-w-[240px] h-[340px] bg-neutral-950 rounded-[36px] p-2 border-[5px] border-neutral-800 flex flex-col overflow-hidden shadow-lg select-none">
                          {/* Notch / Speaker block */}
                          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-3.5 bg-neutral-950 rounded-b-xl z-20 flex items-center justify-center">
                            <div className="w-8 h-1 bg-neutral-800 rounded-full" />
                            <div className="w-1.5 h-1.5 bg-neutral-900 rounded-full ml-1.5" />
                          </div>

                          {/* Screen wrapper */}
                          <div className="flex-1 bg-white rounded-[24px] overflow-hidden relative flex flex-col border border-neutral-900/10">
                            
                            {/* StatusBar */}
                            <div className="h-5 bg-neutral-50 px-3 flex items-center justify-between text-[8px] font-bold text-neutral-500 font-mono shrink-0 pt-0.5">
                              <span>9:41</span>
                              <div className="flex items-center gap-0.5">
                                <span>5G</span>
                                <div className="w-3.5 h-1.5 border border-neutral-400 rounded-2xs p-0.25 flex items-center">
                                  <div className="h-full w-full bg-neutral-600 rounded-3xs" />
                                </div>
                              </div>
                            </div>

                            {/* Screen content */}
                            <div className="flex-1 flex flex-col p-2.5 relative overflow-y-auto scrollbar-none justify-between bg-neutral-50">
                              {liveCamStatus === "Disconnected" ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center p-3 space-y-2 animate-in fade-in duration-200">
                                  <div className="w-9 h-9 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center shadow-2xs">
                                    <svg className="w-4.5 h-4.5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                    </svg>
                                  </div>
                                  <div className="space-y-1">
                                    <p className="text-[9px] font-black text-neutral-400 uppercase tracking-widest">
                                      PROXY OFFLINE
                                    </p>
                                    <p className="text-[8px] text-neutral-400 font-bold leading-normal uppercase">
                                      Enter website URL and press Connect Now
                                    </p>
                                  </div>
                                </div>
                              ) : liveCamStatus === "Connecting..." || liveCamStatus === "Connected" || liveCamStatus === "Loading..." ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 animate-in fade-in duration-200">
                                  <RotateCw className="w-6 h-6 text-indigo-500 animate-spin" />
                                  <div className="space-y-0.5">
                                    <p className="text-[9px] font-extrabold text-neutral-800 uppercase tracking-widest">
                                      {liveCamStatus.toUpperCase()}
                                    </p>
                                    <p className="text-[7.5px] text-neutral-400 font-bold uppercase tracking-wider">
                                      Negotiating Security Handshake
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                // Ready state!
                                <div className="flex-1 flex flex-col animate-in fade-in duration-300 h-full justify-between">
                                  {/* Mobile address bar */}
                                  <div className="bg-white border border-neutral-200 rounded-md p-1 flex items-center gap-1 shadow-2xs mb-2 text-[7.5px] font-mono text-neutral-500">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span className="truncate max-w-[130px] font-semibold text-neutral-700">
                                      {liveCamUrl || "kyc-gateway.secure"}
                                    </span>
                                  </div>

                                  {/* Simulated web content */}
                                  <div className="flex-1 bg-white rounded-lg border border-neutral-200 p-2 flex flex-col justify-between text-center min-h-0">
                                    <div className="border-b border-neutral-100 pb-1.5 mb-1 text-[8px] font-black text-neutral-700 tracking-wider uppercase">
                                      LIVE VERIFICATION
                                    </div>

                                    {/* Face matrix tracker */}
                                    <div className="relative my-1 flex justify-center">
                                      <div className="w-14 h-14 rounded-full border border-emerald-500 bg-emerald-50/20 flex items-center justify-center relative overflow-hidden">
                                        <svg className="w-8 h-8 text-emerald-600" fill="currentColor" viewBox="0 0 24 24">
                                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                        </svg>
                                        <div className="absolute inset-0 border-2 border-emerald-500/30 rounded-full animate-ping" />
                                      </div>
                                    </div>

                                    {/* User specs list */}
                                    <div className="space-y-0.5 text-left bg-neutral-50 p-1.5 rounded-md border border-neutral-100 text-[7.5px] font-bold">
                                      <div className="flex justify-between border-b border-neutral-100 py-0.5">
                                        <span className="text-neutral-400">PROXY:</span>
                                        <span className="text-neutral-700 font-black">ACTIVE</span>
                                      </div>
                                      <div className="flex justify-between py-0.5">
                                        <span className="text-neutral-400">FPS:</span>
                                        <span className="text-neutral-700 font-black">60.00</span>
                                      </div>
                                    </div>

                                    <div className="mt-1">
                                      <span className="text-[6.5px] text-neutral-400 font-mono block uppercase">
                                        Session Signal Code
                                      </span>
                                      <span className="text-[7.5px] text-neutral-600 font-mono font-bold truncate block">
                                        #HSH-99238812A
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Home Bar */}
                            <div className="h-3 bg-neutral-50 relative shrink-0">
                              <div className="w-14 h-0.75 bg-neutral-300 absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full" />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT PANEL */}
                    <div className="col-span-12 md:col-span-8 flex flex-col">
                      <div className="flex flex-col bg-white rounded-xl border border-neutral-200/60 shadow-sm overflow-hidden h-[390px] md:h-[480px]">
                        
                        {/* Windows 11 fluent style browser bar */}
                        <div className="bg-neutral-50 border-b border-neutral-200/80 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 select-none shrink-0">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {/* Windows Window Buttons */}
                            <div className="flex gap-1.5 mr-1 sm:mr-2 shrink-0">
                              <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
                              <div className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
                              <div className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
                            </div>
                            
                            {/* Navigation controls */}
                            <div className="hidden sm:flex items-center gap-1 text-neutral-400 mr-2 shrink-0">
                              <span className="p-1 hover:bg-neutral-100 rounded-sm cursor-pointer text-xs font-bold">&lt;</span>
                              <span className="p-1 hover:bg-neutral-100 rounded-sm cursor-pointer text-xs font-bold">&gt;</span>
                              <span className="p-1 hover:bg-neutral-100 rounded-sm cursor-pointer text-xs">⟳</span>
                            </div>

                            {/* Browser Address Bar */}
                            <div className="bg-white border border-neutral-300 rounded px-2.5 py-0.5 flex items-center gap-1.5 text-[10.5px] text-neutral-600 font-mono min-w-0 flex-1 md:flex-none md:w-[320px] max-w-[360px] shadow-2xs">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate text-neutral-700 font-semibold">
                                {liveCamStatus === "Ready" ? (liveCamUrl || "https://kyc-gateway.secure/session_8812a") : "about:blank"}
                              </span>
                            </div>
                          </div>

                          <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono text-neutral-400 font-bold shrink-0">
                            <span>VIRTUAL_ENV: v1.02</span>
                          </div>
                        </div>

                        {/* Large Portrait Browser Viewport */}
                        <div className="flex-1 flex items-center justify-center p-6 bg-neutral-100 overflow-y-auto scrollbar-none relative">
                          <div className="border border-neutral-200 bg-white shadow-md rounded-md h-full aspect-[3/4] max-w-[340px] w-full relative overflow-hidden flex flex-col justify-between">
                            {liveCamStatus === "Disconnected" ? (
                              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4 animate-in fade-in duration-200">
                                <div className="w-14 h-14 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center shadow-xs">
                                  <Globe className="w-7 h-7 text-neutral-300" />
                                </div>
                                <div className="space-y-1.5 max-w-xs">
                                  <h3 className="text-xs font-bold text-neutral-600 uppercase tracking-widest">
                                    Browser Standby
                                  </h3>
                                  <p className="text-[10px] text-neutral-400 font-bold leading-normal uppercase">
                                    Ready to load virtual workspace. Enter target website session and connect.
                                  </p>
                                </div>
                                
                                <div className="w-full max-w-[220px] bg-neutral-50/80 p-2.5 rounded-lg border border-neutral-200/40 text-left space-y-1 text-[9px] text-neutral-500 font-bold">
                                  <div className="flex gap-1.5 items-center">
                                    <span className="text-emerald-500">✔</span>
                                    <span>Dynamic Browser Sandbox</span>
                                  </div>
                                  <div className="flex gap-1.5 items-center">
                                    <span className="text-emerald-500">✔</span>
                                    <span>Simulated Camera Injection</span>
                                  </div>
                                  <div className="flex gap-1.5 items-center">
                                    <span className="text-emerald-500">✔</span>
                                    <span>Real-Time Face Mesh Diagnostics</span>
                                  </div>
                                </div>
                              </div>
                            ) : liveCamStatus === "Connecting..." || liveCamStatus === "Connected" || liveCamStatus === "Loading..." ? (
                              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4 animate-in fade-in duration-200">
                                <RotateCw className="w-8 h-8 text-[#0078d7] animate-spin" />
                                <div className="space-y-1.5">
                                  <h3 className="text-xs font-bold text-neutral-700 uppercase tracking-widest">
                                    Loading Virtual Session
                                  </h3>
                                  <p className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">
                                    Resolving Domain & Proxy Matrices
                                  </p>
                                </div>
                              </div>
                            ) : (
                              // Ready State - Full High-Fidelity Portrait Browser Page!
                              <div className="flex-1 flex flex-col animate-in fade-in duration-300 h-full">
                                {/* Top Browser Hub Accent */}
                                <div className="bg-gradient-to-r from-neutral-900 to-neutral-800 text-white p-3 shadow-xs flex items-center justify-between shrink-0">
                                  <div>
                                    <span className="text-[9px] font-black tracking-widest uppercase block text-emerald-400">
                                      KYC MATRIX PIPELINE
                                    </span>
                                    <span className="text-[7.5px] opacity-80 block font-mono">
                                      SESSION STREAM LIVE
                                    </span>
                                  </div>
                                  <div className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-[8px] font-bold tracking-wider uppercase border border-emerald-500/30">
                                    SECURE
                                  </div>
                                </div>

                                {/* Main browser frame viewport content */}
                                <div className="flex-1 p-3.5 flex flex-col justify-between overflow-y-auto scrollbar-none bg-neutral-50 min-h-0">
                                  {/* Biometric Scan Frame simulation */}
                                  <div className="bg-white rounded-lg border border-neutral-200 p-3 flex flex-col items-center justify-center text-center relative shadow-2xs">
                                    {/* Scanning frame target markers */}
                                    <div className="absolute top-2.5 left-2.5 w-3 h-3 border-t-2 border-l-2 border-emerald-500" />
                                    <div className="absolute top-2.5 right-2.5 w-3 h-3 border-t-2 border-r-2 border-emerald-500" />
                                    <div className="absolute bottom-2.5 left-2.5 w-3 h-3 border-b-2 border-l-2 border-emerald-500" />
                                    <div className="absolute bottom-2.5 right-2.5 w-3 h-3 border-b-2 border-r-2 border-emerald-500" />

                                    {/* Scan Area Face Silhouette */}
                                    <div className="w-18 h-18 rounded-full bg-neutral-100 border-2 border-dashed border-emerald-500/40 flex items-center justify-center overflow-hidden relative">
                                      <svg className="w-12 h-12 text-neutral-400" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                      </svg>
                                      {/* Laser sweep animation */}
                                      <div className="absolute left-0 right-0 h-0.5 bg-emerald-500/60 top-1/2 shadow-sm animate-bounce" />
                                    </div>

                                    <div className="mt-2.5 space-y-0.5">
                                      <span className="text-[10px] font-black text-neutral-800 block uppercase tracking-wide">
                                        Identity Hub Matcher
                                      </span>
                                      <span className="text-[8.5px] font-mono text-emerald-600 font-bold block uppercase tracking-wider">
                                        Confidence: 98.42% SUCCESS
                                      </span>
                                    </div>
                                  </div>

                                  {/* Network/Proxy Pipeline Stats */}
                                  <div className="w-full space-y-1.5 text-left bg-white p-3 rounded-lg border border-neutral-200 text-[8.5px] font-sans my-2.5 shadow-2xs">
                                    <div className="flex justify-between items-center py-0.5 border-b border-neutral-100">
                                      <span className="text-neutral-400 font-bold uppercase">Proxy Address:</span>
                                      <span className="text-neutral-700 font-mono font-bold">127.0.0.1:8112</span>
                                    </div>
                                    <div className="flex justify-between items-center py-0.5 border-b border-neutral-100">
                                      <span className="text-neutral-400 font-bold uppercase">DNS Match status:</span>
                                      <span className="text-emerald-600 font-black">VALIDATED</span>
                                    </div>
                                    <div className="flex justify-between items-center py-0.5 border-b border-neutral-100">
                                      <span className="text-neutral-400 font-bold uppercase">Region Target:</span>
                                      <span className="text-neutral-700 font-black uppercase">
                                        {selectedCountry ? selectedCountry.name : "GLOBAL"}
                                      </span>
                                    </div>
                                    <div className="flex justify-between items-center py-0.5">
                                      <span className="text-neutral-400 font-bold uppercase">Active Gateway:</span>
                                      <span className="text-[#0078d7] font-mono font-bold">TUNNEL-SSL/256</span>
                                    </div>
                                  </div>

                                  {/* Real-time incoming logs */}
                                  <div className="bg-neutral-900 rounded-lg p-2.5 font-mono text-[7.5px] text-emerald-400 space-y-1 h-[80px] overflow-y-auto scrollbar-none border border-neutral-800">
                                    <div className="opacity-80">[info] Initializing socket proxy connection...</div>
                                    <div className="opacity-80">[info] Secure gateway handshake completed successfully.</div>
                                    <div className="text-white">[success] Target browser session calibrated in 18ms.</div>
                                    <div className="text-emerald-300">[matrix] Face landmarks plotted correctly. Stream running.</div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Windows 11 style bottom progress/status bar */}
                        <div className="bg-neutral-50 border-t border-neutral-200 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-neutral-600 select-none shrink-0 font-sans">
                          <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full ${
                              liveCamStatus === "Disconnected" ? "bg-neutral-400" :
                              liveCamStatus === "Connecting..." ? "bg-amber-500 animate-pulse" :
                              liveCamStatus === "Connected" ? "bg-blue-500" :
                              liveCamStatus === "Loading..." ? "bg-indigo-500 animate-pulse" :
                              "bg-emerald-500"
                            }`} />
                            <span className="text-neutral-700">{liveCamStatus}</span>
                          </div>

                          {/* Progress Line */}
                          {(liveCamStatus !== "Disconnected" && liveCamStatus !== "Ready") && (
                            <div className="flex-1 max-w-xs mx-6">
                              <div className="w-full bg-neutral-200 h-1 rounded-full overflow-hidden">
                                <div 
                                  className="bg-[#0078d7] h-full transition-all duration-300 rounded-full" 
                                  style={{ width: `${liveCamProgress}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-3 text-[9px] font-mono text-neutral-400 font-bold">
                            <span>SECURE PROXY: {liveCamStatus === "Ready" ? "ACTIVE" : "STANDBY"}</span>
                            <span>LATENCY: {liveCamStatus === "Ready" ? "18ms" : "--"}</span>
                            <span>FPS: {liveCamStatus === "Ready" ? "60.0" : "0"}</span>
                          </div>
                        </div>

                      </div>
                    </div>

                  </div>
                </div>
                ))}

              {/* PAGE 7: IDENTITY HUB */}
              {activePage === "identity-hub" &&
                (isMobileMode ? (
                  <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
                    {/* Shared hidden file input */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            if (event.target?.result) {
                              if (verificationIntervalRef.current) {
                                clearInterval(verificationIntervalRef.current);
                                verificationIntervalRef.current = null;
                              }
                              setIsVerifying(false);
                              setShowCompletedDialog(false);
                              setPreviewImage(event.target.result as string);
                              setVerificationProgress(0);
                              setVerificationTimeRemaining(120);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      accept="image/*"
                      className="hidden"
                    />

                    {/* Row 1: Token & Service side-by-side */}
                    <div className="grid grid-cols-2 gap-1.5 shrink-0">
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-neutral-700 mb-0.5 select-none">Token</label>
                        <input
                          type="text"
                          value={token}
                          onChange={(e) => setToken(e.target.value)}
                          onClick={handleTokenBoxClick}
                          placeholder="Validation token..."
                          className="w-full bg-white border border-neutral-300 rounded-lg px-2 py-1 text-[11px] text-neutral-800 focus:outline-none focus:border-[#0078d7] font-mono"
                        />
                      </div>
                      <div className="flex flex-col">
                        <label className="text-[10px] font-bold text-neutral-700 mb-0.5 select-none">Service</label>
                        <div className="relative">
                          <select
                            value={service}
                            onChange={(e) => setService(e.target.value)}
                            className="w-full bg-[#f3f3f3] border border-neutral-300 rounded-lg px-2 py-1 text-[11px] text-neutral-800 font-semibold focus:outline-none focus:border-[#0078d7] appearance-none pr-6"
                          >
                            {["Tinder", "Bumble", "Grindr", "Badoo", "Hinge", "OkCupid", "Match", "Zoosk", "Facebook", "Instagram", "Twitter (X)", "Documents"].map((srv) => (
                              <option key={srv} value={srv}>
                                {srv}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-neutral-500 absolute right-1.5 top-2 pointer-events-none" />
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Device Proxy Status + Connect Now + View Toggle */}
                    <div className="bg-white border border-neutral-200/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${isConnected ? "bg-emerald-500" : isConnecting ? "bg-amber-500 animate-pulse" : "bg-neutral-400"}`} />
                        <span className="text-[10.5px] font-bold text-neutral-800 truncate">
                          {service}: {isConnected ? "Connected" : isConnecting ? "Connecting" : "Standby"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setMobileIdentityPreviewDevice((prev) => !prev)}
                          className="px-2 py-1 rounded-lg border border-neutral-200 bg-neutral-50 text-[10px] font-bold text-neutral-700 cursor-pointer"
                        >
                          {mobileIdentityPreviewDevice ? "Photo" : "Phone"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isSoftwareUnlocked) {
                              setShowPremiumLockModal(true);
                              return;
                            }
                            if (isConnecting) return;
                            if (isConnected) {
                              setIsConnected(false);
                              return;
                            }
                            setIsConnecting(true);
                            setTimeout(() => {
                              setIsConnecting(false);
                              setIsConnected(true);
                            }, 1500);
                          }}
                          disabled={isSoftwareUnlocked && isConnecting}
                          className={`px-2.5 py-1 text-[10.5px] font-bold rounded-lg border transition-all ${
                            isConnected
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700 cursor-pointer"
                              : isConnecting
                                ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed"
                                : "bg-neutral-900 border-neutral-900 text-white cursor-pointer"
                          }`}
                        >
                          {isConnecting ? "..." : isConnected ? "Connected ✔" : "Connect"}
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Photo Action Header (Browse & Run) */}
                    <div className="flex items-center justify-between shrink-0">
                      <span className="text-xs font-bold text-neutral-900 select-none">
                        {mobileIdentityPreviewDevice ? "Smartphone Proxy Preview" : "Photo"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileIdentityPreviewDevice(false);
                            fileInputRef.current?.click();
                          }}
                          className="px-3.5 py-1 bg-[#e1e1e1] hover:bg-[#e5e5e5] border border-[#adadad] text-xs font-semibold text-neutral-800 rounded-md cursor-pointer"
                        >
                          Browse
                        </button>
                        <button
                          type="button"
                          onClick={handleRunVerification}
                          disabled={isSoftwareUnlocked && (isVerifying || !previewImage)}
                          className={`px-3.5 py-1 border border-[#adadad] text-xs font-semibold rounded-md transition-all ${
                            isSoftwareUnlocked && (isVerifying || !previewImage)
                              ? "bg-[#f3f3f3] border-neutral-300 text-neutral-400 cursor-not-allowed"
                              : "bg-[#e1e1e1] hover:bg-[#e5e5e5] text-neutral-800 cursor-pointer"
                          }`}
                        >
                          {isVerifying ? "Running..." : "Run"}
                        </button>
                      </div>
                    </div>

                    {/* Row 4: Main Center Preview (Photo OR Device Simulator) filling remaining screen */}
                    <div className="flex-1 min-h-[180px] flex select-none">
                      {mobileIdentityPreviewDevice ? (
                        <div className="w-full h-full flex items-center justify-center bg-white border border-neutral-200/80 rounded-xl p-2">
                          <div className="relative w-[195px] h-full max-h-[260px] bg-neutral-950 rounded-[28px] p-1.5 border-4 border-neutral-800 flex flex-col overflow-hidden shadow-md">
                            <div className="flex-1 bg-white rounded-[20px] overflow-hidden flex flex-col p-2.5 justify-between text-center">
                              <div className="text-[8px] font-bold text-neutral-500 font-mono flex justify-between">
                                <span>9:41</span>
                                <span>5G</span>
                              </div>
                              {isConnecting ? (
                                <div className="my-auto space-y-1.5">
                                  <RotateCw className="w-6 h-6 text-emerald-500 animate-spin mx-auto" />
                                  <p className="text-[9px] font-extrabold text-neutral-800 uppercase">CONNECTING...</p>
                                </div>
                              ) : isConnected ? (
                                <div className="my-auto space-y-1.5">
                                  <div className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[9px] font-black uppercase">
                                    {service} CONNECTED
                                  </div>
                                  <p className="text-xs font-black text-neutral-800">Alex Mercer, 28</p>
                                  <p className="text-[8.5px] font-mono text-emerald-600 font-bold">
                                    Region: {selectedCountry ? selectedCountry.name : "GLOBAL"}
                                  </p>
                                </div>
                              ) : (
                                <div className="my-auto space-y-1">
                                  <p className="text-[9.5px] font-black text-neutral-400 uppercase">DEVICE STANDBY</p>
                                  <p className="text-[8px] text-neutral-400 font-bold">TAP CONNECT ABOVE</p>
                                </div>
                              )}
                              <div className="w-12 h-1 bg-neutral-300 mx-auto rounded-full" />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="border border-neutral-300 bg-white w-full h-full relative rounded-xl overflow-hidden shadow-inner flex items-center justify-center">
                          {previewImage ? (
                            <div className="w-full h-full relative flex items-center justify-center">
                              <img
                                src={previewImage}
                                alt="Verification Preview"
                                className="w-full h-full object-cover select-none pointer-events-none"
                                referrerPolicy="no-referrer"
                              />
                              {isVerifying && (
                                <div className="absolute inset-0 pointer-events-none">
                                  <div
                                    className="absolute left-0 right-0 h-1 bg-[#ef4444] shadow-[0_0_15px_#ef4444] opacity-80"
                                    style={{
                                      animation: "scan-animation 3s linear infinite",
                                      top: `${(verificationProgress * 5) % 100}%`
                                    }}
                                  />
                                  <div className="absolute inset-0 border-2 border-emerald-500/20 animate-pulse" />
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              onClick={() => fileInputRef.current?.click()}
                              className="flex flex-col items-center justify-center text-center p-4 space-y-2 cursor-pointer w-full h-full"
                            >
                              <div className="w-10 h-10 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center text-neutral-400">
                                <Upload className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="text-xs font-bold text-neutral-500">Browse to select an image</p>
                                <p className="text-[9.5px] text-neutral-400 font-semibold uppercase tracking-wider mt-0.5">
                                  Portrait Scanner Active
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Row 5: Bottom Progress & Time */}
                    <div className="border-t border-neutral-200/60 pt-1.5 flex items-center gap-2 select-none shrink-0">
                      <div className="flex-1 bg-[#eaeaea] border border-neutral-300 h-5 rounded-md overflow-hidden relative flex items-center justify-center">
                        <div
                          className="bg-[#00a300] h-full transition-all duration-300 absolute left-0 top-0"
                          style={{ width: `${verificationProgress}%` }}
                        />
                        <span className="relative z-10 text-[10.5px] font-bold text-neutral-800">
                          {Math.round(verificationProgress)}%
                        </span>
                      </div>
                      <div className="text-[10.5px] font-semibold text-neutral-800 font-mono whitespace-nowrap shrink-0">
                        {isVerifying || verificationProgress > 0
                          ? `${Math.ceil(verificationTimeRemaining / 60)}m left`
                          : "2m total"}
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="flex flex-col h-full justify-between space-y-4">
                  
                  {/* Main Desktop Interface */}
                  <div className="grid grid-cols-12 gap-6 flex-1 min-h-0 items-stretch">
                    
                    {/* Left Column: Input, Service and Mobile Phone Preview */}
                    <div className="col-span-12 md:col-span-4 space-y-4">
                      
                      {/* Token Section */}
                      <div className="flex flex-col">
                        <label className="text-xs font-bold text-neutral-700 font-sans tracking-wide mb-1 select-none">
                          Token
                        </label>
                        <input
                          type="text"
                          value={token}
                          onChange={(e) => setToken(e.target.value)}
                          onClick={handleTokenBoxClick}
                          placeholder="Enter validation token..."
                          className="w-full bg-white border border-neutral-400 rounded-sm px-2.5 py-1.5 text-[13px] text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#0078d7] focus:ring-1 focus:ring-[#0078d7]/50 font-mono shadow-sm"
                        />
                      </div>

                      {/* Service Section */}
                      <div className="flex flex-col">
                        <label className="text-xs font-bold text-neutral-700 font-sans tracking-wide mb-1 select-none">
                          Service
                        </label>
                        <div className="relative">
                          <select
                            value={service}
                            onChange={(e) => setService(e.target.value)}
                            className="w-full bg-[#f3f3f3] hover:bg-[#eaeaea] active:bg-[#e1e1e1] border border-neutral-400 rounded-sm px-2.5 py-1.5 text-[13px] text-neutral-800 font-medium focus:outline-none focus:border-[#0078d7] cursor-pointer appearance-none shadow-sm pr-8"
                          >
                            {["Tinder", "Bumble", "Grindr", "Badoo", "Hinge", "OkCupid", "Match", "Zoosk", "Facebook", "Instagram", "Twitter (X)", "Documents"].map((srv) => (
                              <option key={srv} value={srv}>
                                {srv}
                              </option>
                            ))}
                          </select>
                          <div className="absolute right-3 top-3.5 pointer-events-none text-neutral-500">
                            <ChevronDown className="w-4 h-4" />
                          </div>
                        </div>
                      </div>

                      {/* Large Mobile Phone Preview Device Frame */}
                      <div className="relative mx-auto w-full max-w-[260px] h-[360px] bg-neutral-950 rounded-[36px] p-2.5 shadow-xl border-[6px] border-neutral-800 flex flex-col overflow-hidden ring-1 ring-neutral-900/10 select-none">
                        
                        {/* Notch / Speaker block */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-4 bg-neutral-950 rounded-b-xl z-20 flex items-center justify-center">
                          <div className="w-10 h-1 bg-neutral-800 rounded-full" />
                          <div className="w-1.5 h-1.5 bg-neutral-900 rounded-full ml-2" />
                        </div>

                        {/* Screen wrapper */}
                        <div className="flex-1 bg-white rounded-[26px] overflow-hidden relative flex flex-col border border-neutral-900/10">
                          
                          {/* StatusBar simulation */}
                          <div className="h-6 bg-neutral-50 px-4 pt-1 flex items-center justify-between text-[9px] font-bold text-neutral-500 font-mono select-none shrink-0">
                            <span>9:41</span>
                            <div className="flex items-center gap-1">
                              <span>5G</span>
                              <div className="w-4 h-2 border border-neutral-400 rounded-xs p-0.5 flex items-center">
                                <div className="h-full w-full bg-neutral-600 rounded-2xs" />
                              </div>
                            </div>
                          </div>

                          {/* Phone Screen Contents */}
                          <div className="flex-1 flex flex-col p-3 relative overflow-y-auto scrollbar-none justify-between">
                            {isConnecting ? (
                              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 animate-in fade-in duration-200">
                                <RotateCw className="w-8 h-8 text-emerald-500 animate-spin" />
                                <div className="space-y-1">
                                  <p className="text-[10px] font-extrabold text-neutral-800 uppercase tracking-wider">
                                    CONNECTING...
                                  </p>
                                  <p className="text-[8px] text-neutral-400 font-bold uppercase tracking-tight">
                                    ESTABLISHING PROXY
                                  </p>
                                </div>
                              </div>
                            ) : isConnected ? (
                              <div className="flex-1 flex flex-col animate-in fade-in duration-300">
                                {/* Service Header Accent */}
                                <div className={`p-2.5 rounded-xl text-white text-center mb-3 shadow-sm ${
                                  service === "Tinder" ? "bg-gradient-to-r from-rose-500 to-orange-500" :
                                  service === "Bumble" ? "bg-gradient-to-r from-amber-400 to-amber-500 text-neutral-900" :
                                  service === "Facebook" ? "bg-gradient-to-r from-blue-600 to-blue-500" :
                                  service === "Instagram" ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-400" :
                                  service === "Twitter (X)" ? "bg-neutral-950" :
                                  service === "Documents" ? "bg-gradient-to-r from-amber-600 to-amber-500" :
                                  service === "Badoo" ? "bg-gradient-to-r from-indigo-500 to-purple-500" :
                                  service === "Hinge" ? "bg-neutral-900" :
                                  "bg-gradient-to-r from-emerald-600 to-teal-500"
                                }`}>
                                  <span className="text-[10px] font-black tracking-widest uppercase block">
                                    {service} Profile
                                  </span>
                                  <span className="text-[8px] opacity-85 block font-mono font-bold mt-0.5">
                                    CONNECTED: SECURE
                                  </span>
                                </div>

                                {/* Profile Details */}
                                <div className="flex-1 bg-neutral-50 rounded-xl border border-neutral-200/60 p-2.5 flex flex-col items-center justify-between text-center min-h-0">
                                  {/* Avatar */}
                                  <div className="relative">
                                    <div className="w-14 h-14 rounded-full bg-white border border-neutral-300 flex items-center justify-center shadow-xs overflow-hidden">
                                      <svg className="w-10 h-10 text-neutral-400" fill="currentColor" viewBox="0 0 24 24">
                                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                      </svg>
                                    </div>
                                    <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center shadow-xs">
                                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                    </span>
                                  </div>

                                  {/* User details */}
                                  <div className="space-y-1 my-1.5 w-full">
                                    <p className="text-xs font-black text-neutral-800 truncate">
                                      Alex Mercer, 28
                                    </p>
                                    <p className="text-[9px] text-neutral-400 font-bold truncate uppercase tracking-tight">
                                      @{service.toLowerCase()}_alex_mercer
                                    </p>
                                  </div>

                                  {/* Attributes Table */}
                                  <div className="w-full space-y-1 text-left bg-white p-2 rounded-lg border border-neutral-200/40 text-[9px] font-sans">
                                    <div className="flex justify-between items-center py-0.5 border-b border-neutral-100">
                                      <span className="text-neutral-400 font-bold uppercase">Status:</span>
                                      <span className="text-emerald-600 font-black">CONNECTED</span>
                                    </div>
                                    <div className="flex justify-between items-center py-0.5 border-b border-neutral-100">
                                      <span className="text-neutral-400 font-bold uppercase">Identity:</span>
                                      <span className="text-neutral-800 font-black">MATCHED</span>
                                    </div>
                                    <div className="flex justify-between items-center py-0.5">
                                      <span className="text-neutral-400 font-bold uppercase">Region:</span>
                                      <span className="text-neutral-800 font-black uppercase truncate max-w-[80px]">
                                        {selectedCountry ? selectedCountry.name : "GLOBAL"}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Token ID */}
                                  <div className="mt-1.5 w-full">
                                    <span className="text-[7px] text-neutral-400 font-mono block uppercase">
                                      Handshake Token ID:
                                    </span>
                                    <span className="text-[8px] text-neutral-700 font-mono font-semibold truncate block max-w-full px-1">
                                      {token || "N/A"}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2 animate-in fade-in duration-200">
                                <div className="w-10 h-10 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center shadow-xs">
                                  <svg className="w-5 h-5 text-neutral-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                  </svg>
                                </div>
                                <div className="space-y-1">
                                  <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider">
                                    DEVICE STANDBY
                                  </p>
                                  <p className="text-[8.5px] text-neutral-400 font-bold leading-relaxed">
                                    PRESS CONNECT NOW TO SIMULATE PROFILE
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Home Indicator */}
                          <div className="h-4 bg-neutral-50 relative shrink-0">
                            <div className="w-20 h-1 bg-neutral-300 absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full" />
                          </div>

                        </div>
                      </div>

                      {/* Connect button placed centered below the phone preview */}
                      <div className="flex justify-center pt-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isSoftwareUnlocked) {
                              setShowPremiumLockModal(true);
                              return;
                            }
                            if (isConnecting) return;
                            if (isConnected) {
                              setIsConnected(false);
                              return;
                            }
                            setIsConnecting(true);
                            setTimeout(() => {
                              setIsConnecting(false);
                              setIsConnected(true);
                            }, 1500);
                          }}
                          disabled={isSoftwareUnlocked && isConnecting}
                          className={`px-6 py-2 text-xs font-semibold rounded-full shadow-sm transition-all border ${
                            isConnected 
                              ? "bg-emerald-50 border-emerald-200 hover:border-red-300 hover:text-red-700 text-emerald-700 cursor-pointer" 
                              : isConnecting 
                                ? "bg-neutral-100 border-neutral-200 text-neutral-400 cursor-not-allowed animate-pulse" 
                                : "bg-white border-neutral-400 hover:border-[#0078d7] hover:bg-neutral-50 active:bg-neutral-100 text-neutral-800 cursor-pointer"
                          }`}
                          style={{ minWidth: "120px" }}
                        >
                          {isConnecting ? "Connecting..." : isConnected ? "Connected ✔" : "Connect Now"}
                        </button>
                      </div>

                    </div>

                    {/* Right Column: Photo preview, Browse and Run */}
                    <div className="col-span-12 md:col-span-8 flex flex-col space-y-2 h-full min-h-0">
                      
                      {/* Photo Header Row */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-neutral-900 font-sans select-none">
                          Photo
                        </span>
                        
                        {/* Windows Style Command Buttons */}
                        <div className="flex items-center gap-2">
                          
                          {/* Hidden Input File Selector */}
                          <input
                            type="file"
                            ref={fileInputRef}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                  if (event.target?.result) {
                                    if (verificationIntervalRef.current) {
                                      clearInterval(verificationIntervalRef.current);
                                      verificationIntervalRef.current = null;
                                    }
                                    setIsVerifying(false);
                                    setShowCompletedDialog(false);
                                    setPreviewImage(event.target.result as string);
                                    // Reset progress if new file loaded
                                    setVerificationProgress(0);
                                    setVerificationTimeRemaining(120);
                                  }
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                            accept="image/*"
                            className="hidden"
                          />

                          {/* Browse Button */}
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-5 py-1 bg-[#e1e1e1] hover:bg-[#e5e5e5] active:bg-[#cccccc] border border-[#adadad] hover:border-[#0078d7] text-xs font-semibold text-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] hover:shadow-none transition-all cursor-pointer rounded-sm"
                            style={{ minWidth: "85px" }}
                          >
                            Browse
                          </button>

                          {/* Run Button */}
                          <button
                            type="button"
                            onClick={handleRunVerification}
                            disabled={isSoftwareUnlocked && (isVerifying || !previewImage)}
                            className={`px-5 py-1 border border-[#adadad] text-xs font-semibold rounded-sm transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] ${
                              isSoftwareUnlocked && (isVerifying || !previewImage)
                                ? "bg-[#f3f3f3] border-neutral-300 text-neutral-400 cursor-not-allowed"
                                : "bg-[#e1e1e1] hover:bg-[#e5e5e5] active:bg-[#cccccc] hover:border-[#0078d7] text-neutral-800 cursor-pointer"
                            }`}
                            style={{ minWidth: "85px" }}
                          >
                            {isVerifying ? "Running..." : "Run"}
                          </button>

                        </div>
                      </div>

                      {/* Image Preview Box - remains completely empty with placeholder when no image is selected */}
                      <div className="flex-1 w-full min-h-0 flex select-none">
                        <div className="border border-neutral-300 bg-white w-full h-full min-h-[260px] md:min-h-[460px] relative rounded-sm overflow-hidden shadow-inner flex items-center justify-center">
                          {previewImage ? (
                            <div className="w-full h-full relative flex items-center justify-center animate-in fade-in duration-200">
                              <img
                                src={previewImage}
                                alt="Verification Preview"
                                className="w-full h-full object-cover select-none pointer-events-none"
                                style={{ imageRendering: "auto" }}
                                referrerPolicy="no-referrer"
                              />

                              {/* Interactive scan lines overlay when running */}
                              {isVerifying && (
                                <div className="absolute inset-0 pointer-events-none">
                                  {/* Scanning horizontal line */}
                                  <div 
                                    className="absolute left-0 right-0 h-1 bg-[#ef4444] shadow-[0_0_15px_#ef4444] opacity-80"
                                    style={{
                                      animation: "scan-animation 3s linear infinite",
                                      top: `${(verificationProgress * 5) % 100}%`
                                    }}
                                  />
                                  {/* Soft green radar border pulse */}
                                  <div className="absolute inset-0 border-2 border-emerald-500/20 animate-pulse" />
                                </div>
                              )}
                            </div>
                          ) : (
                            <div 
                              onClick={() => fileInputRef.current?.click()}
                              className="flex flex-col items-center justify-center text-center p-6 space-y-3 cursor-pointer hover:bg-neutral-50/50 transition-colors w-full h-full"
                            >
                              <div className="w-12 h-12 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center shadow-xs text-neutral-400">
                                <Upload className="w-6 h-6" />
                              </div>
                              <div className="space-y-1">
                                <p className="text-xs font-bold text-neutral-500">
                                  Browse to select an image
                                </p>
                                <p className="text-[10px] text-neutral-400 font-semibold uppercase tracking-wider">
                                  Portrait Scanner Active
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                    </div>

                  </div>

                  {/* Bottom Progress Section */}
                  <div className="border-t border-neutral-200/60 pt-3 sm:pt-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 select-none shrink-0">
                    
                    {/* The Green Progress Bar */}
                    <div className="flex-1 bg-[#eaeaea] border border-neutral-300 h-6 rounded-sm overflow-hidden relative shadow-inner flex items-center justify-center">
                      <div
                        className="bg-[#00a300] h-full transition-all duration-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] absolute left-0 top-0"
                        style={{ width: `${verificationProgress}%` }}
                      />
                      <span className="relative z-10 text-xs font-bold text-neutral-800 font-sans">
                        {Math.round(verificationProgress)}%
                      </span>
                    </div>

                    {/* Remaining Time Indicator */}
                    <div className="text-xs font-semibold text-neutral-800 font-mono whitespace-nowrap">
                      {isVerifying || verificationProgress > 0 ? (
                        <span>
                          Remaining time: {Math.ceil(verificationTimeRemaining / 60)} minute
                        </span>
                      ) : (
                        <span>Remaining time: 2 minute</span>
                      )}
                    </div>

                  </div>

                </div>
                ))}

            </div>

          </div>

        </div>

        {/* Android / Mobile Bottom Navigation Bar */}
        {isMobileMode && (
          <nav
            aria-label="Mobile Navigation"
            className="shrink-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 grid grid-cols-5 h-[52px] px-1 z-30 select-none"
          >
            {[
              { id: "dashboard", label: "Home", icon: LayoutDashboard },
              { id: "global-gmail", label: "Gmail", icon: Globe },
              { id: "live-cam", label: "Live", icon: Webcam },
              { id: "identity-hub", label: "ID Hub", icon: IdCard }
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activePage === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActivePage(tab.id);
                    setIsCountriesDropdownOpen(false);
                    setMobileMoreSheetOpen(false);
                    setMobileGeneratorsOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                    isActive
                      ? "text-blue-600"
                      : "text-slate-500 active:bg-slate-100"
                  }`}
                >
                  <div
                    className={`px-3 py-0.5 rounded-full transition-colors ${
                      isActive ? "bg-blue-50" : "bg-transparent"
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <span className="text-[10px] font-bold leading-none truncate max-w-[64px]">
                    {tab.label}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileGeneratorsOpen(false);
                setIsCountriesDropdownOpen(false);
                setMobileMoreSheetOpen((prev) => !prev);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                mobileMoreSheetOpen ||
                activePage === "img-to-vid" ||
                activePage === "gallery" ||
                activePage === "cam-effect" ||
                activePage === "plans" ||
                activePage === "crypto-gateway"
                  ? "text-blue-600"
                  : "text-slate-500 active:bg-slate-100"
              }`}
            >
              <div
                className={`px-3 py-0.5 rounded-full transition-colors ${
                  mobileMoreSheetOpen ||
                  activePage === "img-to-vid" ||
                  activePage === "gallery" ||
                  activePage === "cam-effect" ||
                  activePage === "plans" ||
                  activePage === "crypto-gateway"
                    ? "bg-blue-50"
                    : "bg-transparent"
                }`}
              >
                <LayoutGrid className="w-4.5 h-4.5" />
              </div>
              <span className="text-[10px] font-bold leading-none">Apps</span>
            </button>
          </nav>
        )}

      </div>

      {/* Android / Mobile Slide-Out Generators Drawer */}
      {isMobileMode && mobileGeneratorsOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] flex animate-in fade-in duration-150"
          onClick={() => setMobileGeneratorsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[285px] max-w-[86vw] h-full bg-[#f8fafc] border-r border-slate-200 flex flex-col px-3 py-3.5 shadow-2xl overflow-y-auto select-none"
          >
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2 min-w-0">
                <KycDeepCamLogo className="w-9 h-9 shrink-0" />
                <div className="min-w-0">
                  <span className="text-slate-900 font-black text-xs tracking-wider block uppercase truncate">
                    KYC DEEP CAM
                  </span>
                  <span className="text-slate-400 font-semibold text-[9px] tracking-widest block uppercase">
                    ANDROID WORKSPACE
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileGeneratorsOpen(false)}
                className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 active:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-0.5 mb-2">
              <span className="font-extrabold text-[#d97706] text-[10.5px] tracking-wider uppercase">
                ALL GENERATORS
              </span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                5 MODULES
              </span>
            </div>

            <div className="relative mb-3 shrink-0">
              <Search className="absolute left-3 top-3 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={sidebarSearchQuery}
                onChange={(e) => setSidebarSearchQuery(e.target.value)}
                placeholder="Search generators..."
                className="w-full bg-white border border-slate-200/90 rounded-xl pl-8.5 pr-3 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100 shadow-2xs"
              />
            </div>

            {(sidebarSearchQuery.trim() === "" ||
              "countries".includes(sidebarSearchQuery.toLowerCase()) ||
              (selectedCountry?.name || "").toLowerCase().includes(sidebarSearchQuery.toLowerCase())) && (
              <div className="mb-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!isSoftwareUnlocked) {
                      setMobileGeneratorsOpen(false);
                      setShowPremiumLockModal(true);
                      return;
                    }
                    setMobileGeneratorsOpen(false);
                    setIsCountriesDropdownOpen(true);
                  }}
                  className="w-full min-h-[48px] flex items-center justify-between bg-white border border-slate-200/90 rounded-xl px-3 py-2.5 active:bg-slate-100 transition-all shadow-2xs cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500 shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col items-start min-w-0">
                      <span className="text-xs font-bold text-slate-800 tracking-tight">
                        Countries
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium truncate max-w-[165px]">
                        {selectedCountry?.name === "United States"
                          ? "United States of America"
                          : selectedCountry?.name || "United States of America"}
                      </span>
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              </div>
            )}

            <div className="space-y-2 flex-1">
              {filteredSidebarItems.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setMobileGeneratorsOpen(false);
                    if (!isSoftwareUnlocked) {
                      setShowPremiumLockModal(true);
                      return;
                    }
                    const serviceMap: Record<string, string> = {
                      documents: "Documents",
                      facebook: "Facebook",
                      instagram: "Instagram",
                      twitter: "Twitter (X)"
                    };
                    if (serviceMap[item.id]) {
                      setService(serviceMap[item.id]);
                    }
                    setActivePage("identity-hub");
                    setIsCountriesDropdownOpen(false);
                  }}
                  className="w-full min-h-[48px] flex items-center justify-between bg-white border border-slate-200/90 rounded-xl px-3 py-2.5 active:bg-slate-100 transition-all shadow-2xs cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.icon}
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-slate-800 tracking-tight truncate">
                        {item.label}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium truncate">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>

            <div className="pt-3 mt-3 border-t border-slate-200/80 space-y-1.5">
              <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-wider block px-1">
                Quick Tools
              </span>
              {[
                { id: "img-to-vid", label: "Gesture machine", icon: <Film className="w-3.5 h-3.5 text-emerald-600" /> },
                { id: "gallery", label: "Gallery", icon: <ImageIcon className="w-3.5 h-3.5 text-amber-500" /> },
                { id: "cam-effect", label: "SMS", icon: <MessageSquare className="w-3.5 h-3.5 text-blue-600" /> },
                { id: "plans", label: "Subscription Plans", icon: <Gem className="w-3.5 h-3.5 text-blue-600" /> }
              ].map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setActivePage(tool.id);
                    setMobileGeneratorsOpen(false);
                    setIsCountriesDropdownOpen(false);
                  }}
                  className={`w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    activePage === tool.id
                      ? "bg-blue-50 border-blue-200 text-blue-700"
                      : "bg-white border-slate-200/80 text-slate-700 active:bg-slate-100"
                  }`}
                >
                  {tool.icon}
                  <span>{tool.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Android / Mobile "Apps & Tools" Bottom Sheet */}
      {isMobileMode && mobileMoreSheetOpen && (
        <div
          className="fixed inset-0 z-[65] bg-slate-950/50 backdrop-blur-[2px] flex items-end animate-in fade-in duration-150"
          onClick={() => setMobileMoreSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-3xl border-t border-slate-200 p-4 pb-6 shadow-2xl space-y-3 select-none"
          >
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-1" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">All Apps & Generators</h3>
                <p className="text-[11px] text-slate-400 font-semibold">
                  Android Mode • Quick Module Switcher
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreSheetOpen(false)}
                className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 active:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: "img-to-vid", label: "Gesture machine", desc: "Motion AI Loops", icon: <Film className="w-4 h-4 text-emerald-600" />, bg: "bg-emerald-50 border-emerald-200/70" },
                { id: "gallery", label: "Gallery Vault", desc: "Captured Frames", icon: <ImageIcon className="w-4 h-4 text-amber-500" />, bg: "bg-amber-50 border-amber-200/70" },
                { id: "cam-effect", label: "SMS", desc: "Virtual OTP & SIM", icon: <MessageSquare className="w-4 h-4 text-blue-600" />, bg: "bg-blue-50 border-blue-200/70" },
                { id: "plans", label: "Plans & Buy", desc: "Unlock License", icon: <Gem className="w-4 h-4 text-blue-600" />, bg: "bg-blue-50 border-blue-200/70" }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePage(item.id);
                    setMobileMoreSheetOpen(false);
                    setIsCountriesDropdownOpen(false);
                  }}
                  className={`min-h-[56px] flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                    activePage === item.id
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-slate-50 border-slate-200/80 text-slate-800"
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    activePage === item.id ? "bg-white/10 border-white/15" : item.bg
                  }`}>
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{item.label}</div>
                    <div className={`text-[10px] font-medium truncate ${
                      activePage === item.id ? "text-slate-300" : "text-slate-400"
                    }`}>
                      {item.desc}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMoreSheetOpen(false);
                  if (!isSoftwareUnlocked) {
                    setShowPremiumLockModal(true);
                    return;
                  }
                  setIsCountriesDropdownOpen(true);
                }}
                className="min-h-[46px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 active:bg-slate-50 cursor-pointer"
              >
                <span className="text-base">{selectedCountry?.flag || "🇺🇸"}</span>
                <span className="truncate">{selectedCountry?.name || "Target Country"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMoreSheetOpen(false);
                  setMobileGeneratorsOpen(true);
                }}
                className="min-h-[46px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold active:bg-blue-700 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>5 Generators</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Android / Mobile Centered Target Country Picker Sheet */}
      {isMobileMode && isCountriesDropdownOpen && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-3 animate-in fade-in duration-150"
          onClick={() => setIsCountriesDropdownOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] max-h-[80dvh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-3.5 border-b border-neutral-100 bg-neutral-50/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-neutral-700 uppercase tracking-wider">
                  Select Target Country
                </span>
                <button
                  type="button"
                  onClick={() => setIsCountriesDropdownOpen(false)}
                  className="w-8 h-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
                <input
                  type="text"
                  value={countrySearchQuery}
                  onChange={(e) => setCountrySearchQuery(e.target.value)}
                  placeholder="Search country..."
                  className="w-full bg-white border border-neutral-200 rounded-xl pl-8.5 pr-3 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
                  autoFocus
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {filteredCountries.length > 0 ? (
                filteredCountries.map((c) => {
                  const isSelected = selectedCountry?.code === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(c);
                        setIsCountriesDropdownOpen(false);
                        setCountrySearchQuery("");
                        if (auth.currentUser) {
                          setDoc(
                            doc(db, "users", auth.currentUser.uid),
                            {
                              email: (auth.currentUser.email || "").slice(0, 120),
                              selectedCountryCode: c.code.slice(0, 10),
                              updatedAt: new Date().toISOString().slice(0, 64)
                            },
                            { merge: true }
                          ).catch((err) => {
                            console.warn("Unable to sync country preference:", err);
                          });
                        }
                      }}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? "bg-blue-50 text-blue-600 font-extrabold"
                          : "text-neutral-700 active:bg-neutral-100"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-lg select-none">{c.flag}</span>
                        <span>{c.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-500" />}
                    </button>
                  );
                })
              ) : (
                <div className="py-8 text-center text-xs text-neutral-400 font-semibold">
                  No countries found
                </div>
              )}
            </div>

            <div className="p-2.5 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500 font-bold px-3">
              <span>Selected: {selectedCountry?.code}</span>
              <span>Total: {countries.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* Windows 11 style popup modal dialogue */}
      {showCompletedDialog && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[9999] p-4 select-none animate-fade-in">
          <div className="w-full max-w-[420px] bg-[#f3f3f3] border border-neutral-300 shadow-2xl font-sans text-neutral-900 overflow-hidden flex flex-col rounded-lg">
            {/* Windows 11 Style Title Bar with official application icon and branding */}
            <div className="bg-white px-4 py-2.5 flex items-center justify-between border-b border-neutral-200 select-none">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 flex items-center justify-center shrink-0">
                  <img
                    src={MAIN_SOFTWARE_LOGO_URL}
                    alt="KYC DEEP CAM"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain object-center brightness-0"
                  />
                </div>
                <span className="text-xs font-bold text-neutral-700 font-sans tracking-wide">KYC DEEP CAM</span>
              </div>
              <button 
                onClick={() => setShowCompletedDialog(false)}
                className="text-neutral-500 hover:text-white hover:bg-red-500 active:bg-red-600 px-2 py-1 rounded-sm transition-colors cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Dialog Body with Official Application Logo and branding */}
            <div className="bg-white p-6 flex gap-4 items-start select-none">
              {/* Official application icon branding */}
              <div className="w-11 h-11 flex items-center justify-center shrink-0">
                <img
                  src={MAIN_SOFTWARE_LOGO_URL}
                  alt="KYC DEEP CAM"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain object-center brightness-0"
                />
              </div>
              <div className="flex-1 text-xs md:text-sm text-neutral-800 leading-relaxed font-semibold space-y-1">
                <p className="text-neutral-900 font-extrabold text-sm mb-1">KYC DEEP CAM</p>
                <p className="text-neutral-700 font-medium">Successful you verified account.</p>
              </div>
            </div>

            {/* Dialog Footer with OK Button */}
            <div className="bg-[#f0f0f0] p-3 flex justify-end border-t border-neutral-200">
              <button
                onClick={() => setShowCompletedDialog(false)}
                className="px-6 py-1 bg-[#e1e1e1] hover:bg-[#e5e5e5] active:bg-[#cccccc] border border-[#adadad] hover:border-[#0078d7] text-xs font-semibold text-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-all cursor-pointer rounded-sm"
                style={{ minWidth: "85px" }}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
      {showPremiumLockModal && (
        <PremiumLockModal
          onClose={() => setShowPremiumLockModal(false)}
          onBuyNow={() => {
            setShowPremiumLockModal(false);
            setIsCountriesDropdownOpen(false);
            setActivePage("plans");
          }}
          onActivateKey={handleActivateUserLicenseKey}
        />
      )}
      {showAdminAccessModal && (
        <AdminAccessModal
          isNonAdminUserBlocked={isNonAdminSignedInUser}
          onClose={() => setShowAdminAccessModal(false)}
          onUnlockSuccess={() => {
            setShowAdminAccessModal(false);
            setAdminMasterSession(true);
            setIsAdminMode(true);
          }}
        />
      )}
      <GlobalTranslator targetLanguage={appLanguage} />
    </div>
  );
}
