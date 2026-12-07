import { useState, useEffect, useRef, FormEvent } from "react";
import {
  LayoutDashboard,
  Bell,
  Headphones,
  Users,
  Sliders,
  BarChart3,
  Settings,
  FileText,
  Shield,
  Crown,
  ChevronDown,
  Send,
  CheckCircle2,
  TrendingUp,
  Activity,
  DollarSign,
  Trash2,
  LogOut,
  ArrowLeft,
  Save,
  Search,
  Lock,
  CreditCard,
  KeyRound,
  RefreshCw,
  Clock,
  Copy,
  Check,
  XCircle,
  ScanFace,
  Eye,
  EyeOff,
  CalendarDays,
  Wallet,
  RotateCcw,
  Upload,
  QrCode,
  X,
  HardDrive,
  Menu,
  MessageSquare,
  Unlock,
  Smartphone,
  Gift,
  Mail
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import NotificationTranslator from "./NotificationTranslator";
import { MAIN_SOFTWARE_LOGO_URL } from "./PremiumLockModal";
import { FaceProfileRecord } from "../data/faceAuth";
import CryptoCoinBadge from "./CryptoCoinBadge";
import GoogleDriveCloudPanel from "./GoogleDriveCloudPanel";
import { KycDeepCamDriveBackupPayload } from "../services/googleDrive";
import {
  CRYPTO_WALLETS,
  CryptoCurrencyId,
  CryptoOrderRecord,
  CryptoWalletOption,
  LicenseDurationId,
  LicenseKeyRecord,
  LICENSE_DURATIONS,
  ORDER_WAIT_MS,
  generateLicenseKeyCode,
  formatLicenseRemaining,
  compressWalletQrImage,
  copyTextSafely
} from "../data/cryptoWallets";
import {
  DEFAULT_SMS_ADMIN_CONFIG,
  PersistedSmsState,
  SMS_COUNTRIES_CATALOG,
  SMS_RENTAL_PACKAGES,
  SMS_SERVICES_CATALOG,
  SmsAdminConfig,
  SmsNumberOrder,
  SmsRechargeRequest
} from "../data/smsAdminTypes";
import { DEFAULT_GTW_STATE, GtwState } from "../data/gtwAdminTypes";

export interface AdminAnnouncement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  timeLabel: string;
  unread: boolean;
}

export interface SystemControlSettings {
  liveCapture: boolean;
  cpuMonitoring: boolean;
  autoBackup: boolean;
  userRegistration: boolean;
  sessionTimeoutMins?: number;
  maxConcurrentStreams?: number;
}

export interface SupportMessage {
  id: string;
  userId?: string;
  sender: "user" | "admin";
  senderName?: string;
  text: string;
  createdAt: string;
  time: string;
}

export interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  region: string;
  role: string;
  active: boolean;
  online?: boolean;
}

export interface DailyVisitorStat {
  dateKey: string;
  label: string;
  count: number;
  isToday?: boolean;
}

export interface LiveAdminMetrics {
  totalUsers: number;
  onlineUsers: number;
  activeSessions: number;
  dailyVisitors: number;
  liveBrowsingNow: number;
  totalRevenue: string;
  liveSupportCount: number;
}

interface AdminPanelProps {
  announcements: AdminAnnouncement[];
  systemSettings: SystemControlSettings;
  supportMessages: SupportMessage[];
  liveUsers: ManagedUserRecord[];
  liveMetrics: LiveAdminMetrics;
  dailyVisitorStats?: DailyVisitorStat[];
  cryptoOrders?: CryptoOrderRecord[];
  cryptoWallets?: CryptoWalletOption[];
  licenseKeys?: LicenseKeyRecord[];
  faceProfiles?: FaceProfileRecord[];
  recentLogItems?: Array<{ id: string; title: string; timeLabel: string; tag: string }>;
  onPublishAnnouncement: (title: string, message: string) => void;
  onDeleteAnnouncement: (id: string) => void;
  onSendSupportMessage: (text: string, sender: "admin" | "user", targetUserId?: string) => void;
  onApproveCryptoOrder?: (
    orderId: string,
    customKey?: string,
    customDurationId?: LicenseDurationId
  ) => void;
  onDeclineCryptoOrder?: (orderId: string) => void;
  onSaveCryptoWallets?: (nextWallets: CryptoWalletOption[]) => void;
  onCreateLicenseKey?: (
    keyString: string,
    durationId: LicenseDurationId,
    targetOrderId?: string
  ) => void;
  onDeleteLicenseKey?: (id: string) => void;
  onToggleFaceProfileStatus?: (id: string) => void;
  onDeleteFaceProfile?: (id: string) => void;
  onToggleUserActive?: (userId: string, nextActive: boolean) => void;
  onChangeUserRole?: (userId: string, nextRole: string) => void;
  onSaveSystemSettings: (next: SystemControlSettings) => void;
  onExitAdmin: () => void;
  onLockAdmin: () => void;
  driveAccessToken?: string | null;
  isConnectingDrive?: boolean;
  onConnectDrive?: () => Promise<void>;
  onDriveTokenExpired?: () => void;
  onBuildDriveBackupPayload?: () => KycDeepCamDriveBackupPayload;
  onRestoreDriveBackupPayload?: (payload: KycDeepCamDriveBackupPayload) => void;
  smsAdminConfig?: SmsAdminConfig;
  smsWalletsList?: PersistedSmsState[];
  activeSmsUserId?: string;
  smsRechargeRequests?: SmsRechargeRequest[];
  smsNumberOrders?: SmsNumberOrder[];
  onSaveSmsAdminConfig?: (next: SmsAdminConfig) => void;
  onAdminRechargeSmsWallet?: (targetUserId: string, amountDelta: number, note?: string) => void;
  onAdminSetSmsBalance?: (targetUserId: string, exactBalance: number) => void;
  onAdminToggleSmsUserLock?: (targetUserId: string, nextLocked: boolean) => void;
  onAdminRegenerateSmsApiKey?: (targetUserId: string) => void;
  onAdminGrantSmsNumber?: (targetUserId: string, serviceId: string, countryCode: string) => void;
  onAdminGrantSmsRental?: (targetUserId: string, pkgId: string, countryCode: string) => void;
  onAdminApproveRecharge?: (requestId: string) => void;
  onAdminDeclineRecharge?: (requestId: string) => void;
  onAdminDeleteRecharge?: (requestId: string) => void;
  onAdminClearRecharges?: (mode: "all" | "resolved") => void;
  onAdminApproveNumberOrder?: (
    orderId: string,
    customPhoneNumber?: string,
    customOtpCode?: string
  ) => void;
  onAdminDeclineNumberOrder?: (orderId: string) => void;
  onAdminDeleteNumberOrder?: (orderId: string) => void;
  onAdminClearNumberOrders?: (mode: "all" | "resolved") => void;
  gtwState?: GtwState;
  onAdminApproveGtwOrder?: (orderId: string, customCredentials?: string) => void;
  onAdminDeclineGtwOrder?: (orderId: string) => void;
  onAdminApproveGtwSubscription?: (subId: string) => void;
  onAdminDeclineGtwSubscription?: (subId: string) => void;
  onAdminUpdateGtwState?: (updater: (prev: GtwState) => GtwState) => void;
  isMobileMode?: boolean;
}

type AdminTab =
  | "dashboard"
  | "notifications"
  | "support"
  | "orders"
  | "wallets"
  | "licenses"
  | "sms"
  | "gmail"
  | "users"
  | "system"
  | "analytics"
  | "settings"
  | "logs"
  | "security"
  | "drive";

export default function AdminPanel({
  announcements,
  systemSettings,
  supportMessages,
  liveUsers,
  liveMetrics,
  dailyVisitorStats = [],
  cryptoOrders = [],
  cryptoWallets = CRYPTO_WALLETS,
  licenseKeys = [],
  faceProfiles = [],
  recentLogItems = [],
  onPublishAnnouncement,
  onDeleteAnnouncement,
  onSendSupportMessage,
  onApproveCryptoOrder,
  onDeclineCryptoOrder,
  onSaveCryptoWallets,
  onCreateLicenseKey,
  onDeleteLicenseKey,
  onToggleFaceProfileStatus,
  onDeleteFaceProfile,
  onToggleUserActive,
  onChangeUserRole,
  onSaveSystemSettings,
  onExitAdmin,
  onLockAdmin,
  driveAccessToken = null,
  isConnectingDrive = false,
  onConnectDrive,
  onDriveTokenExpired,
  onBuildDriveBackupPayload,
  onRestoreDriveBackupPayload,
  smsAdminConfig = DEFAULT_SMS_ADMIN_CONFIG,
  smsWalletsList = [],
  activeSmsUserId = "default_operator",
  smsRechargeRequests = [],
  smsNumberOrders = [],
  onSaveSmsAdminConfig,
  onAdminRechargeSmsWallet,
  onAdminSetSmsBalance,
  onAdminToggleSmsUserLock,
  onAdminRegenerateSmsApiKey,
  onAdminGrantSmsNumber,
  onAdminGrantSmsRental,
  onAdminApproveRecharge,
  onAdminDeclineRecharge,
  onAdminDeleteRecharge,
  onAdminClearRecharges,
  onAdminApproveNumberOrder,
  onAdminDeclineNumberOrder,
  onAdminDeleteNumberOrder,
  onAdminClearNumberOrders,
  gtwState = DEFAULT_GTW_STATE,
  onAdminApproveGtwOrder,
  onAdminDeclineGtwOrder,
  onAdminApproveGtwSubscription,
  onAdminDeclineGtwSubscription,
  onAdminUpdateGtwState,
  isMobileMode = false,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);

  // SMS Admin Control states
  const [selectedSmsTargetUid, setSelectedSmsTargetUid] = useState<string>(activeSmsUserId);
  const [smsRechargeCustomAmt, setSmsRechargeCustomAmt] = useState<string>("25");
  const [smsExactBalInput, setSmsExactBalInput] = useState<string>("50");
  const [smsGrantServiceId, setSmsGrantServiceId] = useState<string>("google");
  const [smsGrantCountryCode, setSmsGrantCountryCode] = useState<string>("US");
  const [smsGrantRentalPkgId, setSmsGrantRentalPkgId] = useState<string>("7d");
  const [smsAdminFeedback, setSmsAdminFeedback] = useState<string | null>(null);
  const [smsOrderPhones, setSmsOrderPhones] = useState<Record<string, string>>({});
  const [smsOrderOtps, setSmsOrderOtps] = useState<Record<string, string>>({});
  const [confirmClearSmsOrders, setConfirmClearSmsOrders] = useState(false);
  const [smsRechargeFilter, setSmsRechargeFilter] = useState<
    "all" | "pending" | "approved" | "declined"
  >("all");
  const [smsServiceLockSearch, setSmsServiceLockSearch] = useState<string>("");
  const [smsServiceLockCategory, setSmsServiceLockCategory] = useState<
    "all" | "dating" | "banking" | "popular"
  >("all");
  const [confirmClearSmsRecharges, setConfirmClearSmsRecharges] = useState(false);
  const [previewRechargeProofUrl, setPreviewRechargeProofUrl] = useState<string | null>(null);
  const [showTargetSmsApiKey, setShowTargetSmsApiKey] = useState<boolean>(false);
  const [copiedSmsApiKey, setCopiedSmsApiKey] = useState<boolean>(false);

  // Global Gmail Admin Control states
  const [gtwOrderCreds, setGtwOrderCreds] = useState<Record<string, string>>({});
  const [gtwOrderFilter, setGtwOrderFilter] = useState<
    "all" | "pending" | "delivered" | "declined"
  >("all");
  const [gtwPkgPrices, setGtwPkgPrices] = useState<Record<string, string>>({});
  const [gtwListingStocks, setGtwListingStocks] = useState<Record<string, string>>({});
  const [gtwListingPrices, setGtwListingPrices] = useState<Record<string, string>>({});
  const [gtwBrandTitleDraft, setGtwBrandTitleDraft] = useState<string>(
    gtwState.siteSettings.brandTitle
  );
  const [gtwHeroTitleDraft, setGtwHeroTitleDraft] = useState<string>(
    gtwState.siteSettings.heroTitle
  );
  const [gtwHeroSubtitleDraft, setGtwHeroSubtitleDraft] = useState<string>(
    gtwState.siteSettings.heroSubtitle
  );
  const [gtwPackagesTitleDraft, setGtwPackagesTitleDraft] = useState<string>(
    gtwState.siteSettings.packagesSectionTitle
  );
  const [gtwTelegramDraft, setGtwTelegramDraft] = useState<string>(
    gtwState.siteSettings.telegramHandle
  );
  const [gtwSupportEmailDraft, setGtwSupportEmailDraft] = useState<string>(
    gtwState.siteSettings.supportEmail
  );
  const [gtwFeedback, setGtwFeedback] = useState<string | null>(null);

  // Module Auth Directories (Global Gmail & SMS Page)
  const [registeredSmsAccounts, setRegisteredSmsAccounts] = useState<
    Array<{ email: string; name: string }>
  >([]);
  const [activeSmsModuleSession, setActiveSmsModuleSession] = useState<{
    name: string;
    contact: string;
    method: string;
    expiresAt: number;
  } | null>(null);
  const [registeredGtwAccounts, setRegisteredGtwAccounts] = useState<
    Array<{ email: string; name: string }>
  >([]);
  const [activeGtwModuleSession, setActiveGtwModuleSession] = useState<{
    name: string;
    contact: string;
    method: string;
    expiresAt: number;
  } | null>(null);

  const refreshModuleDirectories = () => {
    try {
      const rawSmsAcc = localStorage.getItem("sms_hub_accounts_v1");
      if (rawSmsAcc) {
        const parsed = JSON.parse(rawSmsAcc);
        if (Array.isArray(parsed)) {
          setRegisteredSmsAccounts(
            parsed
              .filter((x) => x && typeof x.email === "string")
              .map((x) => ({ email: x.email, name: x.name || x.email.split("@")[0] }))
          );
        }
      } else {
        setRegisteredSmsAccounts([]);
      }
    } catch {
      setRegisteredSmsAccounts([]);
    }
    try {
      const rawSmsSess = localStorage.getItem("sms_hub_auth_session_v1");
      if (rawSmsSess) {
        const s = JSON.parse(rawSmsSess);
        if (s && typeof s.contact === "string" && typeof s.expiresAt === "number" && Date.now() < s.expiresAt) {
          setActiveSmsModuleSession({
            name: s.name || s.contact,
            contact: s.contact,
            method: s.method || "gmail",
            expiresAt: s.expiresAt
          });
        } else {
          setActiveSmsModuleSession(null);
        }
      } else {
        setActiveSmsModuleSession(null);
      }
    } catch {
      setActiveSmsModuleSession(null);
    }

    try {
      const rawGtwAcc = localStorage.getItem("gtw_gmail_accounts_v1");
      if (rawGtwAcc) {
        const parsed = JSON.parse(rawGtwAcc);
        if (Array.isArray(parsed)) {
          setRegisteredGtwAccounts(
            parsed
              .filter((x) => x && typeof x.email === "string")
              .map((x) => ({ email: x.email, name: x.name || x.email.split("@")[0] }))
          );
        }
      } else {
        setRegisteredGtwAccounts([]);
      }
    } catch {
      setRegisteredGtwAccounts([]);
    }
    try {
      const rawGtwSess = localStorage.getItem("gtw_auth_session_v1");
      if (rawGtwSess) {
        const s = JSON.parse(rawGtwSess);
        if (s && typeof s.contact === "string" && typeof s.expiresAt === "number" && Date.now() < s.expiresAt) {
          setActiveGtwModuleSession({
            name: s.name || s.contact,
            contact: s.contact,
            method: s.method || "gmail",
            expiresAt: s.expiresAt
          });
        } else {
          setActiveGtwModuleSession(null);
        }
      } else {
        setActiveGtwModuleSession(null);
      }
    } catch {
      setActiveGtwModuleSession(null);
    }
  };

  useEffect(() => {
    refreshModuleDirectories();
  }, [activeTab]);

  useEffect(() => {
    setGtwBrandTitleDraft(gtwState.siteSettings.brandTitle);
    setGtwHeroTitleDraft(gtwState.siteSettings.heroTitle);
    setGtwHeroSubtitleDraft(gtwState.siteSettings.heroSubtitle);
    setGtwPackagesTitleDraft(gtwState.siteSettings.packagesSectionTitle);
    setGtwTelegramDraft(gtwState.siteSettings.telegramHandle);
    setGtwSupportEmailDraft(gtwState.siteSettings.supportEmail);
  }, [
    gtwState.siteSettings.brandTitle,
    gtwState.siteSettings.heroTitle,
    gtwState.siteSettings.heroSubtitle,
    gtwState.siteSettings.packagesSectionTitle,
    gtwState.siteSettings.telegramHandle,
    gtwState.siteSettings.supportEmail
  ]);

  const showGtwFeedback = (msg: string) => {
    setGtwFeedback(msg);
    setTimeout(() => setGtwFeedback(null), 3200);
  };

  useEffect(() => {
    if (activeSmsUserId && !smsWalletsList.some((w) => w.userId === selectedSmsTargetUid)) {
      setSelectedSmsTargetUid(activeSmsUserId);
    }
  }, [activeSmsUserId, smsWalletsList, selectedSmsTargetUid]);

  const showSmsFeedback = (msg: string) => {
    setSmsAdminFeedback(msg);
    setTimeout(() => setSmsAdminFeedback(null), 3200);
  };

  // Crypto Wallets real-time editing state
  const buildWalletDraftMap = (list: CryptoWalletOption[]): Record<CryptoCurrencyId, string> => {
    const map: Record<CryptoCurrencyId, string> = {
      btc: CRYPTO_WALLETS[0].address,
      "usdt-erc20": CRYPTO_WALLETS[1].address,
      "usdt-trc20": CRYPTO_WALLETS[2].address,
      sol: CRYPTO_WALLETS[3].address,
      "usdc-sol": CRYPTO_WALLETS[4].address
    };
    list.forEach((w) => {
      map[w.id] = w.address;
    });
    return map;
  };
  const buildWalletQrDraftMap = (
    list: CryptoWalletOption[]
  ): Partial<Record<CryptoCurrencyId, string>> => {
    const map: Partial<Record<CryptoCurrencyId, string>> = {};
    list.forEach((w) => {
      if (w.qrImageUrl) map[w.id] = w.qrImageUrl;
    });
    return map;
  };
  const [walletDrafts, setWalletDrafts] = useState<Record<CryptoCurrencyId, string>>(() =>
    buildWalletDraftMap(cryptoWallets)
  );
  const [walletQrDrafts, setWalletQrDrafts] = useState<Partial<Record<CryptoCurrencyId, string>>>(() =>
    buildWalletQrDraftMap(cryptoWallets)
  );
  const walletQrFileInputsRef = useRef<Partial<Record<CryptoCurrencyId, HTMLInputElement | null>>>({});
  const [walletsSavedToast, setWalletsSavedToast] = useState(false);
  const [walletsError, setWalletsError] = useState<string | null>(null);
  const [copiedWalletId, setCopiedWalletId] = useState<CryptoCurrencyId | null>(null);

  useEffect(() => {
    setWalletDrafts(buildWalletDraftMap(cryptoWallets));
    setWalletQrDrafts(buildWalletQrDraftMap(cryptoWallets));
  }, [cryptoWallets]);

  // License Keys state
  const [licenseInput, setLicenseInput] = useState("");
  const [licenseDuration, setLicenseDuration] = useState<LicenseDurationId>("3_days");
  const [selectedOrderForKey, setSelectedOrderForKey] = useState<string>("");
  const [orderManualKeys, setOrderManualKeys] = useState<Record<string, string>>({});
  const [orderManualDurations, setOrderManualDurations] = useState<
    Record<string, LicenseDurationId>
  >({});
  const [licenseCreatedToast, setLicenseCreatedToast] = useState(false);
  const [copiedLicenseId, setCopiedLicenseId] = useState<string | null>(null);
  const [licenseNowMs, setLicenseNowMs] = useState<number>(() => Date.now());

  const hasApprovedWaitingOrders = cryptoOrders.some((o) => o.status === "approved");

  useEffect(() => {
    const intervalMs = hasApprovedWaitingOrders ? 1000 : 30000;
    const timer = setInterval(() => setLicenseNowMs(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [hasApprovedWaitingOrders]);

  const waitingApprovedOrders = cryptoOrders.filter(
    (o) => o.status === "approved" || o.status === "verifying" || o.status === "submitted"
  );

  useEffect(() => {
    const firstApproved = cryptoOrders.find((o) => o.status === "approved");
    if (selectedOrderForKey === "none") return;
    if (
      selectedOrderForKey &&
      waitingApprovedOrders.some((o) => o.id === selectedOrderForKey)
    ) {
      return;
    }
    if (firstApproved) {
      setSelectedOrderForKey(firstApproved.id);
    } else if (selectedOrderForKey) {
      setSelectedOrderForKey("");
    }
  }, [cryptoOrders, selectedOrderForKey, waitingApprovedOrders]);

  // Send Notification state
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifSentToast, setNotifSentToast] = useState(false);

  // Live Support state
  const [supportDraft, setSupportDraft] = useState("");
  const [selectedSupportUserId, setSelectedSupportUserId] = useState<string>("");
  const supportScrollRef = useRef<HTMLDivElement>(null);

  // System Control local state synced with real-time systemSettings
  const [localControls, setLocalControls] = useState<SystemControlSettings>(systemSettings);
  const [controlsSavedToast, setControlsSavedToast] = useState(false);

  // Platform Settings state synced with real-time systemSettings
  const [sessionTimeoutMins, setSessionTimeoutMins] = useState<string>(
    String(systemSettings.sessionTimeoutMins ?? 30)
  );
  const [maxConcurrentStreams, setMaxConcurrentStreams] = useState<string>(
    String(systemSettings.maxConcurrentStreams ?? 8)
  );
  const [platformSavedToast, setPlatformSavedToast] = useState(false);

  useEffect(() => {
    setLocalControls(systemSettings);
    if (typeof systemSettings.sessionTimeoutMins === "number") {
      setSessionTimeoutMins(String(systemSettings.sessionTimeoutMins));
    }
    if (typeof systemSettings.maxConcurrentStreams === "number") {
      setMaxConcurrentStreams(String(systemSettings.maxConcurrentStreams));
    }
  }, [systemSettings]);

  useEffect(() => {
    if (activeTab === "support" && supportScrollRef.current) {
      supportScrollRef.current.scrollTop = supportScrollRef.current.scrollHeight;
    }
  }, [activeTab, supportMessages, selectedSupportUserId]);

  // User Management filter
  const [userSearch, setUserSearch] = useState("");
  const managedUsers = liveUsers;

  const sidebarNav: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "support", label: "Live Support", icon: Headphones },
    { id: "orders", label: "Crypto Orders", icon: CreditCard },
    { id: "wallets", label: "Crypto Wallets", icon: Wallet },
    { id: "licenses", label: "License Keys", icon: KeyRound },
    { id: "sms", label: "SMS Page Admin", icon: MessageSquare },
    { id: "gmail", label: "Global Gmail Admin", icon: Mail },
    { id: "users", label: "User Management", icon: Users },
    { id: "system", label: "System Control", icon: Sliders },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
    { id: "logs", label: "Logs", icon: FileText },
    { id: "security", label: "Security", icon: Shield },
    { id: "drive", label: "Google Drive", icon: HardDrive }
  ];

  const pendingGtwQueueCount =
    gtwState.orders.filter((o) => o.status === "Pending Verification").length +
    gtwState.subscriptions.filter((s) => s.status === "Pending Verification").length +
    gtwState.sellSubmissions.filter((s) => (s.status || "Pending Review") === "Pending Review").length +
    gtwState.tickets.filter((t) => (t.status || "Open") === "Open").length;

  const handleSendNotification = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = notifTitle.trim();
    const cleanMessage = notifMessage.trim();
    if (!cleanTitle || !cleanMessage) return;

    onPublishAnnouncement(cleanTitle, cleanMessage);
    setNotifTitle("");
    setNotifMessage("");
    setNotifSentToast(true);
    setTimeout(() => setNotifSentToast(false), 3500);
  };

  const supportThreads = Array.from(
    supportMessages.reduce((map, msg) => {
      const uid = msg.userId || "local-operator";
      if (!map.has(uid)) {
        map.set(uid, {
          userId: uid,
          label:
            msg.sender === "user" && msg.senderName
              ? msg.senderName
              : liveUsers.find((u) => u.id === uid)?.name || "Operator",
          count: 0
        });
      }
      const entry = map.get(uid)!;
      if (msg.sender === "user" && msg.senderName) {
        entry.label = msg.senderName;
      }
      entry.count += 1;
      return map;
    }, new Map<string, { userId: string; label: string; count: number }>())
  ).map(([, val]) => val);

  const activeSupportUserId =
    selectedSupportUserId && supportThreads.some((t) => t.userId === selectedSupportUserId)
      ? selectedSupportUserId
      : [...supportMessages].reverse().find((m) => m.sender === "user" && m.userId)?.userId ||
        supportThreads[supportThreads.length - 1]?.userId ||
        "";

  const visibleSupportMessages =
    supportThreads.length > 1 && activeSupportUserId
      ? supportMessages.filter((m) => (m.userId || "local-operator") === activeSupportUserId)
      : supportMessages;

  const handleSendSupportReply = (e: FormEvent) => {
    e.preventDefault();
    const clean = supportDraft.trim();
    if (!clean) return;
    onSendSupportMessage(clean, "admin", activeSupportUserId || undefined);
    setSupportDraft("");
  };

  const handleSaveControls = () => {
    onSaveSystemSettings({
      ...localControls,
      sessionTimeoutMins: Math.min(1440, Math.max(1, Number(sessionTimeoutMins) || 30)),
      maxConcurrentStreams: Math.min(100, Math.max(1, Number(maxConcurrentStreams) || 8))
    });
    setControlsSavedToast(true);
    setTimeout(() => setControlsSavedToast(false), 3000);
  };

  const filteredUsers = managedUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.region.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div
      className={
        isMobileMode
          ? "min-h-[100dvh] w-full bg-[#f4f7fb] flex flex-col font-sans antialiased"
          : "min-h-screen w-full bg-[#edeef2] flex items-center justify-center p-2 md:p-4 font-sans antialiased"
      }
    >
      {/* Centered Desktop Application Window OR Full-Screen Mobile Admin Shell */}
      <div
        className={
          isMobileMode
            ? "w-full min-h-[100dvh] bg-white flex flex-col relative"
            : "w-full max-w-[960px] h-[760px] max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.18)] border border-slate-300/80 flex flex-col overflow-hidden relative"
        }
      >
        {/* Top Dark Admin Header */}
        <div
          className={`bg-gradient-to-r from-[#071526] via-[#0b1f38] to-[#081629] px-3 sm:px-4 ${
            isMobileMode ? "py-1.5 sticky top-0 z-30" : "py-2.5"
          } flex items-center justify-between border-b border-sky-400/15 shrink-0 select-none`}
        >
          <div className="flex items-center gap-2.5">
            {isMobileMode && (
              <button
                type="button"
                onClick={() => setShowMobileSidebar(true)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Open admin menu"
              >
                <Menu className="w-4.5 h-4.5" />
              </button>
            )}
            <div className="w-8 h-8 flex items-center justify-center shrink-0">
              <img
                src={MAIN_SOFTWARE_LOGO_URL}
                alt="KYC DEEP CAM Logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center"
              />
            </div>
            <div>
              <div className="text-[13px] font-extrabold tracking-wide text-white leading-none uppercase">
                KYC DEEP CAM
              </div>
              <div className="text-[9px] font-bold tracking-widest text-sky-300/80 uppercase mt-0.5">
                ADMIN PANEL
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 relative">
            {!isMobileMode && (
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                <span>Admin Panel</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("notifications")}
              className="relative w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
              aria-label="Open admin notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {announcements.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold flex items-center justify-center border border-[#071526]">
                  {announcements.length}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAdminMenu((prev) => !prev)}
                className="flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 border border-amber-400/30 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                <span className="w-5 h-5 rounded-full bg-amber-400/20 text-amber-400 flex items-center justify-center">
                  <Crown className="w-3 h-3" />
                </span>
                <span>Admin</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>

              {showAdminMenu && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#0d1c30] border border-sky-400/20 shadow-2xl py-1.5 z-50 text-xs text-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminMenu(false);
                      onExitAdmin();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-sky-500/15 text-left font-semibold cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                    <span>Back to Operator View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminMenu(false);
                      onLockAdmin();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-500/15 text-red-400 text-left font-semibold cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Admin Panel</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Quick Scrollable Admin Tabs */}
        {isMobileMode && (
          <div className="bg-[#0b1c33] border-b border-slate-800 px-2 py-1.5 flex items-center gap-1 overflow-x-auto scrollbar-none shrink-0">
            {sidebarNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? "bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white shadow-sm"
                      : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile Slide-Out Dark Admin Drawer */}
        {isMobileMode && showMobileSidebar && (
          <div className="fixed inset-0 z-[100] flex">
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setShowMobileSidebar(false)}
            />
            <div className="relative z-10 w-[265px] max-w-[82vw] h-full bg-gradient-to-b from-[#071526] to-[#0b1c33] border-r border-slate-800 flex flex-col justify-between p-3 shadow-2xl select-none">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center shrink-0">
                    <img
                      src={MAIN_SOFTWARE_LOGO_URL}
                      alt="KYC DEEP CAM Logo"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain object-center"
                    />
                  </div>
                  <span className="text-xs font-extrabold text-white uppercase tracking-wide">
                    Admin Menu
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileSidebar(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-1 flex-1 overflow-y-auto scrollbar-none">
                {sidebarNav.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setShowMobileSidebar(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      {item.id === "notifications" && announcements.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-bold">
                          {announcements.length}
                        </span>
                      )}
                      {item.id === "support" && supportMessages.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-200 text-[9px] font-bold">
                          {supportMessages.length}
                        </span>
                      )}
                      {item.id === "orders" && cryptoOrders.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 text-[9px] font-bold">
                          {cryptoOrders.length}
                        </span>
                      )}
                      {item.id === "licenses" && licenseKeys.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-yellow-400/25 text-yellow-200 text-[9px] font-bold">
                          {licenseKeys.length}
                        </span>
                      )}
                      {item.id === "sms" &&
                        smsRechargeRequests.filter((r) => r.status === "pending").length +
                          smsNumberOrders.filter((o) => o.status === "pending").length >
                          0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-400/25 text-blue-200 text-[9px] font-bold">
                            {smsRechargeRequests.filter((r) => r.status === "pending").length +
                              smsNumberOrders.filter((o) => o.status === "pending").length}
                          </span>
                        )}
                      {item.id === "gmail" && pendingGtwQueueCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 text-[9px] font-bold">
                          {pendingGtwQueueCount}
                        </span>
                      )}
                      {item.id === "security" && faceProfiles.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-sky-400/25 text-sky-200 text-[9px] font-bold">
                          {faceProfiles.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="pt-2.5 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileSidebar(false);
                    onExitAdmin();
                  }}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit Admin View</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Split Body */}
        <div className={isMobileMode ? "flex-1 flex flex-col" : "flex flex-1 overflow-hidden"}>
          {/* Left Dark Navigation Sidebar (PC Mode) */}
          {!isMobileMode && (
            <div className="w-[214px] bg-gradient-to-b from-[#071526] to-[#0b1c33] border-r border-slate-800 flex flex-col justify-between p-2.5 shrink-0 select-none">
              <div className="space-y-1 overflow-y-auto scrollbar-none">
                {sidebarNav.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.id === "notifications" && announcements.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-bold">
                          {announcements.length}
                        </span>
                      )}
                      {item.id === "support" && supportMessages.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-200 text-[9px] font-bold">
                          {supportMessages.length}
                        </span>
                      )}
                      {item.id === "orders" && cryptoOrders.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 text-[9px] font-bold">
                          {cryptoOrders.length}
                        </span>
                      )}
                      {item.id === "licenses" && licenseKeys.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-yellow-400/25 text-yellow-200 text-[9px] font-bold">
                          {licenseKeys.length}
                        </span>
                      )}
                      {item.id === "sms" &&
                        smsRechargeRequests.filter((r) => r.status === "pending").length +
                          smsNumberOrders.filter((o) => o.status === "pending").length >
                          0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-400/25 text-blue-200 text-[9px] font-bold">
                            {smsRechargeRequests.filter((r) => r.status === "pending").length +
                              smsNumberOrders.filter((o) => o.status === "pending").length}
                          </span>
                        )}
                      {item.id === "gmail" && pendingGtwQueueCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-400/25 text-amber-200 text-[9px] font-bold">
                          {pendingGtwQueueCount}
                        </span>
                      )}
                      {item.id === "security" && faceProfiles.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-sky-400/25 text-sky-200 text-[9px] font-bold">
                          {faceProfiles.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2.5 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between px-2 text-[10.5px] font-semibold text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Admin Mode</span>
                  </span>
                  <span className="text-[9px] text-slate-400 font-mono">ACTIVE</span>
                </div>
                <button
                  type="button"
                  onClick={onExitAdmin}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit Admin View</span>
                </button>
              </div>
            </div>
          )}

          {/* Right Admin Content Area */}
          <div
            className={
              isMobileMode
                ? "flex-1 bg-[#f4f7fb] p-2.5 pb-4"
                : "flex-1 bg-[#f4f7fb] overflow-y-auto p-5"
            }
          >
            {/* TAB 1: ADMIN DASHBOARD */}
            {activeTab === "dashboard" && (
              <div className={isMobileMode ? "space-y-2.5" : "space-y-4"}>
                <div>
                  <h1 className={isMobileMode ? "text-base font-extrabold text-slate-900 tracking-tight" : "text-[20px] font-extrabold text-slate-900 tracking-tight"}>
                    Admin Dashboard
                  </h1>
                  {!isMobileMode && (
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Complete control over your KYC DEEP CAM platform
                    </p>
                  )}
                </div>

                {/* 4 KPI Stat Cards */}
                <div className={isMobileMode ? "grid grid-cols-2 gap-2" : "grid grid-cols-2 lg:grid-cols-4 gap-3"}>
                  <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-2xs ${isMobileMode ? "p-2.5" : "p-3.5"}`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[9.5px] font-bold text-emerald-600 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span>{liveMetrics.onlineUsers.toLocaleString()}</span>
                      </span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500">Total Users</div>
                    <div className={`${isMobileMode ? "text-lg" : "text-[21px]"} font-black text-slate-900 tabular-nums leading-tight`}>
                      {liveMetrics.totalUsers.toLocaleString()}
                    </div>
                    {!isMobileMode && (
                      <div className="text-[10.5px] font-bold text-emerald-600 flex items-center gap-1.5 mt-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span>{liveMetrics.onlineUsers.toLocaleString()} Online Now</span>
                      </div>
                    )}
                  </div>

                  <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-2xs ${isMobileMode ? "p-2.5" : "p-3.5"}`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Activity className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[9.5px] font-bold text-emerald-600">
                        {liveMetrics.activeSessions.toLocaleString()} Tabs
                      </span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500">Live Browsing</div>
                    <div className={`${isMobileMode ? "text-lg" : "text-[21px]"} font-black text-slate-900 tabular-nums leading-tight`}>
                      {liveMetrics.liveBrowsingNow.toLocaleString()}
                    </div>
                    {!isMobileMode && (
                      <div className="text-[10.5px] font-bold text-emerald-600 flex items-center gap-1.5 mt-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span>{liveMetrics.activeSessions.toLocaleString()} Active Tabs</span>
                      </div>
                    )}
                  </div>

                  <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-2xs ${isMobileMode ? "p-2.5" : "p-3.5"}`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <DollarSign className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[9.5px] font-bold text-emerald-600">
                        {cryptoOrders.filter((o) => o.status === "completed").length} Approved
                      </span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500">Total Revenue</div>
                    <div className={`${isMobileMode ? "text-lg" : "text-[21px]"} font-black text-slate-900 tabular-nums leading-tight`}>
                      {liveMetrics.totalRevenue}
                    </div>
                    {!isMobileMode && (
                      <div className="text-[10.5px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                        <TrendingUp className="w-3 h-3" />
                        <span>
                          {cryptoOrders.filter((o) => o.status === "completed").length} Approved Orders
                        </span>
                      </div>
                    )}
                  </div>

                  <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-2xs ${isMobileMode ? "p-2.5" : "p-3.5"}`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <Headphones className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[9.5px] font-bold text-emerald-600">ONLINE</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500">Live Support</div>
                    <div className={`${isMobileMode ? "text-lg" : "text-[21px]"} font-black text-slate-900 tabular-nums leading-tight`}>
                      {liveMetrics.liveSupportCount}
                    </div>
                    {!isMobileMode && (
                      <div className="text-[10.5px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                        <TrendingUp className="w-3 h-3" />
                        <span>ONLINE</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Real-Time Daily Visitors & Live Browsing Telemetry Card */}
                <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-2xs ${isMobileMode ? "p-3 space-y-2" : "p-4 space-y-3"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shrink-0">
                        <Eye className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">
                          Real-Time Website Traffic
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                          <CalendarDays className="w-3 h-3 text-slate-400" />
                          <span>
                            {dailyVisitorStats.find((d) => d.isToday)?.dateKey || "Today"} • Visitors
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-extrabold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>LIVE</span>
                    </span>
                  </div>

                  <div className={`grid grid-cols-1 md:grid-cols-12 ${isMobileMode ? "gap-2" : "gap-3.5"} items-end`}>
                    <div className="md:col-span-5 grid grid-cols-2 gap-2">
                      <div className={`bg-slate-50/90 border border-slate-200/70 rounded-xl ${isMobileMode ? "p-2" : "p-3"}`}>
                        <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                          Daily Visitors
                        </div>
                        <div className={`${isMobileMode ? "text-xl" : "text-[26px]"} font-black text-slate-900 tabular-nums leading-tight mt-0.5`}>
                          {liveMetrics.dailyVisitors.toLocaleString()}
                        </div>
                      </div>

                      <div className={`bg-emerald-50/70 border border-emerald-200/80 rounded-xl ${isMobileMode ? "p-2" : "p-3"}`}>
                        <div className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Live Browsing</span>
                        </div>
                        <div className={`${isMobileMode ? "text-xl" : "text-[26px]"} font-black text-emerald-700 tabular-nums leading-tight mt-0.5`}>
                          {liveMetrics.liveBrowsingNow.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-7">
                      {dailyVisitorStats.length > 0 ? (
                        <div className={`grid grid-cols-7 gap-1.5 items-end ${isMobileMode ? "h-[64px] pt-1" : "h-[88px] pt-3"}`}>
                          {(() => {
                            const maxCount = Math.max(
                              1,
                              ...dailyVisitorStats.map((item) => item.count)
                            );
                            return dailyVisitorStats.map((day) => {
                              const heightPct = Math.max(
                                14,
                                Math.round((day.count / maxCount) * 100)
                              );
                              return (
                                <div
                                  key={day.dateKey}
                                  className="flex flex-col items-center justify-end h-full gap-1"
                                  title={`${day.dateKey}: ${day.count} visitor(s)`}
                                >
                                  <span
                                    className={`text-[10px] font-bold tabular-nums ${
                                      day.isToday ? "text-emerald-600" : "text-slate-600"
                                    }`}
                                  >
                                    {day.count}
                                  </span>
                                  <div className="w-full max-w-[28px] flex-1 bg-slate-100 rounded-md flex items-end overflow-hidden p-0.5">
                                    <div
                                      className={`w-full rounded-sm transition-all duration-300 ${
                                        day.isToday
                                          ? "bg-gradient-to-t from-emerald-500 to-sky-500"
                                          : "bg-slate-300"
                                      }`}
                                      style={{ height: `${heightPct}%` }}
                                    />
                                  </div>
                                  <span
                                    className={`text-[9.5px] font-bold truncate max-w-full ${
                                      day.isToday ? "text-emerald-700" : "text-slate-400"
                                    }`}
                                  >
                                    {day.label}
                                  </span>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 font-medium py-4 text-center">
                          Collecting real-time daily visitor telemetry...
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Active Admin Banner */}
                <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Admin Panel is now active. Full real-time system control enabled.</span>
                </div>

                {/* Live Real-Time Approval Queues */}
                {(() => {
                  const dashPendingSmsDeposits = smsRechargeRequests.filter(
                    (r) => r.status === "pending"
                  ).length;
                  const dashPendingSmsNumbers = smsNumberOrders.filter(
                    (o) => o.status === "pending"
                  ).length;
                  const dashPendingCrypto = cryptoOrders.filter(
                    (o) => o.status === "verifying" || o.status === "submitted"
                  ).length;

                  return (
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider">
                          Live Approval Queues
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          Real-Time Sync Active
                        </span>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab("sms")}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            dashPendingSmsDeposits > 0
                              ? "bg-amber-50/80 border-amber-200 hover:border-amber-400"
                              : "bg-slate-50/80 border-slate-200/70 hover:border-blue-300"
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            SMS Deposits
                          </div>
                          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                            {dashPendingSmsDeposits}
                            <span className="text-[10.5px] font-bold text-slate-500 ml-1">
                              Pending
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("sms")}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            dashPendingSmsNumbers > 0
                              ? "bg-blue-50/80 border-blue-200 hover:border-blue-400"
                              : "bg-slate-50/80 border-slate-200/70 hover:border-blue-300"
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            SMS Numbers
                          </div>
                          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                            {dashPendingSmsNumbers}
                            <span className="text-[10.5px] font-bold text-slate-500 ml-1">
                              Pending
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("orders")}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            dashPendingCrypto > 0
                              ? "bg-indigo-50/80 border-indigo-200 hover:border-indigo-400"
                              : "bg-slate-50/80 border-slate-200/70 hover:border-blue-300"
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Software Orders
                          </div>
                          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                            {dashPendingCrypto}
                            <span className="text-[10.5px] font-bold text-slate-500 ml-1">
                              Pending
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveTab("gmail")}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            pendingGtwQueueCount > 0
                              ? "bg-rose-50/80 border-rose-200 hover:border-rose-400"
                              : "bg-slate-50/80 border-slate-200/70 hover:border-blue-300"
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Global Gmail
                          </div>
                          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
                            {pendingGtwQueueCount}
                            <span className="text-[10.5px] font-bold text-slate-500 ml-1">
                              Queue
                            </span>
                          </div>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {/* Integrated Module Admin Panels (Inside Main Software Admin Panel) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-900 uppercase tracking-wider">
                      Integrated Module Admin Panels
                    </span>
                    <span className="text-[10.5px] font-semibold text-slate-500">
                      Managed centrally inside Main Admin
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Global Gmail Admin Panel Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                            <Mail className="w-4.5 h-4.5 text-rose-600" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-extrabold text-slate-900 truncate">
                              Global Gmail Admin Panel
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              Orders, TXIDs, Unlimited Passes, Stock &amp; Storefront Settings
                            </div>
                          </div>
                        </div>
                        <span className="text-[10.5px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md tabular-nums shrink-0 whitespace-nowrap">
                          {pendingGtwQueueCount} Queue
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div>
                          <div className="text-slate-400 font-semibold">Orders</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {gtwState.orders.length}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 font-semibold">Accounts Sold</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {gtwState.metrics.accountsSold.toLocaleString("en-US")}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 font-semibold">Gmail Users</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {registeredGtwAccounts.length}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("gmail")}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-black text-white text-[11.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open Global Gmail Admin
                      </button>
                    </div>

                    {/* SMS Page Admin Panel Card */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                            <MessageSquare className="w-4.5 h-4.5 text-sky-600" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-extrabold text-slate-900 truncate">
                              SMS Page Admin Panel
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              Top-Ups, Number Orders, {SMS_COUNTRIES_CATALOG.length} Countries &amp; {SMS_SERVICES_CATALOG.length} Apps
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10.5px] font-extrabold px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${
                            smsAdminConfig.smsHubLocked
                              ? "text-red-700 bg-red-50 border-red-200"
                              : "text-emerald-700 bg-emerald-50 border-emerald-200"
                          }`}
                        >
                          {smsAdminConfig.smsHubLocked ? "Locked" : "Active"}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                        <div>
                          <div className="text-slate-400 font-semibold">Pending Top-Ups</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {smsRechargeRequests.filter((r) => r.status === "pending").length}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 font-semibold">Number Orders</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {smsNumberOrders.filter((o) => o.status === "pending").length} Pending
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 font-semibold">SMS Users</div>
                          <div className="font-extrabold text-slate-900 tabular-nums">
                            {registeredSmsAccounts.length}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("sms")}
                        className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open SMS Page Admin
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick Admin Actions */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("sms")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <MessageSquare className="w-4 h-4 text-sky-600" />
                      <span>SMS Page Admin &amp; Top-Ups</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Approve user top-ups, credit wallets, and deliver OTP numbers.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("wallets")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Wallet className="w-4 h-4 text-amber-600" />
                      <span>Crypto Wallets &amp; QR</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Update deposit addresses and QR codes across software &amp; SMSPool.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("licenses")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <KeyRound className="w-4 h-4 text-violet-600" />
                      <span>License Keys</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Generate activation keys and manage active software subscriptions.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("notifications")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Send className="w-4 h-4 text-blue-600" />
                      <span>Post Announcement</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Publish live notifications to the software notification bell.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("support")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Headphones className="w-4 h-4 text-indigo-600" />
                      <span>Open Live Support</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Respond to active operator support messages in real time.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("system")}
                    className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-blue-400 text-left transition-all shadow-2xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Sliders className="w-4 h-4 text-emerald-600" />
                      <span>System Controls</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Manage Live Capture, CPU Monitoring, Auto Backup &amp; Registration.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: NOTIFICATIONS / ANNOUNCEMENTS */}
            {activeTab === "notifications" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900 tracking-tight">
                    Announcement &amp; Notification Center
                  </h1>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Notifications posted here immediately appear inside the app notification bell.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* Left: Send Notification Form */}
                  <form
                    onSubmit={handleSendNotification}
                    className="md:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3.5"
                  >
                    <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <Send className="w-4 h-4 text-blue-600" />
                      <span>Send Notification</span>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Notification Title
                      </label>
                      <input
                        type="text"
                        value={notifTitle}
                        onChange={(e) => setNotifTitle(e.target.value)}
                        placeholder="e.g. KYC DEEP CAM Update"
                        maxLength={100}
                        className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Message
                      </label>
                      <textarea
                        rows={4}
                        value={notifMessage}
                        onChange={(e) => setNotifMessage(e.target.value)}
                        placeholder="Write announcement or update message..."
                        maxLength={350}
                        className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifTitle("");
                          setNotifMessage("");
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!notifTitle.trim() || !notifMessage.trim()}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Now</span>
                      </button>
                    </div>
                  </form>

                  {/* Right: Live Preview + Sent Status */}
                  <div className="md:col-span-5 space-y-3">
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-2.5">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Live Bell Preview
                      </div>
                      <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/70 flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#091526] text-emerald-400 flex items-center justify-center shrink-0">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {notifTitle.trim() || "KYC DEEP CAM"}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug break-words">
                            {notifMessage.trim() || "Your announcement preview will appear here."}
                          </p>
                          <div className="text-[9.5px] text-slate-400 font-medium mt-1">
                            Just now
                          </div>
                        </div>
                      </div>
                    </div>

                    {notifSentToast && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Notification Sent Successfully!</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Google Translate Voice Studio (50 Country Languages) */}
                <NotificationTranslator
                  onApplyToTitle={(txt) => setNotifTitle(txt.slice(0, 100))}
                  onApplyToMessage={(txt) => setNotifMessage(txt.slice(0, 350))}
                />

                {/* Published Announcements List */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                      Published Notifications ({announcements.length})
                    </h3>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400 font-medium">
                      No notifications published yet. Send one above to display it in the app bell.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {announcements.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">
                                {item.title}
                              </span>
                              <span className="text-[10px] text-slate-400 font-medium">
                                {item.timeLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 break-words">
                              {item.message}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteAnnouncement(item.id)}
                            aria-label="Delete announcement"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: LIVE SUPPORT */}
            {activeTab === "support" && (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col h-[560px] overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4.5 h-4.5 text-blue-600" />
                    <h2 className="text-sm font-extrabold text-slate-900">Live Support</h2>
                  </div>
                  <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>Online</span>
                  </span>
                </div>

                {supportThreads.length > 1 && (
                  <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80 flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                      Threads:
                    </span>
                    {supportThreads.map((thread) => (
                      <button
                        key={thread.userId}
                        type="button"
                        onClick={() => setSelectedSupportUserId(thread.userId)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer shrink-0 ${
                          activeSupportUserId === thread.userId
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {thread.label} ({thread.count})
                      </button>
                    ))}
                  </div>
                )}

                <div ref={supportScrollRef} className="flex-1 p-4 space-y-3 overflow-y-auto bg-slate-50/50">
                  {visibleSupportMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-1.5">
                      <Headphones className="w-7 h-7 text-slate-300" />
                      <div className="text-xs font-bold text-slate-600">No live support messages yet</div>
                      <p className="text-[11px]">
                        Messages sent by operators or admins appear here in real time.
                      </p>
                    </div>
                  ) : (
                    visibleSupportMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender === "admin" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl text-xs shadow-2xs ${
                            msg.sender === "admin"
                              ? "bg-[#1d4ed8] text-white rounded-br-sm"
                              : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                          }`}
                        >
                          {msg.senderName && (
                            <div
                              className={`text-[9.5px] font-extrabold uppercase tracking-wider mb-0.5 ${
                                msg.sender === "admin" ? "text-blue-200" : "text-sky-600"
                              }`}
                            >
                              {msg.senderName}
                            </div>
                          )}
                          <p className="leading-relaxed break-words">{msg.text}</p>
                          <div
                            className={`text-[9.5px] mt-1 ${
                              msg.sender === "admin" ? "text-blue-100 text-right" : "text-slate-400"
                            }`}
                          >
                            {msg.time}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSendSupportReply}
                  className="p-3 border-t border-slate-100 bg-white flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={supportDraft}
                    onChange={(e) => setSupportDraft(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-[#1d4ed8] hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer transition-colors"
                    aria-label="Send message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3.5: CRYPTO ORDERS */}
            {activeTab === "orders" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="text-[18px] font-extrabold text-slate-900">
                      Crypto Purchase Orders
                    </h1>
                    <p className="text-xs text-slate-500 font-medium">
                      Verify TXID submissions and unlock software credentials in real time
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("wallets")}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                  >
                    <Wallet className="w-3.5 h-3.5 text-blue-600" />
                    <span>Edit Deposit Wallets</span>
                  </button>
                </div>

                {cryptoOrders.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-xs text-slate-400 font-medium shadow-2xs">
                    No crypto purchase orders submitted yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {cryptoOrders.map((order) => {
                      const approvedAtMs = order.approvedAt ? Date.parse(order.approvedAt) : NaN;
                      const waitRemainingMs = Number.isFinite(approvedAtMs)
                        ? Math.max(0, approvedAtMs + ORDER_WAIT_MS - licenseNowMs)
                        : 0;
                      const waitSecsTotal = Math.ceil(waitRemainingMs / 1000);
                      const waitText = `${Math.floor(waitSecsTotal / 60)
                        .toString()
                        .padStart(2, "0")}:${(waitSecsTotal % 60).toString().padStart(2, "0")}`;
                      const defaultOrderDuration: LicenseDurationId =
                        order.planId === "pro"
                          ? "6_months"
                          : order.planId === "advanced"
                            ? "1_year"
                            : "lifetime";
                      const inlineDuration = orderManualDurations[order.id] || defaultOrderDuration;
                      const inlineKey = orderManualKeys[order.id] || "";

                      return (
                        <div
                          key={order.id}
                          className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-extrabold text-slate-900">
                                  {order.planName}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-100 text-blue-700 text-[10px] font-bold">
                                  ${order.amountUsd.toFixed(2)} {order.currencyLabel}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                    order.status === "completed"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : order.status === "approved"
                                        ? "bg-sky-50 text-sky-700 border border-sky-200"
                                        : order.status === "declined"
                                          ? "bg-red-50 text-red-700 border border-red-200"
                                          : "bg-amber-50 text-amber-700 border border-amber-200"
                                  }`}
                                >
                                  {order.status === "approved"
                                    ? waitRemainingMs > 0
                                      ? `approved • wait ${waitText}`
                                      : "approved • ready for manual key"
                                    : order.status === "declined"
                                      ? "Payment Failed"
                                      : order.status === "completed"
                                        ? "Approved & Code Sent"
                                        : "Processing"}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 font-mono truncate">
                                TXID: {order.txid}
                              </div>
                              <div className="text-[10.5px] text-slate-500">
                                Delivery: {order.deliveryContact} • {order.timeLabel}
                              </div>
                              {order.licenseKey && (
                                <div className="text-[10.5px] font-mono font-bold text-emerald-700">
                                  Activation Code: {order.licenseKey} (Visible Immediately in User Box)
                                </div>
                              )}
                            </div>

                            <div className="shrink-0 flex items-center gap-2">
                              {order.status === "completed" ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Activation Code Sent</span>
                                </span>
                              ) : order.status === "declined" ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold">
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Payment Failed</span>
                                </span>
                              ) : order.status === "approved" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderForKey(order.id);
                                    setLicenseDuration(inlineDuration);
                                    setActiveTab("licenses");
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>Open License Keys Tab</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onApproveCryptoOrder?.(
                                        order.id,
                                        inlineKey.trim() || undefined,
                                        inlineDuration
                                      )
                                    }
                                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    <span>Approve &amp; Issue Activation Code</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeclineCryptoOrder?.(order.id)}
                                    className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-bold cursor-pointer transition-colors"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {order.status === "approved" && (
                            <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="text"
                                value={inlineKey}
                                onChange={(e) =>
                                  setOrderManualKeys((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value.toUpperCase()
                                  }))
                                }
                                placeholder="Enter or generate manual license key for user box..."
                                maxLength={80}
                                className="flex-1 bg-white border border-sky-300 focus:border-blue-500 rounded-lg px-3 py-1.5 text-xs font-mono font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setOrderManualKeys((prev) => ({
                                    ...prev,
                                    [order.id]: generateLicenseKeyCode()
                                  }))
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Generate</span>
                              </button>
                              <select
                                value={inlineDuration}
                                onChange={(e) =>
                                  setOrderManualDurations((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value as LicenseDurationId
                                  }))
                                }
                                aria-label="Order manual license duration"
                                className="bg-white border border-sky-300 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-800 focus:outline-none cursor-pointer"
                              >
                                {LICENSE_DURATIONS.map((dur) => (
                                  <option key={dur.id} value={dur.id}>
                                    {dur.badgeLabel}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const keyToSend = (
                                    inlineKey.trim() || generateLicenseKeyCode()
                                  ).toUpperCase();
                                  onCreateLicenseKey?.(keyToSend, inlineDuration, order.id);
                                  setOrderManualKeys((prev) => ({ ...prev, [order.id]: "" }));
                                }}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Send Manual Key</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3.55: SUBSCRIPTION CRYPTO WALLETS */}
            {activeTab === "wallets" && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-4.5 h-4.5 text-blue-600 shrink-0" />
                      <div>
                        <h1 className="text-[16px] font-extrabold text-slate-900 tracking-tight">
                          Subscription Crypto Wallets &amp; QR Scanners
                        </h1>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Updating any wallet automatically updates its scannable QR code in real time—or attach a custom QR scanner image per coin
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setWalletDrafts(buildWalletDraftMap(CRYPTO_WALLETS));
                        setWalletQrDrafts({});
                        setWalletsError(null);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Defaults</span>
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const missing = CRYPTO_WALLETS.find(
                        (w) => !(walletDrafts[w.id] || "").trim()
                      );
                      if (missing) {
                        setWalletsError(
                          `${missing.coinName} (${missing.shortLabel}) wallet address cannot be empty.`
                        );
                        return;
                      }
                      setWalletsError(null);
                      const nextWallets: CryptoWalletOption[] = CRYPTO_WALLETS.map((base) => ({
                        ...base,
                        address: (walletDrafts[base.id] || base.address).trim().slice(0, 160),
                        qrImageUrl: walletQrDrafts[base.id] || undefined
                      }));
                      onSaveCryptoWallets?.(nextWallets);
                      setWalletsSavedToast(true);
                      setTimeout(() => setWalletsSavedToast(false), 3500);
                    }}
                    className="space-y-3"
                  >
                    <div className="space-y-2.5">
                      {CRYPTO_WALLETS.map((baseWallet) => {
                        const currentVal = walletDrafts[baseWallet.id] ?? "";
                        const customQr = walletQrDrafts[baseWallet.id];
                        const isCopied = copiedWalletId === baseWallet.id;
                        return (
                          <div
                            key={baseWallet.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                          >
                            {/* Left: Coin header + Wallet address + Action buttons */}
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <CryptoCoinBadge currencyId={baseWallet.id} size="sm" />
                                  <div>
                                    <div className="text-xs font-extrabold text-slate-900">
                                      {baseWallet.coinName} ({baseWallet.symbol})
                                    </div>
                                    <div className="text-[10px] font-semibold text-slate-500">
                                      Network: {baseWallet.network}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <input
                                    ref={(el) => {
                                      walletQrFileInputsRef.current[baseWallet.id] = el;
                                    }}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = "";
                                      if (!file) return;
                                      try {
                                        const compressed = await compressWalletQrImage(file);
                                        setWalletQrDrafts((prev) => ({
                                          ...prev,
                                          [baseWallet.id]: compressed
                                        }));
                                        setWalletsError(null);
                                      } catch {
                                        setWalletsError(
                                          `Could not read QR image for ${baseWallet.shortLabel}. Please upload a valid PNG/JPG/WebP image.`
                                        );
                                      }
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      walletQrFileInputsRef.current[baseWallet.id]?.click()
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <Upload className="w-3 h-3" />
                                    <span>{customQr ? "Change QR" : "Upload QR"}</span>
                                  </button>
                                  {customQr && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setWalletQrDrafts((prev) => {
                                          const next = { ...prev };
                                          delete next[baseWallet.id];
                                          return next;
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                      title="Switch back to auto-generated live QR scanner"
                                    >
                                      <X className="w-3 h-3" />
                                      <span>Auto QR</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await copyTextSafely(currentVal.trim());
                                      if (ok) {
                                        setCopiedWalletId(baseWallet.id);
                                        setTimeout(() => setCopiedWalletId(null), 1500);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-600" />
                                        <span className="text-emerald-700">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setWalletDrafts((prev) => ({
                                        ...prev,
                                        [baseWallet.id]: baseWallet.address
                                      }));
                                      setWalletQrDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[baseWallet.id];
                                        return next;
                                      });
                                      setWalletsError(null);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Default</span>
                                  </button>
                                </div>
                              </div>
                              <input
                                type="text"
                                value={currentVal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setWalletDrafts((prev) => ({ ...prev, [baseWallet.id]: val }));
                                  if (walletsError) setWalletsError(null);
                                }}
                                placeholder={`Enter ${baseWallet.shortLabel} wallet address`}
                                maxLength={160}
                                className="w-full bg-white border border-slate-300 focus:border-blue-500 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
                              />
                            </div>

                            {/* Right: Live Per-Wallet QR Scanner Preview */}
                            <div className="shrink-0 flex flex-col items-center justify-center bg-white border border-slate-200 rounded-xl p-2 w-full sm:w-[112px] shadow-2xs">
                              <div className="relative flex items-center justify-center w-[84px] h-[84px]">
                                {customQr ? (
                                  <img
                                    src={customQr}
                                    alt={`${baseWallet.shortLabel} QR Scanner`}
                                    className="w-[84px] h-[84px] object-contain rounded"
                                  />
                                ) : (
                                  <>
                                    <QRCodeSVG
                                      value={currentVal.trim() || baseWallet.address}
                                      size={84}
                                      level="H"
                                      bgColor="#ffffff"
                                      fgColor="#111827"
                                      includeMargin={false}
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                      <div className="w-5 h-5 rounded-full bg-white p-0.5 shadow-xs flex items-center justify-center">
                                        <CryptoCoinBadge currencyId={baseWallet.id} size="sm" />
                                      </div>
                                    </div>
                                  </>
                                )}
                              </div>
                              <span
                                className={`mt-1 inline-flex items-center gap-1 text-[9px] font-bold ${
                                  customQr ? "text-blue-700" : "text-emerald-700"
                                }`}
                              >
                                <QrCode className="w-2.5 h-2.5 shrink-0" />
                                <span>{customQr ? "Custom QR" : "Live QR"}</span>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {walletsError && (
                      <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                        {walletsError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500 font-medium">
                        Both the wallet address and its specific QR scanner sync immediately to user payment screens.
                      </span>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save &amp; Sync Wallets &amp; Scanners</span>
                      </button>
                    </div>
                  </form>

                  {walletsSavedToast && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Crypto wallets and QR scanners updated &amp; synced in real time!</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3.6: LICENSE KEYS */}
            {activeTab === "licenses" && (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4.5 h-4.5 text-amber-500 shrink-0" />
                      <h1 className="text-[16px] font-extrabold text-slate-900 tracking-tight">
                        User Software Activation License Keys
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLicenseInput(generateLicenseKeyCode())}
                      className="px-3.5 py-1.5 rounded-full bg-[#eab308] hover:bg-[#ca8a04] text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Generate Key</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Generate specific activation keys to distribute to users. Users enter these keys
                    to unlock the software. These keys{" "}
                    <span className="font-bold underline text-slate-700">cannot</span> be used to
                    access the Admin Panel.
                  </p>

                  {/* Key Input + 7 Duration Timer Select + Target Approved Order + Activate License Key Button */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const chosenKey = (licenseInput.trim() || generateLicenseKeyCode()).toUpperCase();
                      const resolvedOrderId =
                        selectedOrderForKey && selectedOrderForKey !== "none"
                          ? selectedOrderForKey
                          : undefined;
                      onCreateLicenseKey?.(chosenKey, licenseDuration, resolvedOrderId);
                      setLicenseInput("");
                      setSelectedOrderForKey("");
                      setLicenseCreatedToast(true);
                      setTimeout(() => setLicenseCreatedToast(false), 3000);
                    }}
                    className="space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={licenseInput}
                        onChange={(e) => setLicenseInput(e.target.value.toUpperCase())}
                        placeholder="Enter license key to activate..."
                        maxLength={80}
                        className="flex-1 bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-2 text-xs font-mono font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
                      />
                      <select
                        value={licenseDuration}
                        onChange={(e) => setLicenseDuration(e.target.value as LicenseDurationId)}
                        aria-label="License key duration"
                        className="bg-white border border-slate-300 focus:border-blue-500 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
                      >
                        {LICENSE_DURATIONS.map((dur) => (
                          <option key={dur.id} value={dur.id}>
                            {dur.selectLabel}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0 transition-all"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {selectedOrderForKey && selectedOrderForKey !== "none"
                            ? "Create & Send to Order Box"
                            : "Activate License Key"}
                        </span>
                      </button>
                    </div>

                    {waitingApprovedOrders.length > 0 && (
                      <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label
                          htmlFor="assignOrderForLicense"
                          className="text-[11px] font-bold text-sky-900 shrink-0"
                        >
                          Deliver Directly to Approved Order Box:
                        </label>
                        <select
                          id="assignOrderForLicense"
                          value={selectedOrderForKey || "none"}
                          onChange={(e) => setSelectedOrderForKey(e.target.value)}
                          className="flex-1 bg-white border border-sky-300 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-800 focus:outline-none cursor-pointer"
                        >
                          <option value="none">Standalone Key (Do Not Attach to Order)</option>
                          {waitingApprovedOrders.map((ord) => (
                            <option key={ord.id} value={ord.id}>
                              {ord.status === "approved" ? "[APPROVED • WAIT 3M] " : "[PENDING] "}
                              {ord.planName} — {ord.deliveryContact} ({ord.txid.slice(0, 12)}...)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </form>

                  {licenseCreatedToast && (
                    <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        License key created &amp; delivered in real time!
                      </span>
                    </div>
                  )}

                  {/* License Keys Table */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] font-extrabold text-slate-700">
                            <th className="py-2.5 px-3">License Key String</th>
                            <th className="py-2.5 px-3">Timer / Duration</th>
                            <th className="py-2.5 px-3">Expiration Time / Remaining</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 px-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 bg-[#14171c] text-white">
                          {licenseKeys.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-8 text-center text-xs text-slate-400 font-medium"
                              >
                                No software license keys generated yet. Click{" "}
                                <strong className="text-amber-300">Generate Key</strong> or enter a
                                custom key above.
                              </td>
                            </tr>
                          ) : (
                            licenseKeys.map((lic) => {
                              const remaining = formatLicenseRemaining(lic.expiresAt, licenseNowMs);
                              const isExpired =
                                lic.status === "expired" ||
                                lic.status === "revoked" ||
                                remaining.expired;
                              const isCopied = copiedLicenseId === lic.id;
                              return (
                                <tr
                                  key={lic.id}
                                  className="hover:bg-[#1c2028] transition-colors text-[11.5px]"
                                >
                                  <td className="py-2.5 px-3 font-mono font-bold text-amber-300 whitespace-nowrap">
                                    {lic.keyString}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                                      <Clock className="w-3 h-3" />
                                      <span>{lic.durationLabel}</span>
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] font-bold">
                                    {isExpired ? (
                                      <span className="inline-block px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                                        Expired
                                      </span>
                                    ) : (
                                      <span className="text-cyan-400">{remaining.text}</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    {isExpired ? (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                                        <XCircle className="w-3 h-3" />
                                        <span>Expired</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Active</span>
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const ok = await copyTextSafely(lic.keyString);
                                          if (ok) {
                                            setCopiedLicenseId(lic.id);
                                            setTimeout(() => setCopiedLicenseId(null), 1800);
                                          }
                                        }}
                                        aria-label="Copy license key"
                                        className="w-7 h-7 rounded-full border border-slate-600 hover:border-sky-400 text-slate-300 hover:text-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        {isCopied ? (
                                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteLicenseKey?.(lic.id)}
                                        aria-label="Delete license key"
                                        className="w-7 h-7 rounded-full border border-red-500/50 hover:bg-red-500/20 text-red-400 inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3.8: SMS CONTROL (ADMIN ONLY BALANCE RECHARGE, LOCKS & SERVICES) */}
            {activeTab === "sms" && (() => {
              const targetOptionsMap = new Map<string, { id: string; label: string; email: string }>();
              smsWalletsList.forEach((w) => {
                targetOptionsMap.set(w.userId, {
                  id: w.userId,
                  label: w.displayName || w.handle || w.userId,
                  email: w.userId
                });
              });
              liveUsers.forEach((u) => {
                if (!targetOptionsMap.has(u.id)) {
                  targetOptionsMap.set(u.id, {
                    id: u.id,
                    label: u.name,
                    email: u.email
                  });
                } else {
                  const existing = targetOptionsMap.get(u.id)!;
                  targetOptionsMap.set(u.id, { ...existing, label: u.name || existing.label, email: u.email });
                }
              });
              const targetUsersList = Array.from(targetOptionsMap.values());
              const currentTargetWallet = smsWalletsList.find(
                (w) => w.userId === selectedSmsTargetUid
              );
              const pendingRecharges = smsRechargeRequests.filter((r) => r.status === "pending");
              const pendingNumberOrders = smsNumberOrders.filter((o) => o.status === "pending");

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h1 className="text-[18px] font-extrabold text-slate-900 flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-blue-600" />
                        <span>SMS Page Admin Panel &amp; Balance Control</span>
                      </h1>
                      <p className="text-xs text-slate-500 font-medium">
                        Manage SMS Page logins, wallet top-up requests, virtual number/SIM orders, {SMS_COUNTRIES_CATALOG.length} countries, and {SMS_SERVICES_CATALOG.length} app locks directly inside the main admin panel.
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                        smsAdminConfig.smsHubLocked
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {smsAdminConfig.smsHubLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{smsAdminConfig.smsHubLocked ? "MASTER LOCKED" : "MASTER UNLOCKED"}</span>
                    </span>
                  </div>

                  {smsAdminFeedback && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{smsAdminFeedback}</span>
                    </div>
                  )}

                  {/* 1. Master Lock & Module Lock Controls */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Global SMS Lock &amp; Unlock Switches
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveSmsAdminConfig?.({
                            ...smsAdminConfig,
                            smsHubLocked: !smsAdminConfig.smsHubLocked,
                            updatedAt: new Date().toISOString()
                          });
                          showSmsFeedback(
                            !smsAdminConfig.smsHubLocked
                              ? "SMS Hub locked for all regular users"
                              : "SMS Hub unlocked globally"
                          );
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          smsAdminConfig.smsHubLocked
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : "bg-red-600 hover:bg-red-700 text-white"
                        }`}
                      >
                        {smsAdminConfig.smsHubLocked ? (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Unlock SMS Hub</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Lock SMS Hub</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        {
                          key: "buyNumberLocked" as const,
                          label: "Buy Number (OTP)",
                          inverted: true,
                          activeText: "Unlocked",
                          lockedText: "Locked"
                        },
                        {
                          key: "rentNumberLocked" as const,
                          label: "Rent Number (SIM)",
                          inverted: true,
                          activeText: "Unlocked",
                          lockedText: "Locked"
                        },
                        {
                          key: "rechargeEnabled" as const,
                          label: "User Top-Up Requests",
                          inverted: false,
                          activeText: "Enabled",
                          lockedText: "Locked"
                        }
                      ].map((item) => {
                        const rawVal = smsAdminConfig[item.key];
                        const isOpen = item.inverted ? !rawVal : rawVal;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              onSaveSmsAdminConfig?.({
                                ...smsAdminConfig,
                                [item.key]: !rawVal,
                                updatedAt: new Date().toISOString()
                              });
                              showSmsFeedback(`${item.label} updated`);
                            }}
                            className={`flex items-center justify-between p-3 rounded-xl border text-left cursor-pointer transition-all ${
                              isOpen
                                ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                                : "bg-red-50/70 border-red-200 text-red-900"
                            }`}
                          >
                            <div>
                              <div className="text-xs font-extrabold">{item.label}</div>
                              <div className="text-[10px] font-bold opacity-80">
                                {isOpen ? item.activeText : item.lockedText}
                              </div>
                            </div>
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                isOpen ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
                              }`}
                            >
                              {isOpen ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Individual SMS Service Lock Matrix */}
                    {(() => {
                      const popularCount = SMS_SERVICES_CATALOG.filter(
                        (s) => !s.category || s.category === "popular"
                      ).length;
                      const datingCount = SMS_SERVICES_CATALOG.filter(
                        (s) => s.category === "dating"
                      ).length;
                      const bankingCount = SMS_SERVICES_CATALOG.filter(
                        (s) => s.category === "banking"
                      ).length;
                      const srvQuery = smsServiceLockSearch.trim().toLowerCase();
                      const filteredServices = SMS_SERVICES_CATALOG.filter((srv) => {
                        const cat = srv.category || "popular";
                        if (smsServiceLockCategory !== "all" && cat !== smsServiceLockCategory) {
                          return false;
                        }
                        if (srvQuery && !srv.name.toLowerCase().includes(srvQuery)) {
                          return false;
                        }
                        return true;
                      });

                      return (
                        <div className="pt-2 border-t border-slate-100 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-600">
                              Individual SMS Services ({SMS_SERVICES_CATALOG.length} Apps — Click to Lock / Unlock):
                            </span>
                            <span className="text-[10.5px] font-bold text-slate-500 tabular-nums">
                              {smsAdminConfig.lockedServiceIds.length} Locked
                            </span>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <div className="relative flex-1 min-w-[180px]">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                value={smsServiceLockSearch}
                                onChange={(e) => setSmsServiceLockSearch(e.target.value)}
                                placeholder="Search 165 apps (e.g. Tinder, Bumble, US Bank, Cash App)..."
                                className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-lg pl-8 pr-3 py-1.5 text-[11px] font-semibold text-slate-900 focus:outline-none"
                              />
                            </div>
                            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg overflow-x-auto">
                              {[
                                { id: "all" as const, label: `All (${SMS_SERVICES_CATALOG.length})` },
                                { id: "dating" as const, label: `Dating (${datingCount})` },
                                { id: "banking" as const, label: `US Bank (${bankingCount})` },
                                { id: "popular" as const, label: `Popular (${popularCount})` }
                              ].map((catTab) => (
                                <button
                                  key={catTab.id}
                                  type="button"
                                  onClick={() => setSmsServiceLockCategory(catTab.id)}
                                  className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                    smsServiceLockCategory === catTab.id
                                      ? "bg-white text-slate-900 shadow-2xs"
                                      : "text-slate-600 hover:text-slate-900"
                                  }`}
                                >
                                  {catTab.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                            {filteredServices.length === 0 ? (
                              <div className="text-[11px] text-slate-400 py-2">
                                No matching SMS services found.
                              </div>
                            ) : (
                              filteredServices.map((srv) => {
                                const isSrvLocked = smsAdminConfig.lockedServiceIds.includes(srv.id);
                                return (
                                  <button
                                    key={srv.id}
                                    type="button"
                                    onClick={() => {
                                      const nextIds = isSrvLocked
                                        ? smsAdminConfig.lockedServiceIds.filter((id) => id !== srv.id)
                                        : [...smsAdminConfig.lockedServiceIds, srv.id].slice(0, 165);
                                      onSaveSmsAdminConfig?.({
                                        ...smsAdminConfig,
                                        lockedServiceIds: nextIds,
                                        updatedAt: new Date().toISOString()
                                      });
                                      showSmsFeedback(
                                        `${srv.name} ${isSrvLocked ? "unlocked" : "locked"}`
                                      );
                                    }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer transition-all ${
                                      isSrvLocked
                                        ? "bg-red-50 border-red-200 text-red-700"
                                        : "bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300"
                                    }`}
                                  >
                                    {isSrvLocked ? (
                                      <Lock className="w-3 h-3 text-red-600" />
                                    ) : (
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    )}
                                    <span>{srv.name}</span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 2. Admin-Only Balance Recharge & User SMS Lock */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-emerald-600" />
                          <span>User Wallet Recharge &amp; Lock</span>
                        </h2>
                        {currentTargetWallet && (
                          <button
                            type="button"
                            onClick={() => {
                              onAdminToggleSmsUserLock?.(
                                selectedSmsTargetUid,
                                !currentTargetWallet.isLocked
                              );
                              showSmsFeedback(
                                !currentTargetWallet.isLocked
                                  ? "User SMS access locked"
                                  : "User SMS access unlocked"
                              );
                            }}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                              currentTargetWallet.isLocked
                                ? "bg-emerald-600 text-white"
                                : "bg-red-100 text-red-700 hover:bg-red-200"
                            }`}
                          >
                            {currentTargetWallet.isLocked ? (
                              <>
                                <Unlock className="w-3 h-3" />
                                <span>Unlock User</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                <span>Lock User</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="text-[10.5px] font-bold text-slate-500 block mb-1">
                          Select Target Operator Wallet
                        </label>
                        <select
                          value={selectedSmsTargetUid}
                          onChange={(e) => setSelectedSmsTargetUid(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-500 cursor-pointer"
                        >
                          {targetUsersList.map((u) => {
                            const w = smsWalletsList.find((x) => x.userId === u.id);
                            return (
                              <option key={u.id} value={u.id}>
                                {u.label} ({u.email}) — Bal: ${(w?.balance ?? 0).toFixed(2)}
                                {w?.isLocked ? " [LOCKED]" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Target Wallet Summary Strip */}
                      <div className="grid grid-cols-3 gap-2 bg-slate-900 text-white rounded-xl p-2.5">
                        <div className="text-center">
                          <div className="text-sm font-black text-sky-400 tabular-nums">
                            ${(currentTargetWallet?.balance ?? 0).toFixed(2)}
                          </div>
                          <div className="text-[9.5px] text-slate-400 font-semibold">Balance</div>
                        </div>
                        <div className="text-center border-x border-slate-700">
                          <div className="text-sm font-black text-emerald-400 tabular-nums">
                            ${(currentTargetWallet?.deposited ?? 0).toFixed(2)}
                          </div>
                          <div className="text-[9.5px] text-slate-400 font-semibold">Deposited</div>
                        </div>
                        <div className="text-center">
                          <div className="text-sm font-black text-white tabular-nums">
                            {(currentTargetWallet?.ordersCount ?? 0).toLocaleString("en-US")}
                          </div>
                          <div className="text-[9.5px] text-slate-400 font-semibold">Orders</div>
                        </div>
                      </div>

                      {/* Quick Admin Recharge Amounts */}
                      <div className="space-y-1.5">
                        <span className="text-[10.5px] font-bold text-slate-500 block">
                          Instant Admin Balance Recharge:
                        </span>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[5, 10, 25, 50, 100].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => {
                                onAdminRechargeSmsWallet?.(selectedSmsTargetUid, amt, "Admin Instant Recharge");
                                showSmsFeedback(`+$${amt.toFixed(2)} recharged to user`);
                              }}
                              className="py-1.5 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-xs font-extrabold tabular-nums transition-colors cursor-pointer"
                            >
                              +${amt}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom Recharge + Exact Balance Override */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="flex gap-1">
                          <input
                            type="number"
                            min="0.5"
                            max="50000"
                            step="0.5"
                            value={smsRechargeCustomAmt}
                            onChange={(e) => setSmsRechargeCustomAmt(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const n = parseFloat(smsRechargeCustomAmt);
                              if (!Number.isFinite(n) || n <= 0) return;
                              onAdminRechargeSmsWallet?.(selectedSmsTargetUid, n, "Admin Custom Credit");
                              showSmsFeedback(`+$${n.toFixed(2)} credited to wallet`);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                          >
                            +Add
                          </button>
                        </div>

                        <div className="flex gap-1">
                          <input
                            type="number"
                            min="0"
                            max="50000"
                            step="0.5"
                            value={smsExactBalInput}
                            onChange={(e) => setSmsExactBalInput(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const n = parseFloat(smsExactBalInput);
                              if (!Number.isFinite(n) || n < 0) return;
                              onAdminSetSmsBalance?.(selectedSmsTargetUid, n);
                              showSmsFeedback(`Balance set to $${n.toFixed(2)}`);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-black text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                          >
                            Set $
                          </button>
                        </div>
                      </div>

                      {/* Admin-Only SMSPool REST API Key Management */}
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold text-slate-600 flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                            <span>SMSPool REST API Key (Admin Only)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onAdminRegenerateSmsApiKey?.(selectedSmsTargetUid);
                              showSmsFeedback("SMSPool REST API Key regenerated");
                            }}
                            className="text-[10px] font-extrabold text-blue-600 hover:text-blue-700 cursor-pointer"
                          >
                            Regenerate
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                          <span className="flex-1 text-[11px] font-mono text-emerald-300 truncate">
                            {showTargetSmsApiKey
                              ? currentTargetWallet?.apiKey || "smsp_live_98f2a41c7d0e3b6284a91f0c"
                              : "smsp_live_••••••••••••••••••••••••"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowTargetSmsApiKey((prev) => !prev)}
                            title={showTargetSmsApiKey ? "Hide API Key" : "Reveal API Key"}
                            className="text-slate-400 hover:text-white cursor-pointer p-0.5"
                          >
                            {showTargetSmsApiKey ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const key =
                                currentTargetWallet?.apiKey || "smsp_live_98f2a41c7d0e3b6284a91f0c";
                              copyTextSafely(key);
                              setCopiedSmsApiKey(true);
                              window.setTimeout(() => setCopiedSmsApiKey(false), 1600);
                              showSmsFeedback("API Key copied");
                            }}
                            className="text-[10.5px] font-extrabold text-sky-400 hover:text-sky-300 cursor-pointer px-1 inline-flex items-center gap-1"
                          >
                            {copiedSmsApiKey ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 3. Admin Service Provisioning (Grant Numbers & SIM Rentals) */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                        <Gift className="w-4 h-4 text-blue-600" />
                        <span>Grant SMS &amp; SIM Services to User</span>
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Directly provision virtual numbers or dedicated SIM rentals into the operator&apos;s SMS Hub without charging their wallet.
                      </p>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">
                            Target Country ({SMS_COUNTRIES_CATALOG.length} Countries)
                          </label>
                          <select
                            value={smsGrantCountryCode}
                            onChange={(e) => setSmsGrantCountryCode(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 cursor-pointer"
                          >
                            {SMS_COUNTRIES_CATALOG.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.flag} {c.name} ({c.dial})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">
                            Virtual Service ({SMS_SERVICES_CATALOG.length} Apps)
                          </label>
                          <select
                            value={smsGrantServiceId}
                            onChange={(e) => setSmsGrantServiceId(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 cursor-pointer"
                          >
                            {SMS_SERVICES_CATALOG.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onAdminGrantSmsNumber?.(
                            selectedSmsTargetUid,
                            smsGrantServiceId,
                            smsGrantCountryCode
                          );
                          showSmsFeedback("Complimentary virtual number delivered to user SMS Hub");
                        }}
                        className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Grant Free Virtual Number (Auto-OTP)</span>
                      </button>

                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <label className="text-[10px] font-bold text-slate-500 block">
                          Dedicated SIM Rental Package
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={smsGrantRentalPkgId}
                            onChange={(e) => setSmsGrantRentalPkgId(e.target.value)}
                            className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 cursor-pointer"
                          >
                            {SMS_RENTAL_PACKAGES.map((pkg) => (
                              <option key={pkg.id} value={pkg.id}>
                                {pkg.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              onAdminGrantSmsRental?.(
                                selectedSmsTargetUid,
                                smsGrantRentalPkgId,
                                smsGrantCountryCode
                              );
                              showSmsFeedback("Dedicated SIM rental activated for user");
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>Grant SIM</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4. User SMS Number Orders — Real-Time History & Buy Now Queue */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                          User Virtual Number Orders — Live History &amp; Queue ({pendingNumberOrders.length} Pending)
                        </h2>
                        <span className="text-[10.5px] font-semibold text-slate-500">
                          Real-Time Synced Orders: {smsNumberOrders.length}
                        </span>
                      </div>

                      {smsNumberOrders.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {smsNumberOrders.some((o) => o.status !== "pending") && (
                            <button
                              type="button"
                              onClick={() => {
                                onAdminClearNumberOrders?.("resolved");
                                setConfirmClearSmsOrders(false);
                                showSmsFeedback("Cleared completed & resolved virtual number orders");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Clear Completed</span>
                            </button>
                          )}

                          {confirmClearSmsOrders ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onAdminClearNumberOrders?.("all");
                                  setConfirmClearSmsOrders(false);
                                  showSmsFeedback("Cleared all SMS virtual number orders");
                                }}
                                className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-extrabold cursor-pointer"
                              >
                                Confirm Clear All
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmClearSmsOrders(false)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10.5px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmClearSmsOrders(true)}
                              className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Clear All</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {smsNumberOrders.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500 font-medium">
                        No virtual number orders recorded yet. Every instant or queued &quot;Buy Now&quot; order from SMS Pool appears here in real time.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                        {smsNumberOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm">{ord.countryFlag}</span>
                                  <span className="text-xs font-extrabold text-slate-900">
                                    {ord.serviceName}
                                  </span>
                                  <span className="text-xs font-black text-blue-600 tabular-nums">
                                    ${ord.price.toFixed(2)}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                                      ord.status === "approved"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : ord.status === "completed"
                                          ? "bg-blue-100 text-blue-700"
                                          : ord.status === "declined" || ord.status === "cancelled"
                                            ? "bg-red-100 text-red-700"
                                            : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {ord.status === "pending"
                                      ? "Processing"
                                      : ord.status === "declined"
                                        ? "Payment Failed"
                                        : ord.status}
                                  </span>
                                  {ord.hiddenByUser && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-bold uppercase">
                                      Deleted by User
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10.5px] text-slate-500 font-medium truncate">
                                  User: {ord.userName} ({ord.userEmail}) • {ord.countryName} • Pool: {ord.pool}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {(ord.status === "approved" || ord.status === "completed") && (
                                  <div className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                    {ord.phoneNumber || "Assigned"} • OTP: {ord.otpCode || "Listening"}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  title="Remove order record"
                                  onClick={() => {
                                    onAdminDeleteNumberOrder?.(ord.id);
                                    showSmsFeedback(`Removed ${ord.serviceName} order record`);
                                  }}
                                  className="p-1.5 rounded-lg bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-400 hover:text-red-600 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {ord.status === "pending" && (
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 border-t border-slate-200/70">
                                <input
                                  type="text"
                                  value={smsOrderPhones[ord.id] || ""}
                                  onChange={(e) =>
                                    setSmsOrderPhones((prev) => ({
                                      ...prev,
                                      [ord.id]: e.target.value
                                    }))
                                  }
                                  placeholder="Optional Phone # (auto if blank)"
                                  maxLength={40}
                                  className="flex-1 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                                />
                                <input
                                  type="text"
                                  value={smsOrderOtps[ord.id] || ""}
                                  onChange={(e) =>
                                    setSmsOrderOtps((prev) => ({
                                      ...prev,
                                      [ord.id]: e.target.value
                                    }))
                                  }
                                  placeholder="Optional OTP (auto if blank)"
                                  maxLength={40}
                                  className="w-full sm:w-44 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                                />
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminApproveNumberOrder?.(
                                        ord.id,
                                        smsOrderPhones[ord.id]?.trim() || undefined,
                                        smsOrderOtps[ord.id]?.trim() || undefined
                                      );
                                      setSmsOrderPhones((prev) => {
                                        const next = { ...prev };
                                        delete next[ord.id];
                                        return next;
                                      });
                                      setSmsOrderOtps((prev) => {
                                        const next = { ...prev };
                                        delete next[ord.id];
                                        return next;
                                      });
                                      showSmsFeedback(
                                        `Delivered ${ord.serviceName} number & OTP to ${ord.userName}`
                                      );
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Approve &amp; Deliver
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminDeclineNumberOrder?.(ord.id);
                                      showSmsFeedback(
                                        `Payment Failed — Rejected & refunded $${ord.price.toFixed(2)} to ${ord.userName}`
                                      );
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-[11px] font-bold cursor-pointer"
                                  >
                                    Reject &amp; Refund
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 5. User Recharge Requests Queue (Only Admin Can Approve) */}
                  {(() => {
                    const filteredRecharges = smsRechargeRequests.filter((r) =>
                      smsRechargeFilter === "all" ? true : r.status === smsRechargeFilter
                    );
                    const hasResolvedRecharges = smsRechargeRequests.some(
                      (r) => r.status !== "pending"
                    );

                    return (
                      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                              User SMS Recharge Requests ({pendingRecharges.length} Pending)
                            </h2>
                            <span className="text-[10.5px] font-semibold text-slate-500">
                              Total Requests: {smsRechargeRequests.length} • Approve credits wallet in real time
                            </span>
                          </div>

                          {smsRechargeRequests.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {hasResolvedRecharges && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onAdminClearRecharges?.("resolved");
                                    setConfirmClearSmsRecharges(false);
                                    showSmsFeedback("Cleared approved & declined deposit requests");
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold cursor-pointer"
                                >
                                  Clear Resolved
                                </button>
                              )}

                              {!confirmClearSmsRecharges ? (
                                <button
                                  type="button"
                                  onClick={() => setConfirmClearSmsRecharges(true)}
                                  className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10.5px] font-bold cursor-pointer"
                                >
                                  Clear All
                                </button>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminClearRecharges?.("all");
                                      setConfirmClearSmsRecharges(false);
                                      showSmsFeedback("All SMS deposit requests cleared");
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Confirm Clear
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmClearSmsRecharges(false)}
                                    className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Status Filter Pills */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: "all", label: `All (${smsRechargeRequests.length})` },
                              { id: "pending", label: `Processing (${pendingRecharges.length})` },
                              {
                                id: "approved",
                                label: `Approved (${smsRechargeRequests.filter((r) => r.status === "approved").length})`
                              },
                              {
                                id: "declined",
                                label: `Payment Failed (${smsRechargeRequests.filter((r) => r.status === "declined").length})`
                              }
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setSmsRechargeFilter(tab.id)}
                              className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                smsRechargeFilter === tab.id
                                  ? "bg-blue-600 text-white border-blue-600"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300"
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        {filteredRecharges.length === 0 ? (
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500 font-medium">
                            {smsRechargeRequests.length === 0
                              ? 'No SMS top-up requests submitted yet. Users submit requests from "+ Add funds" for Admin approval here.'
                              : `No ${smsRechargeFilter} SMS deposit requests right now.`}
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                            {filteredRecharges.map((req) => (
                              <div
                                key={req.id}
                                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {req.screenshotPreview && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewRechargeProofUrl(req.screenshotPreview!)}
                                      title="Click to inspect payment proof"
                                      className="relative group shrink-0 cursor-pointer"
                                    >
                                      <img
                                        src={req.screenshotPreview}
                                        alt="SMS payment proof"
                                        className="w-11 h-11 rounded-lg object-cover border border-slate-300 bg-white group-hover:opacity-90"
                                      />
                                      <span className="absolute inset-0 rounded-lg bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                        <Eye className="w-3.5 h-3.5" />
                                      </span>
                                    </button>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-extrabold text-slate-900">
                                        {req.userName}
                                      </span>
                                      <span className="text-xs font-black text-blue-600 tabular-nums">
                                        +${req.amountUsd.toFixed(2)}
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                                          req.status === "approved"
                                            ? "bg-emerald-100 text-emerald-700"
                                            : req.status === "declined"
                                              ? "bg-red-100 text-red-700"
                                              : "bg-amber-100 text-amber-800"
                                        }`}
                                        >
                                          {req.status === "pending"
                                            ? "Processing"
                                            : req.status === "declined"
                                              ? "Payment Failed"
                                              : "Approved"}
                                        </span>
                                      </div>
                                      <div className="text-[10.5px] text-slate-500 font-mono truncate">
                                        {req.method} • TXID: {req.txid}
                                        {req.deliveryContact ? ` • Contact: ${req.deliveryContact}` : ""}
                                      </div>
                                      {req.activationCode && (
                                        <div className="text-[10.5px] font-mono font-bold text-emerald-700 truncate mt-0.5">
                                          Activation Code: {req.activationCode}
                                        </div>
                                      )}
                                      <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                                        Submitted:{" "}
                                        {req.createdAt
                                          ? new Date(req.createdAt).toLocaleString()
                                          : "Just now"}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {req.status === "pending" && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onAdminApproveRecharge?.(req.id);
                                            showSmsFeedback(
                                              `Approved +$${req.amountUsd.toFixed(2)} & issued Activation Code for ${req.userName}`
                                            );
                                          }}
                                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                        >
                                          Approve &amp; Issue Code
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onAdminDeclineRecharge?.(req.id);
                                            showSmsFeedback(
                                              `Payment Failed sent to ${req.userName}`
                                            );
                                          }}
                                          className="px-2.5 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-[11px] font-bold cursor-pointer"
                                        >
                                          Reject
                                        </button>
                                      </>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminDeleteRecharge?.(req.id);
                                      showSmsFeedback(`Removed deposit request from ${req.userName}`);
                                    }}
                                    title="Delete request"
                                    aria-label="Delete deposit request"
                                    className="w-7 h-7 rounded-lg bg-slate-200/80 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* 6. Registered SMS Page Users & Active 3h Session */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                          SMS Page Registered Users &amp; Active Session ({registeredSmsAccounts.length})
                        </h2>
                        <p className="text-[10.5px] text-slate-500">
                          Accounts signed up on the SMS Page login screen and current 3-hour active browser session
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={refreshModuleDirectories}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {activeSmsModuleSession && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="font-bold text-emerald-900">
                          Active SMS Session: {activeSmsModuleSession.name} ({activeSmsModuleSession.contact}) · Method: {activeSmsModuleSession.method.toUpperCase()}
                        </div>
                        <div className="font-mono text-[10.5px] text-emerald-700 tabular-nums">
                          Auto-logout: {new Date(activeSmsModuleSession.expiresAt).toLocaleTimeString()}
                        </div>
                      </div>
                    )}

                    {registeredSmsAccounts.length === 0 ? (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500">
                        No SMS Page accounts signed up on this browser yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                        {registeredSmsAccounts.map((acc) => (
                          <div
                            key={acc.email}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {acc.name}
                              </div>
                              <div className="text-[10.5px] font-mono text-slate-500 truncate">
                                {acc.email}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB 3D: GMAIL TRADE WORLD STOREFRONT CONTROL */}
            {activeTab === "gmail" && (() => {
              const gtwTodayKey = new Date().toISOString().slice(0, 10);
              const gtwTodayTraffic = gtwState.dailyTraffic[gtwTodayKey] || {
                visitors: [],
                pageViews: 0
              };
              const pendingOrders = gtwState.orders.filter(
                (o) => o.status === "Pending Verification"
              );
              const pendingPasses = gtwState.subscriptions.filter(
                (s) => s.status === "Pending Verification"
              );
              const filteredGtwOrders = gtwState.orders.filter((ord) => {
                if (gtwOrderFilter === "pending") return ord.status === "Pending Verification";
                if (gtwOrderFilter === "delivered") return ord.status === "Delivered";
                if (gtwOrderFilter === "declined") return ord.status === "Declined";
                return true;
              });
              const resolvedGtwOrdersCount = gtwState.orders.filter(
                (o) => o.status === "Delivered" || o.status === "Declined"
              ).length;

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h1 className="text-[18px] font-extrabold text-slate-900 flex items-center gap-2">
                        <Mail className="w-5 h-5 text-rose-600" />
                        <span>Global Gmail Admin Panel</span>
                      </h1>
                      <p className="text-xs text-slate-500 font-medium">
                        Manage Global Gmail orders, crypto TXID approvals, credential delivery, unlimited passes, pricing/stock, storefront banners, and registered users inside the main admin panel.
                      </p>
                    </div>
                    {gtwFeedback && (
                      <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{gtwFeedback}</span>
                      </div>
                    )}
                  </div>

                  {/* Store Metrics Strip */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs">
                      <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                        Visitors Today
                      </div>
                      <div className="text-xl font-black text-sky-700 tabular-nums mt-1">
                        {gtwTodayTraffic.visitors.length}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {gtwTodayTraffic.pageViews} page views
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs">
                      <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                        Pending Orders
                      </div>
                      <div className="text-xl font-black text-amber-600 tabular-nums mt-1">
                        {pendingOrders.length + pendingPasses.length}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {pendingOrders.length} bulk • {pendingPasses.length} passes
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs">
                      <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                        Accounts Sold
                      </div>
                      <div className="text-xl font-black text-emerald-700 tabular-nums mt-1">
                        {gtwState.metrics.accountsSold.toLocaleString("en-US")}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        {gtwState.metrics.activeBuyers.toLocaleString("en-US")} active buyers
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs">
                      <div className="text-[10.5px] font-bold text-slate-500 uppercase">
                        Payouts &amp; Tickets
                      </div>
                      <div className="text-xl font-black text-slate-900 tabular-nums mt-1">
                        {gtwState.sellSubmissions.length} / {gtwState.tickets.length}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Seller batches / Tickets
                      </div>
                    </div>
                  </div>

                  {/* 1. Gmail Account Orders Approval Queue */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Global Gmail Orders &amp; Credential Delivery ({pendingOrders.length} Pending)
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                          {[
                            { id: "all" as const, label: `All (${gtwState.orders.length})` },
                            { id: "pending" as const, label: `Processing (${pendingOrders.length})` },
                            {
                              id: "delivered" as const,
                              label: `Delivered (${gtwState.orders.filter((o) => o.status === "Delivered").length})`
                            },
                            {
                              id: "declined" as const,
                              label: `Failed (${gtwState.orders.filter((o) => o.status === "Declined").length})`
                            }
                          ].map((fTab) => (
                            <button
                              key={fTab.id}
                              type="button"
                              onClick={() => setGtwOrderFilter(fTab.id)}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                                gtwOrderFilter === fTab.id
                                  ? "bg-white text-slate-900 shadow-2xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              {fTab.label}
                            </button>
                          ))}
                        </div>
                        {resolvedGtwOrdersCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onAdminUpdateGtwState?.((prev) => ({
                                ...prev,
                                orders: prev.orders.filter(
                                  (o) => o.status === "Pending Verification"
                                )
                              }));
                              showGtwFeedback("Cleared resolved Global Gmail orders");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 text-[10px] font-bold cursor-pointer"
                          >
                            Clear Resolved
                          </button>
                        )}
                      </div>
                    </div>

                    {filteredGtwOrders.length === 0 ? (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500 font-medium">
                        No Global Gmail orders match the current filter. Orders awaiting TXID verification appear here.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                        {filteredGtwOrders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-extrabold text-slate-900">
                                    {ord.id} • {ord.qty}x {ord.title}
                                  </span>
                                  <span className="text-xs font-black text-blue-600 tabular-nums">
                                    ${Number(ord.total).toFixed(2)}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[9.5px] font-extrabold uppercase ${
                                      ord.status === "Delivered"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : ord.status === "Declined"
                                          ? "bg-red-100 text-red-700"
                                          : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    {ord.status === "Pending Verification"
                                      ? "Processing"
                                      : ord.status === "Declined"
                                        ? "Payment Failed"
                                        : "Approved & Delivered"}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-slate-500 font-mono truncate">
                                  Buyer: {ord.buyer} • {ord.method} • TXID: {ord.txHash}
                                </div>
                                {ord.activationCode && (
                                  <div className="text-[10.5px] font-mono font-bold text-emerald-700 truncate">
                                    Activation Code: {ord.activationCode}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onAdminUpdateGtwState?.((prev) => ({
                                    ...prev,
                                    orders: prev.orders.filter((row) => row.id !== ord.id)
                                  }));
                                  showGtwFeedback(`Removed order ${ord.id}`);
                                }}
                                title="Delete order"
                                aria-label="Delete Global Gmail order"
                                className="w-7 h-7 rounded-lg bg-slate-200/80 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {ord.status === "Pending Verification" && (
                              <div className="space-y-2 pt-2 border-t border-slate-200/70">
                                <textarea
                                  rows={2}
                                  value={gtwOrderCreds[ord.id] || ""}
                                  onChange={(e) =>
                                    setGtwOrderCreds((prev) => ({
                                      ...prev,
                                      [ord.id]: e.target.value
                                    }))
                                  }
                                  placeholder="Optional delivered Gmail accounts (one per line: email | password | recovery). Auto-generates verified batch if left blank."
                                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminApproveGtwOrder?.(
                                        ord.id,
                                        gtwOrderCreds[ord.id]?.trim() || undefined
                                      );
                                      setGtwOrderCreds((prev) => {
                                        const next = { ...prev };
                                        delete next[ord.id];
                                        return next;
                                      });
                                      showGtwFeedback(
                                        `Approved ${ord.id} (${ord.qty}x Gmail) & issued Activation Code`
                                      );
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Approve &amp; Issue Activation Code
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminDeclineGtwOrder?.(ord.id);
                                      showGtwFeedback(`Payment Failed sent for order ${ord.id}`);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-[11px] font-bold cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 2. Unlimited Pass Subscriptions Queue + Package Pricing */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Unlimited Passes Queue ({pendingPasses.length} Processing)
                      </h2>
                      {gtwState.subscriptions.length === 0 ? (
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500 font-medium">
                          No unlimited pass requests yet.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                          {gtwState.subscriptions.map((sub) => (
                            <div
                              key={sub.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-900">
                                  {sub.packageName} (${sub.pricePaid})
                                </div>
                                <div className="text-[10.5px] font-mono text-slate-500 truncate">
                                  {sub.buyer} • TXID: {sub.txHash}
                                </div>
                                {sub.activationCode && (
                                  <div className="text-[10.5px] font-mono font-bold text-emerald-700 truncate">
                                    Activation Code: {sub.activationCode}
                                  </div>
                                )}
                              </div>
                              {sub.status === "Pending Verification" ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminApproveGtwSubscription?.(sub.id);
                                      showGtwFeedback(
                                        `Activated ${sub.packageName} & issued Activation Code`
                                      );
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Approve &amp; Issue Code
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAdminDeclineGtwSubscription?.(sub.id);
                                      showGtwFeedback(`Payment Failed sent for ${sub.id}`);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-[10.5px] font-bold cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                                    sub.status === "Active"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-red-100 text-red-700"
                                  }`}
                                >
                                  {sub.status === "Declined" ? "Payment Failed" : sub.status}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Unlimited Pass Pricing &amp; Visibility
                      </h2>
                      <div className="space-y-2">
                        {gtwState.packages.map((pkg) => {
                          const draftPrice = gtwPkgPrices[pkg.id] ?? String(pkg.price);
                          return (
                            <div
                              key={pkg.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-900 truncate">
                                  {pkg.name}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {pkg.durationLabel} • {pkg.active ? "Visible" : "Hidden"}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <input
                                  type="number"
                                  min={1}
                                  value={draftPrice}
                                  onChange={(e) =>
                                    setGtwPkgPrices((prev) => ({ ...prev, [pkg.id]: e.target.value }))
                                  }
                                  className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-900 tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const num = Number(draftPrice);
                                    if (!Number.isFinite(num) || num <= 0) return;
                                    onAdminUpdateGtwState?.((prev) => ({
                                      ...prev,
                                      packages: prev.packages.map((p) =>
                                        p.id === pkg.id ? { ...p, price: num } : p
                                      )
                                    }));
                                    showGtwFeedback(`Updated ${pkg.durationLabel} pass to $${num}`);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[10.5px] font-bold cursor-pointer"
                                >
                                  Save $
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onAdminUpdateGtwState?.((prev) => ({
                                      ...prev,
                                      packages: prev.packages.map((p) =>
                                        p.id === pkg.id ? { ...p, active: !p.active } : p
                                      )
                                    }));
                                    showGtwFeedback(
                                      `${pkg.name} ${pkg.active ? "hidden" : "enabled"}`
                                    );
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                    pkg.active
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-slate-200 text-slate-600"
                                  }`}
                                >
                                  {pkg.active ? "ON" : "OFF"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 3. Inventory Stock & Unit Price Manager */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                      Gmail Catalog Stock &amp; Per-Account Pricing ({gtwState.listings.length} Listings)
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
                      {gtwState.listings.map((item) => {
                        const stockDraft = gtwListingStocks[item.id] ?? String(item.stock);
                        const priceDraft = gtwListingPrices[item.id] ?? String(item.pricePerAccount);
                        return (
                          <div
                            key={item.id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {item.title}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {item.countryName} • {item.accountType}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                min={0}
                                value={stockDraft}
                                onChange={(e) =>
                                  setGtwListingStocks((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value
                                  }))
                                }
                                title="Stock"
                                className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-900 tabular-nums"
                              />
                              <input
                                type="number"
                                min={4.55}
                                step="0.05"
                                value={priceDraft}
                                onChange={(e) =>
                                  setGtwListingPrices((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value
                                  }))
                                }
                                title="USD per account"
                                className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-900 tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextStock = Math.max(0, Math.round(Number(stockDraft) || 0));
                                  const nextRate = Math.max(4.55, Number(priceDraft) || 4.55);
                                  onAdminUpdateGtwState?.((prev) => ({
                                    ...prev,
                                    listings: prev.listings.map((l) =>
                                      l.id === item.id
                                        ? { ...l, stock: nextStock, pricePerAccount: nextRate }
                                        : l
                                    )
                                  }));
                                  showGtwFeedback(`Updated ${item.title}`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Seller Batches, Support Tickets & Storefront Copy */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Seller Payout Batches &amp; Support Tickets
                      </h2>
                      <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                        {gtwState.sellSubmissions.map((s) => (
                          <div
                            key={s.id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                SELL {s.qty}x {s.country} ({s.method})
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">
                                {s.seller} • {s.address}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAdminUpdateGtwState?.((prev) => ({
                                  ...prev,
                                  sellSubmissions: prev.sellSubmissions.map((row) =>
                                    row.id === s.id ? { ...row, status: "Paid" } : row
                                  )
                                }));
                                showGtwFeedback(`Marked ${s.id} Paid`);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                                s.status === "Paid"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                              }`}
                            >
                              {s.status === "Paid" ? "Paid" : "Mark Paid"}
                            </button>
                          </div>
                        ))}
                        {gtwState.tickets.map((t) => (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {t.id}: {t.subject}
                              </div>
                              <div className="text-[10.5px] text-slate-500 truncate">
                                {t.user} — {t.msg}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAdminUpdateGtwState?.((prev) => ({
                                  ...prev,
                                  tickets: prev.tickets.map((row) =>
                                    row.id === t.id ? { ...row, status: "Resolved" } : row
                                  )
                                }));
                                showGtwFeedback(`Ticket ${t.id} resolved`);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                                t.status === "Resolved"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                              }`}
                            >
                              {t.status === "Resolved" ? "Resolved" : "Resolve"}
                            </button>
                          </div>
                        ))}
                        {gtwState.sellSubmissions.length === 0 && gtwState.tickets.length === 0 && (
                          <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-500">
                            No seller batches or Gmail support tickets yet.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2.5">
                      <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Storefront Branding &amp; Marketing Settings
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                            Brand Title
                          </label>
                          <input
                            type="text"
                            value={gtwBrandTitleDraft}
                            onChange={(e) => setGtwBrandTitleDraft(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                            Plans Section Title
                          </label>
                          <input
                            type="text"
                            value={gtwPackagesTitleDraft}
                            onChange={(e) => setGtwPackagesTitleDraft(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                          Hero Headline
                        </label>
                        <input
                          type="text"
                          value={gtwHeroTitleDraft}
                          onChange={(e) => setGtwHeroTitleDraft(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                          Hero Marketing Subtitle
                        </label>
                        <input
                          type="text"
                          value={gtwHeroSubtitleDraft}
                          onChange={(e) => setGtwHeroSubtitleDraft(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                            Telegram Support URL
                          </label>
                          <input
                            type="text"
                            value={gtwTelegramDraft}
                            onChange={(e) => setGtwTelegramDraft(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10.5px] font-bold text-slate-600 block mb-1">
                            Support Email
                          </label>
                          <input
                            type="email"
                            value={gtwSupportEmailDraft}
                            onChange={(e) => setGtwSupportEmailDraft(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAdminUpdateGtwState?.((prev) => ({
                            ...prev,
                            siteSettings: {
                              ...prev.siteSettings,
                              brandTitle: gtwBrandTitleDraft.trim() || prev.siteSettings.brandTitle,
                              heroTitle: gtwHeroTitleDraft.trim() || prev.siteSettings.heroTitle,
                              heroSubtitle:
                                gtwHeroSubtitleDraft.trim() || prev.siteSettings.heroSubtitle,
                              packagesSectionTitle:
                                gtwPackagesTitleDraft.trim() ||
                                prev.siteSettings.packagesSectionTitle,
                              telegramHandle:
                                gtwTelegramDraft.trim() || prev.siteSettings.telegramHandle,
                              supportEmail:
                                gtwSupportEmailDraft.trim() || prev.siteSettings.supportEmail
                            }
                          }));
                          showGtwFeedback("Storefront settings saved");
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Storefront Settings</span>
                      </button>
                    </div>
                  </div>

                  {/* 5. Registered Global Gmail Traders & Active 3h Session */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                          Global Gmail Registered Accounts &amp; Active Session ({registeredGtwAccounts.length})
                        </h2>
                        <p className="text-[10.5px] text-slate-500">
                          Accounts registered on the Global Gmail sign-in screen and current 3-hour active session
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={refreshModuleDirectories}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {activeGtwModuleSession && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="font-bold text-emerald-900">
                          Active Gmail Session: {activeGtwModuleSession.name} ({activeGtwModuleSession.contact}) · Method: {activeGtwModuleSession.method.toUpperCase()}
                        </div>
                        <div className="font-mono text-[10.5px] text-emerald-700 tabular-nums">
                          Auto-logout: {new Date(activeGtwModuleSession.expiresAt).toLocaleTimeString()}
                        </div>
                      </div>
                    )}

                    {registeredGtwAccounts.length === 0 ? (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center text-xs text-slate-500">
                        No Global Gmail accounts signed up on this browser yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                        {registeredGtwAccounts.map((acc) => (
                          <div
                            key={acc.email}
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {acc.name}
                              </div>
                              <div className="text-[10.5px] font-mono text-slate-500 truncate">
                                {acc.email}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB 4: USER MANAGEMENT */}
            {activeTab === "users" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="text-[18px] font-extrabold text-slate-900">User Management</h1>
                    <p className="text-xs text-slate-500 font-medium">
                      Manage registered operator accounts and access states
                    </p>
                  </div>
                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search users..."
                      className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
                  <div className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <div key={u.id} className="p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{u.name}</span>
                            {u.online && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[9.5px] font-bold text-emerald-700">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Online
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {u.email} • {u.region}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={u.role}
                            aria-label={`Role for ${u.name}`}
                            onChange={(e) => onChangeUserRole?.(u.id, e.target.value)}
                            className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-bold focus:outline-none cursor-pointer"
                          >
                            <option value="Pro Plan">Pro Plan</option>
                            <option value="Enterprise">Enterprise</option>
                            <option value="Administrator">Administrator</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => onToggleUserActive?.(u.id, !u.active)}
                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border transition-colors ${
                              u.active
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                            }`}
                          >
                            {u.active ? "Active" : "Suspended"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SYSTEM CONTROL */}
            {activeTab === "system" && (
              <div className="max-w-[520px] space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">System Control</h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Toggle core platform services and save configuration
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
                  {[
                    { key: "liveCapture" as const, label: "Live Capture" },
                    { key: "cpuMonitoring" as const, label: "CPU Monitoring" },
                    { key: "autoBackup" as const, label: "Auto Backup" },
                    { key: "userRegistration" as const, label: "User Registration" }
                  ].map((item) => {
                    const enabled = localControls[item.key];
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0"
                      >
                        <span className="text-xs font-bold text-slate-800">{item.label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() =>
                            setLocalControls((prev) => ({
                              ...prev,
                              [item.key]: !prev[item.key]
                            }))
                          }
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                            enabled ? "bg-emerald-500 justify-end" : "bg-slate-300 justify-start"
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                        </button>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleSaveControls}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all mt-2"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Settings</span>
                  </button>

                  {controlsSavedToast && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>System control settings saved!</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: ANALYTICS */}
            {activeTab === "analytics" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">Platform Analytics</h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Real-time daily visitor traffic, verification throughput, and pipeline stability
                  </p>
                </div>

                {/* Daily Visitors Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-extrabold text-slate-900">
                        Daily Website Visitors &amp; Live Browsing (Real-Time)
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-extrabold text-emerald-700 tabular-nums">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>{liveMetrics.liveBrowsingNow.toLocaleString()} Live Now</span>
                      </span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">
                        {liveMetrics.dailyVisitors.toLocaleString()} Today
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {dailyVisitorStats.map((day) => (
                      <div
                        key={day.dateKey}
                        className={`p-2 rounded-xl border text-center ${
                          day.isToday
                            ? "bg-emerald-50 border-emerald-200"
                            : "bg-slate-50 border-slate-200/70"
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-500">{day.label}</div>
                        <div
                          className={`text-sm font-black tabular-nums mt-0.5 ${
                            day.isToday ? "text-emerald-700" : "text-slate-900"
                          }`}
                        >
                          {day.count}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                    <div className="text-[10.5px] font-bold text-slate-500">Approved Orders</div>
                    <div className="text-[20px] font-black text-emerald-600 tabular-nums mt-0.5">
                      {cryptoOrders.filter((o) => o.status === "completed" || o.status === "approved").length}
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      {cryptoOrders.filter((o) => o.status === "verifying" || o.status === "submitted").length} pending •{" "}
                      {cryptoOrders.filter((o) => o.status === "approved").length} waiting key
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                    <div className="text-[10.5px] font-bold text-slate-500">Live Revenue</div>
                    <div className="text-[20px] font-black text-slate-900 tabular-nums mt-0.5">
                      {liveMetrics.totalRevenue}
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      Verified crypto sales
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                    <div className="text-[10.5px] font-bold text-slate-500">Active Licenses</div>
                    <div className="text-[20px] font-black text-blue-600 tabular-nums mt-0.5">
                      {
                        licenseKeys.filter(
                          (k) =>
                            k.status === "active" &&
                            (!k.expiresAt || Date.parse(k.expiresAt) > licenseNowMs)
                        ).length
                      }
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      {licenseKeys.length} total keys
                    </div>
                  </div>
                  <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                    <div className="text-[10.5px] font-bold text-slate-500">Enrolled Face IDs</div>
                    <div className="text-[20px] font-black text-indigo-600 tabular-nums mt-0.5">
                      {faceProfiles.filter((f) => f.status === "active").length}
                    </div>
                    <div className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      {announcements.length} active notices
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { label: "Identity Hub Verification Rate", val: "98.4%", pct: 98, col: "bg-emerald-500" },
                    { label: "Live Cam Stream Stability", val: "99.1%", pct: 99, col: "bg-blue-600" },
                    { label: "3D Mesh Render Efficiency", val: "94.7%", pct: 95, col: "bg-indigo-600" },
                    { label: "Proxy Gateway Uptime", val: "99.9%", pct: 100, col: "bg-sky-500" }
                  ].map((m, idx) => (
                    <div key={idx} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>{m.label}</span>
                        <span className="font-mono text-slate-900">{m.val}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full ${m.col} rounded-full`} style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 7: SETTINGS */}
            {activeTab === "settings" && (
              <div className="max-w-[480px] space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">Admin Settings</h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Configure session limits and platform parameters in real time
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Session Timeout (Minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={sessionTimeoutMins}
                      onChange={(e) => setSessionTimeoutMins(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      Max Concurrent Devices
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={maxConcurrentStreams}
                      onChange={(e) => setMaxConcurrentStreams(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextTimeout = Math.min(1440, Math.max(1, Number(sessionTimeoutMins) || 30));
                      const nextMaxDevices = Math.min(100, Math.max(1, Number(maxConcurrentStreams) || 8));
                      setSessionTimeoutMins(String(nextTimeout));
                      setMaxConcurrentStreams(String(nextMaxDevices));
                      onSaveSystemSettings({
                        ...localControls,
                        sessionTimeoutMins: nextTimeout,
                        maxConcurrentStreams: nextMaxDevices
                      });
                      setPlatformSavedToast(true);
                      setTimeout(() => setPlatformSavedToast(false), 3000);
                    }}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Save Platform Settings
                  </button>
                  {platformSavedToast && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Platform settings updated &amp; synced live!</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 8: LOGS */}
            {activeTab === "logs" && (
              <div className="space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">Admin Activity Logs</h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Recent administrative events and published announcements
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-3 space-y-2 shadow-2xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">Admin Panel session unlocked</span>
                    <span className="text-[10px] font-bold text-emerald-600 uppercase">VERIFIED</span>
                  </div>
                  {recentLogItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-700 truncate">{item.title}</span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {item.tag} • {item.timeLabel}
                      </span>
                    </div>
                  ))}
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-slate-700 truncate">
                        Announcement sent: {a.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {a.timeLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 9: SECURITY */}
            {activeTab === "security" && (
              <div className="max-w-[760px] space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">Admin Security &amp; Face ID Vault</h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Access protection, 4-step liveness Face ID profiles, and administrative lock controls
                  </p>
                </div>

                {/* Face ID Biometric Security Registry */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                        <ScanFace className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-xs font-extrabold text-slate-900">
                          Enrolled Face ID Security Profiles ({faceProfiles.length})
                        </h2>
                        <p className="text-[10.5px] text-slate-500">
                          Verified via 4-Step Liveness (Right → Left → Front → Blink) for auto-unlock
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                      {faceProfiles.filter((f) => f.status === "active").length} Active
                    </span>
                  </div>

                  {faceProfiles.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-center text-xs text-slate-500">
                      No Face ID biometric profiles enrolled yet. Users who verify via Face ID on the login screen are securely saved here.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {faceProfiles.map((fp) => (
                        <div
                          key={fp.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {fp.thumbnailDataUrl ? (
                              <img
                                src={fp.thumbnailDataUrl}
                                alt={fp.displayName}
                                className="w-11 h-11 rounded-full object-cover border-2 border-sky-400/70 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-sky-100 border border-sky-300 flex items-center justify-center text-sky-600 shrink-0">
                                <ScanFace className="w-5 h-5" />
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-extrabold text-slate-900 truncate">
                                  {fp.displayName}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold uppercase ${
                                    fp.status === "active"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-red-100 text-red-700"
                                  }`}
                                >
                                  {fp.status}
                                </span>
                                {fp.livenessVerified && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[9.5px] font-bold">
                                    4-Step Liveness Verified
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 truncate">{fp.email}</p>
                              <p className="text-[10px] text-slate-400 font-mono">
                                Enrolled: {new Date(fp.enrolledAt).toLocaleString()}
                                {fp.lastUnlockedAt
                                  ? ` • Last Unlock: ${new Date(fp.lastUnlockedAt).toLocaleTimeString()}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {onToggleFaceProfileStatus && (
                              <button
                                type="button"
                                onClick={() => onToggleFaceProfileStatus(fp.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                                  fp.status === "active"
                                    ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                                    : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {fp.status === "active" ? "Revoke" : "Restore"}
                              </button>
                            )}
                            {onDeleteFaceProfile && (
                              <button
                                type="button"
                                onClick={() => onDeleteFaceProfile(fp.id)}
                                className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                                title="Delete Face ID profile"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Admin Panel Lock Control */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3 max-w-[480px]">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Protected Admin Access gate and encrypted session active.</span>
                  </div>
                  <button
                    type="button"
                    onClick={onLockAdmin}
                    className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Lock &amp; Exit Admin Panel</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 10: GOOGLE DRIVE CLOUD BACKUP & MEDIA */}
            {activeTab === "drive" && (
              <div className="max-w-[760px] space-y-4">
                <div>
                  <h1 className="text-[18px] font-extrabold text-slate-900">
                    Google Drive Cloud Backup &amp; Storage
                  </h1>
                  <p className="text-xs text-slate-500 font-medium">
                    Save and restore full app/APK backups, audio files, media assets, wallets, and license records in Google Drive
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
                  {onConnectDrive && onDriveTokenExpired && onBuildDriveBackupPayload && onRestoreDriveBackupPayload && (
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
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Proof Lightbox Modal */}
      {previewRechargeProofUrl && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewRechargeProofUrl(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900">
                Payment Screenshot Verification
              </span>
              <button
                type="button"
                onClick={() => setPreviewRechargeProofUrl(null)}
                aria-label="Close preview"
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewRechargeProofUrl}
                alt="Expanded SMS payment proof"
                className="max-w-full max-h-[68vh] rounded-xl object-contain border border-slate-300 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
