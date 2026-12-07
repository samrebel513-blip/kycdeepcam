import React, { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Plus,
  History,
  Headphones,
  Home,
  Inbox,
  CircleUserRound,
  ChevronRight,
  Copy,
  Check,
  X,
  RefreshCw,
  ShieldCheck,
  Clock,
  Sparkles,
  CheckCircle2,
  Trash2,
  RotateCcw,
  MessageSquareText,
  Send,
  Search,
  ChevronLeft,
  Lock,
  ArrowLeft,
  ArrowRight,
  Upload,
  Package,
  Info,
  HelpCircle,
  FileText,
  ChevronDown,
  Loader2,
  XCircle,
  Crown,
  Bell,
  KeyRound,
  Wallet,
  Mail,
  Phone,
  ScanFace,
  Eye,
  EyeOff,
  UserCheck,
  LogOut,
  AlertCircle,
  Globe,
  Heart,
  Landmark
} from "lucide-react";
import {
  CRYPTO_WALLETS,
  CryptoWalletOption,
  SUBSCRIPTION_PLANS,
  copyTextSafely
} from "../data/cryptoWallets";
import CryptoCoinBadge from "./CryptoCoinBadge";
import { sha256Hex } from "./AdminAccessModal";
import {
  ActiveSmsOrder,
  ActiveRental,
  DEFAULT_SMS_ADMIN_CONFIG,
  PersistedSmsState,
  PoolQuality,
  RentalPackage,
  RentalSmsItem,
  SMS_COUNTRIES_CATALOG,
  SMS_MAX_RECHARGE_USD,
  SMS_MIN_RECHARGE_USD,
  SMS_NEWS_ARTICLES,
  SMS_RENTAL_PACKAGES,
  SMS_SERVICES_CATALOG,
  SMS_TOPUP_PLANS,
  SmsAdminConfig,
  SmsNumberOrder,
  SmsRechargeRequest,
  SmsServiceOption,
  SupportTicketRecord,
  formatServiceSmsText,
  generateSmsOtpCode,
  generateSmsVirtualNumber
} from "../data/smsAdminTypes";

const SMS_AUTH_SESSION_KEY = "sms_hub_auth_session_v1";
const SMS_LAST_AUTH_HINT_KEY = "sms_hub_last_auth_hint_v1";
const SMS_ACCOUNTS_KEY = "sms_hub_accounts_v1";
const SMS_THREE_HOURS_MS = 3 * 60 * 60 * 1000;

type SmsAuthTab = "phone" | "gmail" | "biometric";

interface SmsUserSession {
  name: string;
  contact: string;
  method: SmsAuthTab;
}

interface SmsStoredSession extends SmsUserSession {
  loggedInAt: number;
  expiresAt: number;
}

interface SmsLastHint {
  contact: string;
  method: SmsAuthTab;
  expiredReason?: boolean;
}

interface SmsRegisteredAccount {
  email: string;
  name: string;
  passwordDigest: string;
}

function readSmsLastHint(): SmsLastHint | null {
  try {
    const raw = localStorage.getItem(SMS_LAST_AUTH_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.contact === "string" && typeof parsed.method === "string") {
      return parsed as SmsLastHint;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeSmsLastHint(hint: SmsLastHint | null): void {
  try {
    if (!hint) {
      localStorage.removeItem(SMS_LAST_AUTH_HINT_KEY);
    } else {
      localStorage.setItem(SMS_LAST_AUTH_HINT_KEY, JSON.stringify(hint));
    }
  } catch {
    // ignore storage errors
  }
}

function readActiveSmsSession(): { session: SmsStoredSession | null; justExpired: boolean } {
  try {
    const raw = localStorage.getItem(SMS_AUTH_SESSION_KEY);
    if (!raw) return { session: null, justExpired: false };
    const parsed = JSON.parse(raw) as Partial<SmsStoredSession>;
    if (!parsed || typeof parsed.contact !== "string" || typeof parsed.expiresAt !== "number") {
      localStorage.removeItem(SMS_AUTH_SESSION_KEY);
      return { session: null, justExpired: false };
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(SMS_AUTH_SESSION_KEY);
      writeSmsLastHint({
        contact: parsed.contact,
        method: (parsed.method as SmsAuthTab) || "gmail",
        expiredReason: true
      });
      return { session: null, justExpired: true };
    }
    return {
      session: {
        name: parsed.name || parsed.contact.split("@")[0] || "Operator",
        contact: parsed.contact,
        method: (parsed.method as SmsAuthTab) || "gmail",
        loggedInAt: typeof parsed.loggedInAt === "number" ? parsed.loggedInAt : Date.now(),
        expiresAt: parsed.expiresAt
      },
      justExpired: false
    };
  } catch {
    return { session: null, justExpired: false };
  }
}

function readSmsAccounts(): SmsRegisteredAccount[] {
  try {
    const raw = localStorage.getItem(SMS_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSmsAccounts(accounts: SmsRegisteredAccount[]): void {
  try {
    localStorage.setItem(SMS_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors
  }
}

export interface SmsHubViewProps {
  isMobileMode?: boolean;
  displayName?: string;
  operatorEmail?: string;
  cryptoWallets?: CryptoWalletOption[];
  isSoftwareUnlocked?: boolean;
  onRequirePremiumLock?: () => void;
  onOpenSupport?: () => void;
  onOpenPlans?: () => void;
  smsState: PersistedSmsState;
  onUpdateSmsState: (updater: (prev: PersistedSmsState) => PersistedSmsState) => void;
  smsAdminConfig?: SmsAdminConfig;
  rechargeRequests?: SmsRechargeRequest[];
  onSubmitRechargeRequest?: (
    amountUsd: number,
    method: string,
    txid: string,
    deliveryContact?: string,
    screenshotPreview?: string
  ) => void;
  numberOrders?: SmsNumberOrder[];
  onSubmitNumberOrder?: (payload: {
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
  }) => void;
  onSyncNumberOrderUpdate?: (
    orderId: string,
    patch: { status?: "completed" | "cancelled"; otpCode?: string; smsBody?: string }
  ) => void;
  onUserDeleteNumberOrder?: (orderId: string) => void;
  onUserClearNumberHistory?: () => void;
  onSubmitSupportToAdmin?: (topic: string, message: string) => void;
}

type SmsTab = "home" | "buy" | "orders" | "rentals" | "account";
type OrdersFilter = "all" | "active" | "completed" | "cancelled" | "deposits";

/* Custom crisp icons matching screenshot aesthetics */
function BuyBubblePlusIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9A2.5 2.5 0 0 1 17.5 17H9l-4.2 3.4A.5.5 0 0 1 4 20V5.5Z" />
      <path d="M12 7v6" />
      <path d="M9 10h6" />
    </svg>
  );
}

function SimCardIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3h7.5L19 7.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <rect x="8.5" y="10.5" width="7" height="6.5" rx="1" />
      <path d="M10.8 10.5v6.5M13.2 10.5v6.5M8.5 13.75h7" />
    </svg>
  );
}

function MessageCheckIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v13l4-3.5h5" />
      <path d="m14.5 17 2.2 2.2 4.3-4.7" />
    </svg>
  );
}

function BuyCartPlusIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="17" cy="20" r="1.4" />
      <path d="M2.5 3.5h2.7l2.1 10.4a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1l1.2-5.5H6.3" />
      <path d="M13 5.5v4M11 7.5h4" />
    </svg>
  );
}

export default function SmsHubView({
  isMobileMode = false,
  displayName,
  operatorEmail,
  cryptoWallets = [],
  isSoftwareUnlocked = true,
  onRequirePremiumLock,
  onOpenSupport,
  onOpenPlans,
  smsState: state,
  onUpdateSmsState: setState,
  smsAdminConfig = DEFAULT_SMS_ADMIN_CONFIG,
  rechargeRequests = [],
  onSubmitRechargeRequest,
  numberOrders = [],
  onSubmitNumberOrder,
  onSyncNumberOrderUpdate,
  onUserDeleteNumberOrder,
  onUserClearNumberHistory,
  onSubmitSupportToAdmin
}: SmsHubViewProps) {
  const normalizedDisplay = useMemo(() => {
    const clean = (displayName || "").trim();
    if (!clean || clean === "System Operator") return "Operator";
    return clean;
  }, [displayName]);

  const initialSmsSessionCheck = useMemo(() => readActiveSmsSession(), []);
  const initialSmsLastHint = useMemo(() => readSmsLastHint(), []);

  const [smsCurrentUser, setSmsCurrentUser] = useState<SmsUserSession | null>(() =>
    initialSmsSessionCheck.session
      ? {
          name: initialSmsSessionCheck.session.name,
          contact: initialSmsSessionCheck.session.contact,
          method: initialSmsSessionCheck.session.method
        }
      : null
  );

  // SMS Hub Login Form states (mirroring Global Gmail login flow)
  const [smsAuthTab, setSmsAuthTab] = useState<SmsAuthTab>(
    () => initialSmsLastHint?.method || "gmail"
  );
  const [smsGmailSubMode, setSmsGmailSubMode] = useState<"signin" | "signup">("signin");
  const [smsGName, setSmsGName] = useState("");
  const [smsGEmail, setSmsGEmail] = useState(() =>
    initialSmsLastHint?.method === "gmail" ? initialSmsLastHint.contact : ""
  );
  const [smsGPass, setSmsGPass] = useState("");
  const [showSmsGPass, setShowSmsGPass] = useState(false);

  const [smsPName, setSmsPName] = useState("");
  const [smsPCode, setSmsPCode] = useState("+1");
  const [smsPNum, setSmsPNum] = useState(() => {
    if (initialSmsLastHint?.method === "phone" && initialSmsLastHint.contact) {
      return initialSmsLastHint.contact.replace(/^\+\d{1,3}/, "");
    }
    return "";
  });
  const [smsPhoneStep, setSmsPhoneStep] = useState<"enter" | "otp">("enter");
  const [smsPendingPhoneOtp, setSmsPendingPhoneOtp] = useState("");
  const [smsPendingPhoneValue, setSmsPendingPhoneValue] = useState("");
  const [smsPOtpInput, setSmsPOtpInput] = useState("");

  const [smsBName, setSmsBName] = useState("");
  const [smsBId, setSmsBId] = useState("");
  const [smsBioPct, setSmsBioPct] = useState(0);
  const [smsBioStatus, setSmsBioStatus] = useState("Ready");
  const [smsBioActive, setSmsBioActive] = useState(false);
  const [smsBioVideoVisible, setSmsBioVideoVisible] = useState(false);
  const smsBioVideoRef = useRef<HTMLVideoElement | null>(null);
  const smsBioStreamRef = useRef<MediaStream | null>(null);
  const smsBioTimerRef = useRef<number | null>(null);

  const [showDirectGmailModal, setShowDirectGmailModal] = useState(false);
  const [smsDgEmail, setSmsDgEmail] = useState("");

  const [rechargeRequiredPrompt, setRechargeRequiredPrompt] = useState<{
    itemLabel: string;
    requiredAmount: number;
    currentBalance: number;
  } | null>(null);

  const effectiveWallets = useMemo(
    () => (cryptoWallets.length > 0 ? cryptoWallets : CRYPTO_WALLETS),
    [cryptoWallets]
  );

  const [activeTab, setActiveTab] = useState<SmsTab>("home");
  const [ordersFilter, setOrdersFilter] = useState<OrdersFilter>("all");
  const [ordersSearch, setOrdersSearch] = useState<string>("");

  // Buy & Rentals dropdown selection states
  const [selectedServiceId, setSelectedServiceId] = useState<string>("google");
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>("US");
  const [poolQuality, setPoolQuality] = useState<PoolQuality>("high");
  const [serviceSearch, setServiceSearch] = useState<string>("");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<
    "all" | "dating" | "banking" | "popular"
  >("all");
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState<boolean>(false);
  const [countryDropdownSearch, setCountryDropdownSearch] = useState<string>("");
  const [isServiceDropdownOpen, setIsServiceDropdownOpen] = useState<boolean>(false);
  const [serviceDropdownSearch, setServiceDropdownSearch] = useState<string>("");
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);
  const serviceDropdownRef = useRef<HTMLDivElement | null>(null);

  // Rentals tab states
  const [rentalMode, setRentalMode] = useState<"all-services" | "dedicated">("all-services");
  const [expandedRentalId, setExpandedRentalId] = useState<string | null>(null);

  // Account & Feedback states
  const [editingHandle, setEditingHandle] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Software-Aligned Crypto Payment & Top-Up Plans Page
  const [showPaymentPage, setShowPaymentPage] = useState<boolean>(false);
  const [mobilePayStep, setMobilePayStep] = useState<"pay" | "submit" | "track">("pay");
  const [depositAmountInput, setDepositAmountInput] = useState<string>(
    String(SMS_MIN_RECHARGE_USD)
  );
  const [selectedWalletIdx, setSelectedWalletIdx] = useState<number>(2);
  const [depositTxHash, setDepositTxHash] = useState<string>("");
  const [depositDeliveryContact, setDepositDeliveryContact] = useState<string>("");
  const [depositScreenshot, setDepositScreenshot] = useState<string>("");
  const [paymentFormError, setPaymentFormError] = useState<string>("");
  const [paymentSubmittedBanner, setPaymentSubmittedBanner] = useState<boolean>(false);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  const [showNewsModal, setShowNewsModal] = useState<boolean>(false);
  const [newsIndex, setNewsIndex] = useState<number>(0);
  const [showSupportModal, setShowSupportModal] = useState<boolean>(false);
  const [supportTopic, setSupportTopic] = useState<string>("SMS OTP Delivery");
  const [supportMessageInput, setSupportMessageInput] = useState<string>("");
  const [dismissedDeliveryIds, setDismissedDeliveryIds] = useState<string[]>([]);
  const [dismissedDepositIds, setDismissedDepositIds] = useState<string[]>([]);

  const isHubOrUserLocked = Boolean(smsAdminConfig.smsHubLocked || state.isLocked);
  const isRentBlocked = isHubOrUserLocked || Boolean(smsAdminConfig.rentNumberLocked);
  const isRechargeBlocked = isHubOrUserLocked || !smsAdminConfig.rechargeEnabled;

  const stopSmsBiometricCam = () => {
    if (smsBioTimerRef.current !== null) {
      window.clearInterval(smsBioTimerRef.current);
      smsBioTimerRef.current = null;
    }
    if (smsBioStreamRef.current) {
      smsBioStreamRef.current.getTracks().forEach((t) => t.stop());
      smsBioStreamRef.current = null;
    }
    if (smsBioVideoRef.current) {
      smsBioVideoRef.current.srcObject = null;
    }
    setSmsBioVideoVisible(false);
    setSmsBioActive(false);
  };

  useEffect(() => {
    return () => stopSmsBiometricCam();
  }, []);

  const completeSmsAuth = (user: SmsUserSession) => {
    stopSmsBiometricCam();
    const now = Date.now();
    const stored: SmsStoredSession = {
      ...user,
      loggedInAt: now,
      expiresAt: now + SMS_THREE_HOURS_MS
    };
    try {
      localStorage.setItem(SMS_AUTH_SESSION_KEY, JSON.stringify(stored));
    } catch {
      // ignore storage errors
    }
    writeSmsLastHint({ contact: user.contact, method: user.method });
    setSmsCurrentUser(user);
    setSmsPhoneStep("enter");
    setSmsGPass("");
    if (
      user.name &&
      (!state.handle ||
        state.handle === "QWE11223311" ||
        state.handle === "Operator" ||
        state.handle === "System Operator")
    ) {
      setState((prev) => ({
        ...prev,
        handle: user.name.slice(0, 60),
        updatedAt: new Date().toISOString()
      }));
    }
    setActiveTab("home");
    setShowPaymentPage(false);
    setToastMsg(`Welcome ${user.name} — SMS Hub Balance: $${state.balance.toFixed(2)}`);
  };

  const signOutSmsUser = (reason: "manual" | "expired" = "manual") => {
    stopSmsBiometricCam();
    try {
      localStorage.removeItem(SMS_AUTH_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    if (smsCurrentUser) {
      writeSmsLastHint({
        contact: smsCurrentUser.contact,
        method: smsCurrentUser.method,
        expiredReason: reason === "expired"
      });
      if (smsCurrentUser.method === "gmail") {
        setSmsAuthTab("gmail");
        setSmsGEmail(smsCurrentUser.contact);
      } else if (smsCurrentUser.method === "phone") {
        setSmsAuthTab("phone");
        setSmsPNum(smsCurrentUser.contact.replace(/^\+\d{1,3}/, ""));
      } else {
        setSmsAuthTab("biometric");
      }
    }
    setSmsCurrentUser(null);
    setShowPaymentPage(false);
    setRechargeRequiredPrompt(null);
    setToastMsg(
      reason === "expired"
        ? "Your 3-hour SMS Hub session expired. Please sign in again."
        : "Signed out of SMS Hub"
    );
  };

  useEffect(() => {
    if (initialSmsSessionCheck.justExpired) {
      setToastMsg("Your 3-hour SMS Hub session expired. Please sign in again.");
    }
  }, [initialSmsSessionCheck.justExpired]);

  useEffect(() => {
    if (!smsCurrentUser) return;

    const checkSmsExpiry = () => {
      const { session } = readActiveSmsSession();
      if (!session) {
        signOutSmsUser("expired");
      }
    };

    const { session } = readActiveSmsSession();
    const remainingMs = session
      ? Math.max(1000, session.expiresAt - Date.now())
      : SMS_THREE_HOURS_MS;
    const exactTimeout = window.setTimeout(checkSmsExpiry, remainingMs);
    const periodic = window.setInterval(checkSmsExpiry, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") checkSmsExpiry();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(exactTimeout);
      window.clearInterval(periodic);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [smsCurrentUser]);

  const submitSmsPhoneSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = smsPNum.replace(/\D/g, "");
    if (raw.length < 7) {
      setToastMsg("Enter a valid phone number (7+ digits).");
      return;
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    setSmsPendingPhoneValue(smsPCode + raw);
    setSmsPendingPhoneOtp(otp);
    setSmsPOtpInput("");
    setSmsPhoneStep("otp");
    setToastMsg(`SMS Verification Code for ${smsPCode + raw}: ${otp}`);
  };

  const submitSmsPhoneVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (smsPOtpInput.trim() !== smsPendingPhoneOtp) {
      setToastMsg("Invalid 6-digit OTP code.");
      return;
    }
    const name = smsPName.trim() || "SMS User " + smsPendingPhoneValue.slice(-4);
    completeSmsAuth({ name, contact: smsPendingPhoneValue, method: "phone" });
  };

  const submitSmsGmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = smsGEmail.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
      setToastMsg("Enter a valid @gmail.com address.");
      return;
    }
    if (smsGPass.length < 6) {
      setToastMsg("Password must be at least 6 characters.");
      return;
    }

    const digest = await sha256Hex(`${email}:${smsGPass}`);
    const accounts = readSmsAccounts();
    const existing = accounts.find((a) => a.email === email);

    if (smsGmailSubMode === "signup") {
      if (existing) {
        setToastMsg("This Gmail is already registered. Please sign in with your password.");
        setSmsGmailSubMode("signin");
        return;
      }
      const name = smsGName.trim() || email.split("@")[0];
      writeSmsAccounts([...accounts, { email, name, passwordDigest: digest }]);
      completeSmsAuth({ name, contact: email, method: "gmail" });
      return;
    }

    if (existing) {
      if (existing.passwordDigest !== digest) {
        setToastMsg("Incorrect password. Please enter the password you signed up with.");
        return;
      }
      completeSmsAuth({ name: existing.name, contact: email, method: "gmail" });
      return;
    }

    const name = smsGName.trim() || email.split("@")[0];
    writeSmsAccounts([...accounts, { email, name, passwordDigest: digest }]);
    completeSmsAuth({ name, contact: email, method: "gmail" });
  };

  const confirmSmsDirectGmailModal = (e: React.FormEvent) => {
    e.preventDefault();
    const email = smsDgEmail.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
      setToastMsg("Enter a valid @gmail.com address.");
      return;
    }
    setShowDirectGmailModal(false);
    completeSmsAuth({ name: email.split("@")[0], contact: email, method: "gmail" });
  };

  const startSmsBiometric = async (mode: "face" | "fingerprint") => {
    stopSmsBiometricCam();
    setSmsBioPct(0);
    setSmsBioStatus("Ready");
    setSmsBioActive(true);

    if (mode === "face" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        smsBioStreamRef.current = stream;
        setSmsBioVideoVisible(true);
        if (smsBioVideoRef.current) {
          smsBioVideoRef.current.srcObject = stream;
        }
      } catch {
        // fallback cleanly to scanner sweep if camera unavailable
      }
    }

    let pct = 0;
    smsBioTimerRef.current = window.setInterval(() => {
      pct = Math.min(100, pct + 8);
      setSmsBioPct(pct);
      setSmsBioStatus(
        pct < 50
          ? "Scanning biometric template..."
          : pct < 100
            ? "Verifying liveness..."
            : "Match Confirmed!"
      );
      if (pct >= 100) {
        if (smsBioTimerRef.current !== null) {
          window.clearInterval(smsBioTimerRef.current);
          smsBioTimerRef.current = null;
        }
        const name =
          smsBName.trim() ||
          normalizedDisplay ||
          (mode === "face" ? "Face ID User" : "Fingerprint User");
        const contact =
          smsBId.trim() ||
          operatorEmail ||
          "passkey-" + Math.random().toString(36).slice(2, 7).toUpperCase();
        completeSmsAuth({ name, contact, method: "biometric" });
      }
    }, 70);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    setIsCountryDropdownOpen(false);
    setIsServiceDropdownOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!isCountryDropdownOpen && !isServiceDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isCountryDropdownOpen &&
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(target)
      ) {
        setIsCountryDropdownOpen(false);
      }
      if (
        isServiceDropdownOpen &&
        serviceDropdownRef.current &&
        !serviceDropdownRef.current.contains(target)
      ) {
        setIsServiceDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCountryDropdownOpen(false);
        setIsServiceDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isCountryDropdownOpen, isServiceDropdownOpen]);

  const selectedCountry = useMemo(
    () => SMS_COUNTRIES_CATALOG.find((c) => c.code === selectedCountryCode) || SMS_COUNTRIES_CATALOG[0],
    [selectedCountryCode]
  );

  const selectedService = useMemo(
    () => SMS_SERVICES_CATALOG.find((s) => s.id === selectedServiceId) || SMS_SERVICES_CATALOG[0],
    [selectedServiceId]
  );

  const poolMultiplier = useMemo(() => {
    if (poolQuality === "high") return 1.0;
    if (poolQuality === "balanced") return 0.9;
    return 0.75;
  }, [poolQuality]);

  const computedPrice = useMemo(
    () =>
      Math.max(
        5.25,
        Number((selectedService.price * selectedCountry.multiplier * poolMultiplier).toFixed(2))
      ),
    [selectedService.price, selectedCountry.multiplier, poolMultiplier]
  );

  const serviceCounts = useMemo(() => {
    let dating = 0;
    let banking = 0;
    let popular = 0;
    for (const s of SMS_SERVICES_CATALOG) {
      if (s.category === "dating") dating += 1;
      else if (s.category === "banking") banking += 1;
      else popular += 1;
    }
    return {
      all: SMS_SERVICES_CATALOG.length,
      dating,
      banking,
      popular
    };
  }, []);

  const dropdownFilteredCountries = useMemo(() => {
    const q = countryDropdownSearch.trim().toLowerCase();
    if (!q) return SMS_COUNTRIES_CATALOG;
    return SMS_COUNTRIES_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dial.toLowerCase().includes(q)
    );
  }, [countryDropdownSearch]);

  const dropdownFilteredServices = useMemo(() => {
    const q = serviceDropdownSearch.trim().toLowerCase();
    return SMS_SERVICES_CATALOG.filter((s) => {
      const matchesCat =
        serviceCategoryFilter === "all" ||
        (s.category || "popular") === serviceCategoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.tag.toLowerCase().includes(q);
    });
  }, [serviceCategoryFilter, serviceDropdownSearch]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return SMS_SERVICES_CATALOG.filter((s) => {
      const matchesCat =
        serviceCategoryFilter === "all" ||
        (s.category || "popular") === serviceCategoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.tag.toLowerCase().includes(q);
    });
  }, [serviceCategoryFilter, serviceSearch]);

  const parsedDepositAmount = useMemo(() => {
    const n = parseFloat(depositAmountInput);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Number(n.toFixed(2));
  }, [depositAmountInput]);

  const pendingUserRecharges = useMemo(
    () => rechargeRequests.filter((r) => r.status === "pending"),
    [rechargeRequests]
  );

  const waitingOrdersRef = useRef(state.waitingOrders);
  waitingOrdersRef.current = state.waitingOrders;

  const historyOrderIds = useMemo(
    () =>
      new Set([
        ...state.waitingOrders.map((o) => o.id),
        ...state.historyOrders.map((o) => o.id)
      ]),
    [state.waitingOrders, state.historyOrders]
  );

  const pendingNumberOrders = useMemo(
    () => numberOrders.filter((o) => o.status === "pending" && !o.hiddenByUser),
    [numberOrders]
  );

  const approvedNumberOrders = useMemo(
    () => numberOrders.filter((o) => o.status === "approved" && !o.hiddenByUser),
    [numberOrders]
  );

  const declinedNumberOrders = useMemo(
    () => numberOrders.filter((o) => o.status === "declined" && !o.hiddenByUser),
    [numberOrders]
  );

  const remoteCompletedNumberOrders = useMemo(
    () =>
      numberOrders.filter(
        (o) => o.status === "completed" && !o.hiddenByUser && !historyOrderIds.has(o.id)
      ),
    [numberOrders, historyOrderIds]
  );

  const remoteCancelledNumberOrders = useMemo(
    () =>
      numberOrders.filter(
        (o) => o.status === "cancelled" && !o.hiddenByUser && !historyOrderIds.has(o.id)
      ),
    [numberOrders, historyOrderIds]
  );

  const visibleDeliveryAlerts = useMemo(
    () => approvedNumberOrders.filter((o) => !dismissedDeliveryIds.includes(o.id)),
    [approvedNumberOrders, dismissedDeliveryIds]
  );

  const visibleDepositAlerts = useMemo(
    () =>
      rechargeRequests.filter(
        (r) =>
          (r.status === "approved" || r.status === "declined") &&
          !dismissedDepositIds.includes(`${r.id}:${r.status}`)
      ),
    [rechargeRequests, dismissedDepositIds]
  );

  const handleCopy = async (text: string, id: string, silent = false) => {
    await copyTextSafely(text);
    setCopiedId(id);
    if (!silent) setToastMsg("Copied to clipboard");
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const deliverOtpToOrder = (orderId: string, serviceName: string) => {
    const otp = generateSmsOtpCode();
    const body = formatServiceSmsText(serviceName, otp);
    setState((prev) => ({
      ...prev,
      waitingOrders: prev.waitingOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: "received",
              otpCode: otp,
              smsBody: body,
              smsCount: (o.smsCount || 0) + 1
            }
          : o
      ),
      updatedAt: new Date().toISOString()
    }));
    onSyncNumberOrderUpdate?.(orderId, {
      status: "completed",
      otpCode: otp,
      smsBody: body
    });
    if (state.autoCopyOtp) {
      copyTextSafely(otp).catch(() => {});
    }
    setToastMsg(`SMS OTP arrived: ${otp}`);
  };

  const handleOpenAddFunds = () => {
    if (isRechargeBlocked) {
      setToastMsg(
        state.isLocked
          ? "Your SMS wallet is temporarily restricted"
          : "Balance top-ups are temporarily paused"
      );
      return;
    }
    if (
      parsedDepositAmount < SMS_MIN_RECHARGE_USD ||
      parsedDepositAmount > SMS_MAX_RECHARGE_USD
    ) {
      setDepositAmountInput(String(SMS_MIN_RECHARGE_USD));
    }
    setPaymentFormError("");
    setPaymentSubmittedBanner(false);
    setMobilePayStep("pay");
    setShowPaymentPage(true);
  };

  const handleBuyNumber = (overrideService?: SmsServiceOption, overrideCountryCode?: string) => {
    if (!isSoftwareUnlocked) {
      onRequirePremiumLock?.();
      return;
    }
    if (isHubOrUserLocked) {
      setToastMsg("Your SMS wallet is currently restricted");
      return;
    }

    const targetService = overrideService || selectedService;
    const targetCountry =
      SMS_COUNTRIES_CATALOG.find((c) => c.code === (overrideCountryCode || selectedCountryCode)) ||
      selectedCountry;
    const orderPrice = Math.max(
      5.25,
      Number((targetService.price * targetCountry.multiplier * poolMultiplier).toFixed(2))
    );

    if (state.balance < orderPrice) {
      setDepositAmountInput(
        String(
          Math.min(
            SMS_MAX_RECHARGE_USD,
            Math.max(SMS_MIN_RECHARGE_USD, Math.ceil(orderPrice))
          )
        )
      );
      setRechargeRequiredPrompt({
        itemLabel: `${targetCountry.flag} ${targetService.name} Virtual Number`,
        requiredAmount: orderPrice,
        currentBalance: state.balance
      });
      setToastMsg(
        `Balance is $${state.balance.toFixed(2)} — Please recharge your balance to buy numbers.`
      );
      return;
    }

    const requiresAdminApproval = Boolean(
      smsAdminConfig.buyNumberLocked ||
        smsAdminConfig.lockedServiceIds.includes(targetService.id)
    );

    if (requiresAdminApproval && onSubmitNumberOrder) {
      setState((prev) => ({
        ...prev,
        balance: Number((prev.balance - orderPrice).toFixed(2)),
        ordersCount: prev.ordersCount + 1,
        updatedAt: new Date().toISOString()
      }));
      onSubmitNumberOrder({
        serviceId: targetService.id,
        serviceName: targetService.name,
        countryCode: targetCountry.code,
        countryName: targetCountry.name,
        countryFlag: targetCountry.flag,
        pool: poolQuality,
        price: orderPrice
      });
      setOrdersFilter("all");
      setActiveTab("orders");
      setToastMsg(`Order placed for ${targetService.name} — Awaiting delivery notification`);
      return;
    }

    const newOrderId = `smsord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const allocatedPhone = generateSmsVirtualNumber(targetCountry.dial);
    const newOrder: ActiveSmsOrder = {
      id: newOrderId,
      serviceId: targetService.id,
      serviceName: targetService.name,
      countryCode: targetCountry.code,
      countryName: targetCountry.name,
      countryFlag: targetCountry.flag,
      phoneNumber: allocatedPhone,
      price: orderPrice,
      pool: poolQuality,
      status: "waiting",
      smsCount: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 15 * 60 * 1000
    };

    setState((prev) => ({
      ...prev,
      balance: Number((prev.balance - orderPrice).toFixed(2)),
      ordersCount: prev.ordersCount + 1,
      waitingOrders: [newOrder, ...prev.waitingOrders],
      updatedAt: new Date().toISOString()
    }));
    onSubmitNumberOrder?.({
      orderId: newOrderId,
      serviceId: targetService.id,
      serviceName: targetService.name,
      countryCode: targetCountry.code,
      countryName: targetCountry.name,
      countryFlag: targetCountry.flag,
      pool: poolQuality,
      price: orderPrice,
      instantMode: true,
      phoneNumber: allocatedPhone
    });
    setActiveTab("home");
    setToastMsg(`Allocated ${newOrder.phoneNumber} for ${targetService.name}`);

    window.setTimeout(() => {
      const stillWaiting = waitingOrdersRef.current.some(
        (o) => o.id === newOrderId && o.status === "waiting"
      );
      if (!stillWaiting) return;
      const otp = generateSmsOtpCode();
      const body = formatServiceSmsText(targetService.name, otp);
      if (state.autoCopyOtp) {
        copyTextSafely(otp).catch(() => {});
      }
      setState((prev) => ({
        ...prev,
        waitingOrders: prev.waitingOrders.map((o) =>
          o.id === newOrderId && o.status === "waiting"
            ? { ...o, status: "received", otpCode: otp, smsBody: body, smsCount: 1 }
            : o
        ),
        updatedAt: new Date().toISOString()
      }));
      onSyncNumberOrderUpdate?.(newOrderId, {
        status: "completed",
        otpCode: otp,
        smsBody: body
      });
    }, 3200);
  };

  const handleRequestAnotherSms = (orderId: string, serviceName: string) => {
    setState((prev) => ({
      ...prev,
      waitingOrders: prev.waitingOrders.map((o) =>
        o.id === orderId ? { ...o, status: "waiting" } : o
      ),
      updatedAt: new Date().toISOString()
    }));
    setToastMsg("Listening for next verification SMS...");
    window.setTimeout(() => {
      deliverOtpToOrder(orderId, serviceName);
    }, 1800);
  };

  const handleArchiveOrder = (orderId: string, refund: boolean) => {
    setState((prev) => {
      const target = prev.waitingOrders.find((o) => o.id === orderId);
      if (!target) return prev;
      const archived: ActiveSmsOrder = {
        ...target,
        status: refund ? "cancelled" : "completed"
      };
      return {
        ...prev,
        balance:
          refund && !target.grantedByAdmin
            ? Number((prev.balance + target.price).toFixed(2))
            : prev.balance,
        waitingOrders: prev.waitingOrders.filter((o) => o.id !== orderId),
        historyOrders: [archived, ...prev.historyOrders],
        updatedAt: new Date().toISOString()
      };
    });
    if (refund) {
      onSyncNumberOrderUpdate?.(orderId, { status: "cancelled" });
    }
    setToastMsg(refund ? "Order cancelled & balance returned" : "Order saved to History");
  };

  const handleDeleteHistoryOrder = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      historyOrders: prev.historyOrders.filter((o) => o.id !== orderId),
      updatedAt: new Date().toISOString()
    }));
    onUserDeleteNumberOrder?.(orderId);
    setToastMsg("Order deleted from history");
  };

  const handleClearAllHistoryOrders = () => {
    setState((prev) => ({
      ...prev,
      historyOrders: [],
      updatedAt: new Date().toISOString()
    }));
    onUserClearNumberHistory?.();
    setToastMsg("Order history cleared");
  };

  const handleRentSim = (pkg: RentalPackage) => {
    if (!isSoftwareUnlocked) {
      onRequirePremiumLock?.();
      return;
    }
    if (isRentBlocked) {
      setToastMsg("SIM Rentals are temporarily paused");
      return;
    }
    const modeMultiplier = rentalMode === "dedicated" ? 1.25 : 1.0;
    const totalPrice = Number((pkg.price * modeMultiplier).toFixed(2));
    if (state.balance < totalPrice) {
      setDepositAmountInput(
        String(
          Math.min(
            SMS_MAX_RECHARGE_USD,
            Math.max(SMS_MIN_RECHARGE_USD, Math.ceil(totalPrice))
          )
        )
      );
      setRechargeRequiredPrompt({
        itemLabel: `${selectedCountry.flag} ${pkg.label} (${selectedService.name})`,
        requiredAmount: totalPrice,
        currentBalance: state.balance
      });
      setToastMsg(
        `Balance is $${state.balance.toFixed(2)} — Please recharge your balance to rent a SIM.`
      );
      return;
    }

    const firstOtp = generateSmsOtpCode();
    const rental: ActiveRental = {
      id: `sim-${Math.floor(1000 + Math.random() * 8999)}`,
      countryCode: selectedCountry.code,
      countryFlag: selectedCountry.flag,
      countryName: selectedCountry.name,
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      phoneNumber: generateSmsVirtualNumber(selectedCountry.dial),
      mode: rentalMode,
      days: pkg.days,
      price: totalPrice,
      createdAt: Date.now(),
      expiresAt: Date.now() + pkg.days * 86400000,
      messages: [
        {
          id: `rsms-${Date.now()}`,
          sender: selectedService.name,
          text: formatServiceSmsText(selectedService.name, firstOtp),
          otp: firstOtp,
          receivedAt: Date.now()
        }
      ]
    };

    setState((prev) => ({
      ...prev,
      balance: Number((prev.balance - totalPrice).toFixed(2)),
      ordersCount: prev.ordersCount + 1,
      rentals: [rental, ...prev.rentals],
      updatedAt: new Date().toISOString()
    }));
    setExpandedRentalId(rental.id);
    setToastMsg(`Activated ${pkg.days}-day SIM for ${selectedService.name} (${rental.phoneNumber})`);
  };

  const handleSimulateRentalSms = (rentalId: string) => {
    const targetRental = state.rentals.find((r) => r.id === rentalId);
    const sampleSenders = ["Tinder", "Bumble", "US Bank", "Cash App", "Google / Gmail"];
    const sender =
      targetRental?.serviceName ||
      sampleSenders[Math.floor(Math.random() * sampleSenders.length)];
    const otp = generateSmsOtpCode();
    const newMsg: RentalSmsItem = {
      id: `rsms-${Date.now()}`,
      sender,
      text: formatServiceSmsText(sender, otp),
      otp,
      receivedAt: Date.now()
    };
    setState((prev) => ({
      ...prev,
      rentals: prev.rentals.map((r) =>
        r.id === rentalId ? { ...r, messages: [newMsg, ...r.messages] } : r
      ),
      updatedAt: new Date().toISOString()
    }));
    setToastMsg(`New SIM SMS from ${sender}: ${otp}`);
  };

  const handleExtendRental = (rentalId: string) => {
    if (!isSoftwareUnlocked) {
      onRequirePremiumLock?.();
      return;
    }
    if (isRentBlocked) {
      setToastMsg("SIM Rentals are temporarily paused");
      return;
    }
    const extendFee = 7.5;
    if (state.balance < extendFee) {
      setDepositAmountInput(String(SMS_MIN_RECHARGE_USD));
      setRechargeRequiredPrompt({
        itemLabel: "Extend SIM Rental (+3 Days)",
        requiredAmount: extendFee,
        currentBalance: state.balance
      });
      setToastMsg("Insufficient balance — Please recharge your balance to extend SIM rental.");
      return;
    }
    setState((prev) => ({
      ...prev,
      balance: Number((prev.balance - extendFee).toFixed(2)),
      rentals: prev.rentals.map((r) =>
        r.id === rentalId
          ? { ...r, days: r.days + 3, expiresAt: r.expiresAt + 3 * 86400000 }
          : r
      ),
      updatedAt: new Date().toISOString()
    }));
    setToastMsg("SIM rental extended by +3 days");
  };

  const handleReleaseRental = (rentalId: string) => {
    setState((prev) => ({
      ...prev,
      rentals: prev.rentals.filter((r) => r.id !== rentalId),
      updatedAt: new Date().toISOString()
    }));
    setToastMsg("Rented SIM released");
  };

  const activeWallet =
    effectiveWallets[selectedWalletIdx] || effectiveWallets[2] || effectiveWallets[0];

  const handlePaymentScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        setDepositScreenshot(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFillDemoTxid = () => {
    const id = activeWallet?.id || "usdt-trc20";
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    const demoTx =
      id === "btc"
        ? `bc1qdemo${rand.toLowerCase()}9x4m7z2k`
        : id === "sol"
          ? `5KxDemo${rand}9pQmR4vT8wZ`
          : id.includes("trc")
            ? `TRX${Date.now().toString(36).toUpperCase()}${rand}`
            : `0x7f9a${Date.now().toString(16)}${rand.toLowerCase()}demo`;
    setDepositTxHash(demoTx);
    if (!depositDeliveryContact.trim()) {
      setDepositDeliveryContact(`@${normalizedDisplay.toLowerCase().replace(/[^a-z0-9_]/g, "") || "demo_user"}`);
    }
    setPaymentFormError("");
    setToastMsg("Demo TXID filled! Now click Submit to send top-up request.");
  };

  const handleSubmitDepositRequest = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRechargeBlocked) {
      const pauseMsg = state.isLocked
        ? "Your SMS wallet is restricted by Admin. Unlock it in Admin Panel → SMS Control."
        : smsAdminConfig.smsHubLocked
          ? "SMS Hub Master Lock is ON in Admin Panel → SMS Control."
          : "Wallet top-ups are paused in Admin Panel → SMS Control (turn ON Recharge Enabled).";
      setPaymentFormError(pauseMsg);
      setToastMsg("Balance top-ups are temporarily paused");
      return;
    }
    if (
      parsedDepositAmount < SMS_MIN_RECHARGE_USD ||
      parsedDepositAmount > SMS_MAX_RECHARGE_USD
    ) {
      const msg = `SMS wallet deposit must be between $${SMS_MIN_RECHARGE_USD.toFixed(2)} and $${SMS_MAX_RECHARGE_USD.toFixed(2)}.`;
      setPaymentFormError(msg);
      setToastMsg(msg);
      return;
    }
    const cleanTxid = depositTxHash.trim();
    if (!cleanTxid) {
      const msg = "Please enter your Transaction ID (TXID / TRX) or click 'Fill Demo TXID'.";
      setPaymentFormError(msg);
      setToastMsg(msg);
      return;
    }
    setPaymentFormError("");
    const methodLabel = activeWallet
      ? `${activeWallet.shortLabel} (${activeWallet.network})`
      : "Crypto Wallet Top-Up";

    onSubmitRechargeRequest?.(
      parsedDepositAmount,
      methodLabel,
      cleanTxid,
      depositDeliveryContact.trim() || smsCurrentUser?.contact || undefined,
      depositScreenshot || undefined
    );
    setDepositTxHash("");
    setDepositDeliveryContact("");
    setDepositScreenshot("");
    setPaymentSubmittedBanner(true);
    setMobilePayStep("track");
    setToastMsg(`Top-up ($${parsedDepositAmount.toFixed(2)}) — Sent live to Admin Panel`);
  };

  const handleSubmitSupportTicket = () => {
    const clean = supportMessageInput.trim();
    if (!clean) return;
    const newTicket: SupportTicketRecord = {
      id: `tkt-${Math.floor(100 + Math.random() * 899)}`,
      topic: supportTopic,
      message: clean,
      status: "open",
      createdAt: Date.now()
    };
    setState((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
      updatedAt: new Date().toISOString()
    }));
    onSubmitSupportToAdmin?.(supportTopic, clean);
    setSupportMessageInput("");
    setToastMsg(`Support ticket #${newTicket.id.toUpperCase()} submitted`);
  };

  const formatCountdown = (expiresAt: number) => {
    const secs = Math.max(0, Math.floor((expiresAt - nowMs) / 1000));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const formatRentalRemaining = (expiresAt: number) => {
    const diffMs = Math.max(0, expiresAt - nowMs);
    const days = Math.floor(diffMs / 86400000);
    const hrs = Math.floor((diffMs % 86400000) / 3600000);
    return `${days}d ${hrs}h left`;
  };

  const formatShortDate = (ts: number) => {
    try {
      return new Date(ts).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "Recent";
    }
  };

  const filteredHistoryOrders = useMemo(() => {
    const q = ordersSearch.trim().toLowerCase();
    return state.historyOrders.filter((item) => {
      if (ordersFilter === "completed" && item.status !== "completed" && item.status !== "received") {
        return false;
      }
      if (ordersFilter === "cancelled" && item.status !== "cancelled") {
        return false;
      }
      if (!q) return true;
      return (
        item.serviceName.toLowerCase().includes(q) ||
        item.phoneNumber.toLowerCase().includes(q) ||
        (item.otpCode || "").toLowerCase().includes(q)
      );
    });
  }, [state.historyOrders, ordersFilter, ordersSearch]);

  const displayHandle = smsCurrentUser?.name || state.handle || normalizedDisplay;

  const navTabs: {
    id: SmsTab;
    label: string;
    badge?: number;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      id: "home",
      label: "Home",
      renderIcon: (active) => (
        <Home className={`w-[18px] h-[18px] ${active ? "fill-[#3b82f6] text-[#3b82f6]" : "text-slate-400"}`} />
      )
    },
    {
      id: "buy",
      label: "Buy",
      renderIcon: (active) => (
        <BuyCartPlusIcon className={`w-[18px] h-[18px] ${active ? "text-[#3b82f6]" : "text-slate-400"}`} />
      )
    },
    {
      id: "orders",
      label: "Orders",
      badge:
        state.waitingOrders.length + pendingNumberOrders.length > 0
          ? state.waitingOrders.length + pendingNumberOrders.length
          : undefined,
      renderIcon: (active) => (
        <Inbox className={`w-[18px] h-[18px] ${active ? "text-[#3b82f6]" : "text-slate-400"}`} />
      )
    },
    {
      id: "rentals",
      label: "Rentals",
      badge: state.rentals.length > 0 ? state.rentals.length : undefined,
      renderIcon: (active) => (
        <SimCardIcon className={`w-[18px] h-[18px] ${active ? "text-[#3b82f6]" : "text-slate-400"}`} />
      )
    },
    {
      id: "account",
      label: "Account",
      renderIcon: (active) => (
        <CircleUserRound className={`w-[18px] h-[18px] ${active ? "text-[#3b82f6]" : "text-slate-400"}`} />
      )
    }
  ];

  /* Admin Lock Banner helper */
  const AdminLockNotice = ({ title, subtitle }: { title: string; subtitle: string }) => (
    <div className="bg-[#231418] border border-rose-500/45 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-500/35 text-rose-300 flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[11.5px] font-extrabold text-rose-200 truncate">{title}</div>
          <div className="text-[10px] text-rose-300/80 leading-snug">{subtitle}</div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setShowSupportModal(true)}
        className="px-2.5 py-1 rounded-full bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-[10px] font-bold shrink-0 cursor-pointer"
      >
        Support
      </button>
    </div>
  );

  /* Balance Blue Hero Card (shared exact aesthetic across Mobile & PC) */
  const BalanceCard = (
    <div
      className={`relative overflow-hidden rounded-[18px] bg-gradient-to-br from-[#2b7fff] via-[#1c64f2] to-[#1342c9] text-white shadow-[0_12px_30px_rgba(28,100,242,0.28)] ${
        isMobileMode ? "px-4 py-3" : "px-5 py-4.5"
      }`}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/15 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative z-10 flex flex-col justify-between gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-blue-100/90 block leading-none">
              Balance
            </span>
            <div
              className={`font-extrabold tracking-tight text-white tabular-nums mt-1 leading-none ${
                isMobileMode ? "text-[29px]" : "text-[34px]"
              }`}
            >
              ${state.balance.toFixed(2)}
            </div>
          </div>
          {isHubOrUserLocked ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-950/75 border border-rose-300/40 text-[9.5px] font-extrabold text-rose-200 uppercase">
              <Lock className="w-2.5 h-2.5" />
              Locked
            </span>
          ) : pendingUserRecharges.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setPaymentFormError("");
                setMobilePayStep("track");
                setShowPaymentPage(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-950/70 hover:bg-amber-950 border border-amber-300/45 text-[9.5px] font-extrabold text-amber-200 cursor-pointer transition-colors"
            >
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
              <span>{pendingUserRecharges.length} Processing • Track</span>
            </button>
          ) : null}
        </div>

        <div className="flex items-end justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-5 sm:gap-7">
            <div>
              <div className="text-[13.5px] font-bold text-white tabular-nums leading-tight">
                ${state.deposited.toFixed(2)}
              </div>
              <div className="text-[10.5px] font-medium text-blue-100/80 leading-tight mt-0.5">
                Deposited
              </div>
            </div>
            <div>
              <div className="text-[13.5px] font-bold text-white tabular-nums leading-tight">
                {state.ordersCount.toLocaleString("en-US")}
              </div>
              <div className="text-[10.5px] font-medium text-blue-100/80 leading-tight mt-0.5">
                Orders
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddFunds}
            className={`inline-flex items-center gap-1 rounded-full font-bold shadow-sm active:scale-[0.97] transition-all cursor-pointer shrink-0 ${
              isRechargeBlocked
                ? "bg-white/75 text-slate-500"
                : "bg-white text-[#1447e6] hover:bg-blue-50"
            } ${isMobileMode ? "px-3 py-1.5 text-[11.5px]" : "px-4 py-2 text-xs"}`}
          >
            {isRechargeBlocked ? (
              <Lock className="w-3 h-3" />
            ) : (
              <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
            )}
            <span>Add funds</span>
          </button>
        </div>
      </div>
    </div>
  );

  /* 4 Circular Action Buttons Row */
  const QuickActionsRow = (
    <div className="grid grid-cols-4 gap-2">
      {[
        {
          id: "buy-num",
          label: "Buy number",
          locked: false,
          icon: <BuyBubblePlusIcon className={isMobileMode ? "w-[18px] h-[18px]" : "w-5 h-5"} />,
          onClick: () => setActiveTab("buy")
        },
        {
          id: "rent-num",
          label: "Rent number",
          locked: isRentBlocked,
          icon: <SimCardIcon className={isMobileMode ? "w-[18px] h-[18px]" : "w-5 h-5"} />,
          onClick: () => setActiveTab("rentals")
        },
        {
          id: "history",
          label: "History",
          locked: false,
          icon: <History className={isMobileMode ? "w-[18px] h-[18px]" : "w-5 h-5"} />,
          onClick: () => {
            setOrdersFilter("completed");
            setActiveTab("orders");
          }
        },
        {
          id: "support",
          label: "Support",
          locked: false,
          icon: <Headphones className={isMobileMode ? "w-[18px] h-[18px]" : "w-5 h-5"} />,
          onClick: () => setShowSupportModal(true)
        }
      ].map((act) => (
        <button
          key={act.id}
          type="button"
          onClick={act.onClick}
          className="group flex flex-col items-center justify-center gap-1.5 cursor-pointer select-none relative"
        >
          <div
            className={`relative rounded-full bg-[#162336] border border-[#223552]/75 text-[#3b82f6] flex items-center justify-center group-hover:bg-[#1c2e48] group-hover:border-[#3b82f6]/50 group-active:scale-95 transition-all ${
              isMobileMode ? "w-11 h-11" : "w-12 h-12"
            }`}
          >
            {act.icon}
            {act.locked && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center border border-[#121417]">
                <Lock className="w-2.5 h-2.5" />
              </span>
            )}
          </div>
          <span
            className={`font-medium text-slate-200 text-center leading-tight whitespace-nowrap ${
              isMobileMode ? "text-[10.5px]" : "text-xs"
            }`}
          >
            {act.label}
          </span>
        </button>
      ))}
    </div>
  );

  /* Active Waiting Orders Renderer (shared on Home & Orders->Active) */
  const renderWaitingOrderCard = (order: ActiveSmsOrder) => (
    <div
      key={order.id}
      className="bg-[#181b20] border border-[#2d3646] rounded-2xl px-3 py-2.5 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm shrink-0">{order.countryFlag}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
              <span>{order.serviceName}</span>
              {order.grantedByAdmin ? (
                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">
                  Priority Access
                </span>
              ) : (
                <span className="text-[9px] font-bold text-slate-400 uppercase">{order.pool}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleCopy(order.phoneNumber, order.id)}
              className="text-[11px] font-mono font-semibold text-[#3b82f6] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{order.phoneNumber}</span>
              {copiedId === order.id ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 opacity-80" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-mono text-slate-400 tabular-nums flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatCountdown(order.expiresAt)}
          </span>
          {order.status === "waiting" ? (
            <button
              type="button"
              onClick={() => handleArchiveOrder(order.id, true)}
              title="Cancel Order"
              className="px-2 h-6 rounded-lg bg-[#2a1f24] hover:bg-[#3a252c] text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>{order.grantedByAdmin ? "Cancel" : "Refund"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleArchiveOrder(order.id, false)}
              title="Mark Completed"
              className="px-2 h-6 rounded-lg bg-[#152d25] hover:bg-[#193b30] text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              <span>Done</span>
            </button>
          )}
        </div>
      </div>

      {order.status === "received" && order.otpCode ? (
        <div className="bg-[#111926] border border-[#2563eb]/40 rounded-xl px-2.5 py-1.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-blue-200">
              Code #{order.smsCount || 1}:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRequestAnotherSms(order.id, order.serviceName)}
                className="text-[10px] font-bold text-[#3b82f6] hover:text-blue-300 cursor-pointer"
              >
                + Next SMS
              </button>
              <button
                type="button"
                onClick={() => handleCopy(order.otpCode!, `${order.id}-otp`)}
                className="inline-flex items-center gap-1 font-mono text-sm font-extrabold text-emerald-400 tracking-wider cursor-pointer"
              >
                <span>{order.otpCode}</span>
                {copiedId === `${order.id}-otp` ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
            </div>
          </div>
          {order.smsBody && (
            <div className="text-[10px] text-slate-400 truncate">{order.smsBody}</div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 bg-[#13161b] rounded-xl px-2.5 py-1">
          <span className="text-[10.5px] text-amber-300/90 flex items-center gap-1.5">
            <RefreshCw className="w-3 h-3 animate-spin" />
            Listening for incoming SMS...
          </span>
          <button
            type="button"
            onClick={() => deliverOtpToOrder(order.id, order.serviceName)}
            className="text-[10px] font-bold text-[#3b82f6] hover:text-blue-300 cursor-pointer shrink-0"
          >
            Check SMS
          </button>
        </div>
      )}
    </div>
  );

  const renderNumberOrderCard = (ord: SmsNumberOrder) => {
    const matchedService =
      SMS_SERVICES_CATALOG.find((s) => s.id === ord.serviceId) || SMS_SERVICES_CATALOG[0];
    if (ord.status === "pending") {
      return (
        <div
          key={ord.id}
          className="bg-[#181b20] border border-amber-500/35 rounded-2xl px-3 py-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">{ord.countryFlag}</span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                  <span>{ord.serviceName}</span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase">{ord.pool}</span>
                </div>
                <div className="text-[10.5px] text-slate-400">
                  {ord.countryName} • ${ord.price.toFixed(2)} • {formatShortDate(Date.parse(ord.createdAt) || Date.now())}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[9.5px] font-extrabold text-amber-300 uppercase shrink-0 inline-flex items-center gap-1">
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
              <span>Processing</span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#13161b] rounded-xl px-2.5 py-1.5 text-[10.5px] text-amber-300/90">
            <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
            <span>Payment Processing — Live in Admin Panel. Number &amp; OTP appear here upon approval.</span>
          </div>
        </div>
      );
    }

    if (ord.status === "approved" || ord.status === "completed") {
      return (
        <div
          key={ord.id}
          className="bg-[#181b20] border border-emerald-500/40 rounded-2xl px-3 py-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm shrink-0">{ord.countryFlag}</span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                  <span>{ord.serviceName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-extrabold uppercase">
                    {ord.status === "approved" ? "Delivered" : "Completed"}
                  </span>
                </div>
                {ord.phoneNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy(ord.phoneNumber!, `${ord.id}-num`)}
                    className="text-[11px] font-mono font-semibold text-[#3b82f6] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>{ord.phoneNumber}</span>
                    {copiedId === `${ord.id}-num` ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-80" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {ord.otpCode && (
                <button
                  type="button"
                  onClick={() => handleCopy(ord.otpCode!, `${ord.id}-otp`)}
                  className="px-2 py-1 rounded-lg bg-[#162742] border border-[#3b82f6]/40 text-xs font-mono font-extrabold text-emerald-400 flex items-center gap-1 cursor-pointer"
                >
                  <span>{ord.otpCode}</span>
                  {copiedId === `${ord.id}-otp` ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3 text-blue-300" />
                  )}
                </button>
              )}
              <button
                type="button"
                title="Buy Again"
                onClick={() => handleBuyNumber(matchedService, ord.countryCode)}
                className="w-7 h-7 rounded-lg bg-[#222731] hover:bg-[#1d4ed8] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Delete Order"
                onClick={() => handleDeleteHistoryOrder(ord.id)}
                className="w-7 h-7 rounded-lg bg-[#2a1f24] hover:bg-rose-600 text-rose-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {ord.smsBody && (
            <div className="bg-[#111926] border border-[#2563eb]/35 rounded-xl px-2.5 py-1 text-[10px] text-slate-300 truncate">
              {ord.smsBody}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={ord.id}
        className="bg-[#181b20] border border-[#2a2e36] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base shrink-0">{ord.countryFlag}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{ord.serviceName}</div>
            <div className="text-[10.5px] font-mono text-slate-400 truncate">
              ${ord.price.toFixed(2)} • {formatShortDate(Date.parse(ord.createdAt) || Date.now())}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-lg bg-rose-950/60 border border-rose-500/30 text-[10px] font-bold text-rose-300 uppercase">
            {ord.status === "declined" ? "Payment Failed (Refunded)" : "Refunded"}
          </span>
          <button
            type="button"
            title="Delete Order"
            onClick={() => handleDeleteHistoryOrder(ord.id)}
            className="w-7 h-7 rounded-lg bg-[#2a1f24] hover:bg-rose-600 text-rose-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  /* Waiting for SMS Card */
  const activeWaitingTotal =
    state.waitingOrders.length + pendingNumberOrders.length + approvedNumberOrders.length;
  const WaitingSmsSection = (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h3 className={`font-bold text-white tracking-tight ${isMobileMode ? "text-[13.5px]" : "text-[15px]"}`}>
          Waiting for SMS
        </h3>
        {activeWaitingTotal > 0 && (
          <button
            type="button"
            onClick={() => {
              setOrdersFilter(
                state.waitingOrders.length + pendingNumberOrders.length > 0 ? "active" : "all"
              );
              setActiveTab("orders");
            }}
            className="text-[10.5px] font-bold text-[#3b82f6] hover:underline tabular-nums cursor-pointer"
          >
            {activeWaitingTotal} item{activeWaitingTotal > 1 ? "s" : ""} • View all
          </button>
        )}
      </div>

      {activeWaitingTotal === 0 ? (
        <div
          onClick={() => setActiveTab("buy")}
          className={`bg-[#181b20] border border-[#2a2e36] hover:border-[#374151] rounded-2xl flex items-center gap-3 cursor-pointer transition-colors ${
            isMobileMode ? "px-3.5 py-2.5" : "px-4 py-4"
          }`}
        >
          <div className="text-slate-400/90 shrink-0">
            <MessageCheckIcon className={isMobileMode ? "w-5 h-5" : "w-6 h-6"} />
          </div>
          <div className="min-w-0">
            <div className={`font-bold text-white leading-tight ${isMobileMode ? "text-[12.5px]" : "text-[13.5px]"}`}>
              No numbers waiting
            </div>
            <div className={`text-slate-400 leading-snug mt-0.5 ${isMobileMode ? "text-[11px]" : "text-xs"}`}>
              Buy a number and your code shows up here.
            </div>
          </div>
        </div>
      ) : (
        <div className={`space-y-1.5 overflow-y-auto pr-0.5 ${isMobileMode ? "max-h-[115px]" : "max-h-[165px]"}`}>
          {pendingNumberOrders.map(renderNumberOrderCard)}
          {approvedNumberOrders.slice(0, 3).map(renderNumberOrderCard)}
          {state.waitingOrders.map(renderWaitingOrderCard)}
        </div>
      )}
    </div>
  );

  /* News Card */
  const primaryArticle = SMS_NEWS_ARTICLES[0];
  const NewsSection = (
    <div className="space-y-1.5">
      <h3 className={`font-bold text-white tracking-tight ${isMobileMode ? "text-[13.5px]" : "text-[15px]"}`}>
        News
      </h3>
      <div
        onClick={() => {
          setNewsIndex(0);
          setShowNewsModal(true);
        }}
        className={`bg-[#181b20] border border-[#2a2e36] hover:border-[#374151] rounded-2xl flex flex-col justify-between cursor-pointer transition-colors ${
          isMobileMode ? "px-3.5 py-2.5 gap-1.5" : "px-4 py-3.5 gap-2.5"
        }`}
      >
        <div className="space-y-1">
          <div className={`font-bold text-white leading-snug ${isMobileMode ? "text-[12.5px]" : "text-[13.5px]"}`}>
            {primaryArticle.title}
          </div>
          <p
            className={`text-slate-400 leading-relaxed ${
              isMobileMode ? "text-[11px] line-clamp-2" : "text-xs"
            }`}
          >
            {primaryArticle.summary}
          </p>
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[11px] text-slate-400">{primaryArticle.date}</span>
          <span className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#3b82f6]">
            <span>Read more</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </div>
  );

  const currentArticle = SMS_NEWS_ARTICLES[newsIndex] || SMS_NEWS_ARTICLES[0];

  /* Shared 200-Country & Service (100 Dating Apps + 50 US Banking Apps) Dropdown Bar */
  const CountryServiceDropdownBar = (
    <div className={`grid gap-2 shrink-0 relative z-30 ${isMobileMode ? "grid-cols-1" : "grid-cols-2"}`}>
      {/* Country Dropdown Menu (200 Countries) */}
      <div ref={countryDropdownRef} className="relative">
        <button
          type="button"
          onClick={() => {
            setIsServiceDropdownOpen(false);
            setIsCountryDropdownOpen((prev) => !prev);
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
            isCountryDropdownOpen
              ? "bg-[#1a2436] border-[#3b82f6] ring-1 ring-[#3b82f6]/40"
              : "bg-[#181b20] border-[#2a2e36] hover:border-slate-500"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base leading-none shrink-0">{selectedCountry.flag}</span>
            <div className="min-w-0">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Globe className="w-2.5 h-2.5 text-[#3b82f6]" />
                <span>Country • {SMS_COUNTRIES_CATALOG.length}</span>
              </div>
              <div className="text-xs font-extrabold text-white truncate">
                {selectedCountry.name}{" "}
                <span className="text-slate-400 font-semibold">({selectedCountry.dial})</span>
              </div>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              isCountryDropdownOpen ? "rotate-180 text-[#3b82f6]" : ""
            }`}
          />
        </button>

        {isCountryDropdownOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[#151820] border border-[#2f3b52] rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-2 border-b border-[#252b38] bg-[#12151c] space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  autoFocus
                  value={countryDropdownSearch}
                  onChange={(e) => setCountryDropdownSearch(e.target.value)}
                  placeholder="Search 200 countries or +dial..."
                  className="w-full bg-[#1a1f29] border border-[#2c3444] rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3b82f6]"
                />
                {countryDropdownSearch && (
                  <button
                    type="button"
                    onClick={() => setCountryDropdownSearch("")}
                    className="absolute right-2 top-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between px-1 text-[10px] font-semibold text-slate-400 tabular-nums">
                <span>
                  Showing {dropdownFilteredCountries.length} of {SMS_COUNTRIES_CATALOG.length} countries
                </span>
                <span>Selected: {selectedCountry.code}</span>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-[#202633]">
              {dropdownFilteredCountries.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400">
                  No country found for &ldquo;{countryDropdownSearch}&rdquo;
                </div>
              ) : (
                dropdownFilteredCountries.map((c) => {
                  const isSel = c.code === selectedCountryCode;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setSelectedCountryCode(c.code);
                        setIsCountryDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isSel
                          ? "bg-[#192c4d] text-white"
                          : "hover:bg-[#1c212c] text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base leading-none shrink-0">{c.flag}</span>
                        <span className="text-xs font-bold truncate">{c.name}</span>
                        <span className="text-[10.5px] font-mono text-slate-400 shrink-0">
                          {c.dial}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                          {c.multiplier.toFixed(2)}x
                        </span>
                        {isSel && <Check className="w-3.5 h-3.5 text-[#3b82f6]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Service Dropdown Button + Menu (100 Dating Apps + 50 US Banking + Popular) */}
      <div ref={serviceDropdownRef} className="relative">
        <button
          type="button"
          onClick={() => {
            setIsCountryDropdownOpen(false);
            setIsServiceDropdownOpen((prev) => !prev);
          }}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
            isServiceDropdownOpen
              ? "bg-[#1a2436] border-[#3b82f6] ring-1 ring-[#3b82f6]/40"
              : "bg-[#181b20] border-[#2a2e36] hover:border-slate-500"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                selectedService.category === "dating"
                  ? "bg-pink-500/15 text-pink-400"
                  : selectedService.category === "banking"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-blue-500/15 text-[#3b82f6]"
              }`}
            >
              {selectedService.category === "dating" ? (
                <Heart className="w-3.5 h-3.5" />
              ) : selectedService.category === "banking" ? (
                <Landmark className="w-3.5 h-3.5" />
              ) : (
                <MessageSquareText className="w-3.5 h-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <span>Service</span>
                <span
                  className={`px-1 py-0.2 rounded text-[8.5px] font-extrabold ${
                    selectedService.category === "dating"
                      ? "bg-pink-500/20 text-pink-300"
                      : selectedService.category === "banking"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-blue-500/20 text-blue-300"
                  }`}
                >
                  {selectedService.category === "dating"
                    ? "Dating"
                    : selectedService.category === "banking"
                      ? "US Bank"
                      : "Popular"}
                </span>
              </div>
              <div className="text-xs font-extrabold text-white truncate">
                {selectedService.name}{" "}
                <span className="text-[#3b82f6] font-bold tabular-nums">
                  (${computedPrice.toFixed(2)})
                </span>
              </div>
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
              isServiceDropdownOpen ? "rotate-180 text-[#3b82f6]" : ""
            }`}
          />
        </button>

        {isServiceDropdownOpen && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-[#151820] border border-[#2f3b52] rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-2 border-b border-[#252b38] bg-[#12151c] space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  autoFocus
                  value={serviceDropdownSearch}
                  onChange={(e) => setServiceDropdownSearch(e.target.value)}
                  placeholder="Search Tinder, Bumble, Badoo, US Bank, Cash App..."
                  className="w-full bg-[#1a1f29] border border-[#2c3444] rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3b82f6]"
                />
                {serviceDropdownSearch && (
                  <button
                    type="button"
                    onClick={() => setServiceDropdownSearch("")}
                    className="absolute right-2 top-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
                {(
                  [
                    { id: "all", label: `All (${serviceCounts.all})` },
                    { id: "dating", label: `Dating (${serviceCounts.dating})` },
                    { id: "banking", label: `US Bank (${serviceCounts.banking})` },
                    { id: "popular", label: `Popular (${serviceCounts.popular})` }
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setServiceCategoryFilter(cat.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      serviceCategoryFilter === cat.id
                        ? "bg-[#2563eb] text-white"
                        : "bg-[#1c212c] text-slate-300 hover:text-white"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-[#202633]">
              {dropdownFilteredServices.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400">
                  No service found for &ldquo;{serviceDropdownSearch}&rdquo;
                </div>
              ) : (
                dropdownFilteredServices.map((srv) => {
                  const isSel = srv.id === selectedServiceId;
                  const price = Math.max(
                    5.25,
                    srv.price * selectedCountry.multiplier * poolMultiplier
                  ).toFixed(2);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(srv.id);
                        setIsServiceDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        isSel
                          ? "bg-[#192c4d] text-white"
                          : "hover:bg-[#1c212c] text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold truncate">{srv.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-extrabold shrink-0 ${
                            srv.category === "dating"
                              ? "bg-pink-500/15 text-pink-300"
                              : srv.category === "banking"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-blue-500/15 text-blue-300"
                          }`}
                        >
                          {srv.tag}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="text-[10px] text-emerald-400 font-bold">
                          {srv.successRate}%
                        </span>
                        <span className="text-xs font-extrabold text-[#3b82f6]">
                          ${price}
                        </span>
                        {isSel && <Check className="w-3.5 h-3.5 text-[#3b82f6]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const latestRechargeReq = rechargeRequests[0] || null;
  const matchedTopUpPlan =
    SMS_TOPUP_PLANS.find((p) => p.amountUsd === parsedDepositAmount) || null;
  const formattedPayDate = (
    latestRechargeReq ? new Date(latestRechargeReq.createdAt) : new Date()
  ).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });

  if (!smsCurrentUser) {
    const headerTitle =
      smsAuthTab === "gmail"
        ? smsGmailSubMode === "signup"
          ? "Create Your Account"
          : "Sign In to Your Account"
        : smsAuthTab === "phone"
          ? "Phone Number Sign Up / In"
          : "Biometric Verification";

    const headerSubtitle =
      smsAuthTab === "gmail"
        ? smsGmailSubMode === "signup"
          ? "SMS Hub Sign Up"
          : "Gmail & Password"
        : smsAuthTab === "phone"
          ? "OTP Verification"
          : "Face & Fingerprint";

    const googleGIcon = (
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
    );

    return (
      <div
        className={`relative flex-1 w-full h-full min-h-full overflow-hidden flex flex-col items-center justify-center select-none ${
          isMobileMode ? "px-2.5 py-3" : "px-3 py-5 sm:px-4 sm:py-8"
        }`}
        style={{
          background:
            "radial-gradient(circle at 26% 50%, rgba(20, 92, 152, 0.44) 0%, rgba(7, 23, 38, 0) 48%), radial-gradient(circle at 76% 62%, rgba(16, 145, 134, 0.30) 0%, rgba(6, 20, 34, 0) 50%), linear-gradient(135deg, #05111c 0%, #071929 50%, #092233 100%)"
        }}
      >
        {toastMsg && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[95] bg-[#1e293b] border border-[#3b82f6]/50 text-white text-[11px] font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-in fade-in duration-150 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Ambient Tech Grid Overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(rgba(56, 189, 248, 0.26) 1.2px, transparent 1.2px)",
            backgroundSize: "32px 32px",
            animation: "kyc-grid-drift 10s linear infinite"
          }}
        />

        {/* Breathing SMS Signal Aurora Glow Orbs */}
        <div
          className="pointer-events-none absolute -left-16 top-1/4 w-[380px] h-[380px] rounded-full bg-[#2563eb]/18 blur-3xl"
          style={{ animation: "kyc-pulse-glow 6s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute -right-16 bottom-1/4 w-[380px] h-[380px] rounded-full bg-[#0ea5e9]/18 blur-3xl"
          style={{ animation: "kyc-pulse-glow 7.5s ease-in-out infinite reverse" }}
        />
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 w-[340px] h-[220px] rounded-full bg-[#10b981]/12 blur-3xl"
          style={{ animation: "kyc-pulse-glow 8.5s ease-in-out infinite" }}
        />

        {/* Subtle Floating SMS Speech Bubbles & SIM Cards across Mobile & Desktop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute top-6 left-5 sm:top-10 sm:left-10 opacity-30"
            style={{ animation: "kyc-float-a 5.5s ease-in-out infinite" }}
          >
            <svg width="60" height="48" viewBox="0 0 64 52" fill="none" aria-hidden="true">
              <rect x="4" y="6" width="56" height="34" rx="10" fill="#0d1b2d" stroke="#38bdf8" strokeWidth="1.8" />
              <path d="M16 40L12 49L26 40" fill="#0d1b2d" stroke="#38bdf8" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="22" cy="23" r="3" fill="#38bdf8" />
              <circle cx="32" cy="23" r="3" fill="#60a5fa" />
              <circle cx="42" cy="23" r="3" fill="#34d399" />
            </svg>
          </div>
          <div
            className="absolute bottom-7 right-6 sm:bottom-10 sm:right-10 opacity-30"
            style={{ animation: "kyc-float-b 6.2s ease-in-out infinite" }}
          >
            <svg width="50" height="58" viewBox="0 0 52 60" fill="none" aria-hidden="true">
              <path d="M12 4H35L44 13V52C44 54.2 42.2 56 40 56H12C9.8 56 8 54.2 8 52V8C8 5.8 9.8 4 12 4Z" fill="#0d1b2d" stroke="#34d399" strokeWidth="1.8" />
              <rect x="15" y="25" width="22" height="20" rx="3" stroke="#38bdf8" strokeWidth="1.6" />
              <path d="M22 25V45M30 25V45M15 35H37" stroke="#38bdf8" strokeWidth="1.4" />
            </svg>
          </div>
        </div>

        {/* Desktop Background SMS Animations */}
        {!isMobileMode && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            {/* LEFT BACKGROUND ANIMATION: Orbiting SIM & Instant SMS OTP Core */}
            <div
              className="hidden md:flex items-center justify-center absolute left-1/2 -translate-x-[365px] top-1/2 -translate-y-1/2 w-[340px] h-[340px]"
              style={{ animation: "kyc-float-a 6.5s ease-in-out infinite" }}
            >
              <svg
                viewBox="0 0 360 360"
                className="w-full h-full drop-shadow-[0_0_45px_rgba(37,99,235,0.36)]"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="smsHubLeftGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="45%" stopColor="#3b82f6" stopOpacity="0.24" />
                    <stop offset="75%" stopColor="#0ea5e9" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="smsHubCardBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#162840" stopOpacity="0.96" />
                    <stop offset="100%" stopColor="#091524" stopOpacity="0.98" />
                  </linearGradient>
                </defs>

                {/* Breathing Outer Halo */}
                <circle
                  cx="180"
                  cy="180"
                  r="172"
                  fill="url(#smsHubLeftGlow)"
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-pulse-glow 4.8s ease-in-out infinite"
                  }}
                />

                {/* Rotating Carrier Signal Ring */}
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-spin-slow 24s linear infinite"
                  }}
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="142"
                    stroke="rgba(59,130,246,0.36)"
                    strokeWidth="1.6"
                    strokeDasharray="12 8"
                  />
                  <circle cx="180" cy="38" r="6" fill="#38bdf8" />
                  <circle cx="322" cy="180" r="5" fill="#3b82f6" />
                  <circle cx="180" cy="322" r="5.5" fill="#10b981" />
                  <circle cx="38" cy="180" r="5" fill="#60a5fa" />
                </g>

                {/* Counter-rotating Inner OTP Ring + Orbiting SMS & SIM Nodes */}
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-spin-reverse 16s linear infinite"
                  }}
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="112"
                    stroke="rgba(16,185,129,0.32)"
                    strokeWidth="1.4"
                    strokeDasharray="6 6"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="94"
                    fill="#081322"
                    fillOpacity="0.72"
                    stroke="rgba(56,189,248,0.28)"
                    strokeWidth="1.4"
                  />
                  {/* Orbiting Mini SMS Bubble Badge */}
                  <g transform="translate(274, 108)">
                    <rect x="-18" y="-12" width="36" height="24" rx="6" fill="#0f2036" stroke="#38bdf8" strokeWidth="1.5" />
                    <text x="0" y="3.5" textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontWeight="800">
                      SMS
                    </text>
                  </g>
                  {/* Orbiting OTP Badge */}
                  <g transform="translate(86, 250)">
                    <circle r="15" fill="#0f2036" stroke="#10b981" strokeWidth="1.5" />
                    <text x="0" y="4" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="800">
                      OTP
                    </text>
                  </g>
                </g>

                {/* Breathing Center SMS Bubble + Cellular Bars Emblem */}
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-iris-breathe 4.2s ease-in-out infinite"
                  }}
                >
                  <rect
                    x="114"
                    y="128"
                    width="132"
                    height="92"
                    rx="20"
                    fill="url(#smsHubCardBg)"
                    stroke="rgba(125,211,252,0.55)"
                    strokeWidth="2"
                  />
                  <path
                    d="M142 220L128 238L162 220"
                    fill="#0c1a2d"
                    stroke="rgba(125,211,252,0.55)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  {/* Typing / Incoming OTP Dots + Signal Bars */}
                  <rect x="134" y="148" width="12" height="16" rx="3" fill="#3b82f6" />
                  <rect x="151" y="140" width="12" height="24" rx="3" fill="#38bdf8" />
                  <rect x="168" y="132" width="12" height="32" rx="3" fill="#10b981" />
                  <text
                    x="212"
                    y="162"
                    textAnchor="middle"
                    fill="#e0f2fe"
                    fontSize="16"
                    fontWeight="800"
                    letterSpacing="1"
                  >
                    OTP
                  </text>
                  <rect x="134" y="182" width="92" height="22" rx="7" fill="#081322" stroke="#2563eb" strokeWidth="1.2" />
                  <text
                    x="180"
                    y="197"
                    textAnchor="middle"
                    fill="#34d399"
                    fontSize="12"
                    fontFamily="monospace"
                    fontWeight="800"
                    letterSpacing="2"
                  >
                    849-201
                  </text>
                  {/* Verified Badge */}
                  <circle cx="240" cy="132" r="14" fill="#10b981" stroke="#081322" strokeWidth="2.5" />
                  <path
                    d="M234 132L238.2 136.2L246.5 127.5"
                    stroke="#ffffff"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
            </div>

            {/* RIGHT BACKGROUND ANIMATION: SMS Verification Shield + Live OTP Scan Beam */}
            <div
              className="hidden md:flex items-center justify-center absolute left-1/2 translate-x-[15px] top-1/2 -translate-y-1/2 w-[355px] h-[340px]"
              style={{ animation: "kyc-float-b 7s ease-in-out infinite" }}
            >
              <svg viewBox="0 0 380 360" className="w-full h-full" fill="none" aria-hidden="true">
                <defs>
                  <path id="smsHubArcPath" d="M 90,165 A 90,90 0 0,1 270,165" />
                  <radialGradient id="smsHubRightGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.26" />
                    <stop offset="68%" stopColor="#10b981" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="smsHubScanBeam" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                    <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id="smsHubShieldClip">
                    <path d="M-46 -38 L0 -58 L46 -38 V10 C46 40 24 62 0 72 C-24 62 -46 40 -46 10 Z" />
                  </clipPath>
                </defs>

                <circle
                  cx="180"
                  cy="180"
                  r="165"
                  fill="url(#smsHubRightGlow)"
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-pulse-glow 5s ease-in-out infinite"
                  }}
                />
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-spin-slow 26s linear infinite"
                  }}
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="134"
                    stroke="rgba(125, 211, 252, 0.24)"
                    strokeWidth="1.2"
                    strokeDasharray="18 10"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="122"
                    stroke="rgba(59, 130, 246, 0.30)"
                    strokeWidth="1.4"
                    strokeDasharray="6 5"
                  />
                </g>
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-spin-reverse 19s linear infinite"
                  }}
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="106"
                    stroke="rgba(16, 185, 129, 0.30)"
                    strokeWidth="1.2"
                    strokeDasharray="10 6"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="80"
                    stroke="rgba(125, 211, 252, 0.38)"
                    strokeWidth="1.6"
                    strokeDasharray="3 4"
                  />
                </g>
                <text
                  fill="rgba(125, 211, 252, 0.55)"
                  fontSize="14.5"
                  fontWeight="700"
                  letterSpacing="2.5"
                >
                  <textPath href="#smsHubArcPath" startOffset="50%" textAnchor="middle">
                    SMS VERIFIED
                  </textPath>
                </text>

                {/* Outbound Encrypted SMS Carrier Lines */}
                <line
                  x1="276"
                  y1="158"
                  x2="352"
                  y2="158"
                  stroke="rgba(125, 211, 252, 0.3)"
                  strokeWidth="1.2"
                />
                <line
                  x1="276"
                  y1="184"
                  x2="342"
                  y2="184"
                  stroke="rgba(16, 185, 129, 0.3)"
                  strokeWidth="1.2"
                />
                <g
                  style={{
                    transformOrigin: "346px 142px",
                    animation: "kyc-float-a 4s ease-in-out infinite"
                  }}
                >
                  <rect x="322" y="124" width="44" height="28" rx="6" fill="#0d1d31" stroke="#38bdf8" strokeWidth="1.4" />
                  <text x="344" y="142" textAnchor="middle" fill="#34d399" fontSize="10" fontWeight="800">
                    OTP
                  </text>
                </g>
                <text
                  x="312"
                  y="232"
                  fill="rgba(125, 211, 252, 0.44)"
                  fontSize="13"
                  fontWeight="600"
                  letterSpacing="2"
                >
                  {"<<<<"}
                </text>

                {/* Center SMS Security Shield with SIM/Bubble Emblem & Live Scan Beam */}
                <g transform="translate(180, 182)">
                  <path
                    d="M-46 -38 L0 -58 L46 -38 V10 C46 40 24 62 0 72 C-24 62 -46 40 -46 10 Z"
                    fill="rgba(14, 116, 144, 0.22)"
                    stroke="rgba(125, 211, 252, 0.54)"
                    strokeWidth="2.4"
                  />
                  <g clipPath="url(#smsHubShieldClip)">
                    <rect
                      x="-48"
                      y="-3"
                      width="96"
                      height="6"
                      fill="url(#smsHubScanBeam)"
                      style={{ animation: "kyc-scan-sweep 3.2s ease-in-out infinite" }}
                    />
                  </g>
                  {/* Mini SMS Speech Bubble Inside Shield */}
                  <rect
                    x="-24"
                    y="-18"
                    width="48"
                    height="32"
                    rx="8"
                    fill="#091524"
                    stroke="rgba(125, 211, 252, 0.65)"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M-11 0 L-3 8 L13 -8"
                    stroke="#34d399"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="0"
                    y="38"
                    textAnchor="middle"
                    fill="rgba(186, 230, 253, 0.78)"
                    fontSize="12"
                    fontWeight="700"
                    letterSpacing="1.6"
                  >
                    SMS HUB
                  </text>
                </g>
              </svg>
            </div>
          </div>
        )}

        {/* Centered Foreground Content: ONLY the Sign In to Your Account Popup */}
        <div className="relative z-10 w-full flex flex-col items-center justify-center">
          <div
            className={`relative z-10 w-full max-w-[435px] bg-[#0c1926]/86 backdrop-blur-md rounded-xl border border-slate-200/15 shadow-[0_24px_65px_rgba(0,0,0,0.68)] select-text ${
              isMobileMode ? "px-3.5 py-3" : "px-4 py-3.5 sm:px-8 sm:py-7"
            }`}
          >
            {/* Card Header Row */}
            <div className={`flex items-center justify-between gap-2 ${isMobileMode ? "mb-2" : "mb-2.5 sm:mb-3.5"}`}>
              <h2 className={`${isMobileMode ? "text-[14.5px]" : "text-[15.5px] sm:text-[18px]"} font-semibold text-white tracking-tight`}>
                {headerTitle}
              </h2>
              <span className="text-[11px] sm:text-[12px] font-medium text-slate-300 tracking-normal whitespace-nowrap shrink-0">
                {headerSubtitle}
              </span>
            </div>

            {/* 3-Method Auth Switcher: Gmail | Phone | Biometric */}
            <div
              className={`grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#08131f]/90 border border-slate-700/60 ${
                isMobileMode ? "mb-2.5" : "mb-3 sm:mb-4"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  stopSmsBiometricCam();
                  setSmsAuthTab("gmail");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  smsAuthTab === "gmail"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Gmail</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSmsBiometricCam();
                  setSmsAuthTab("phone");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  smsAuthTab === "phone"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>Phone</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSmsBiometricCam();
                  setSmsAuthTab("biometric");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  smsAuthTab === "biometric"
                    ? "bg-[#1465c0] text-white shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <ScanFace className="w-3.5 h-3.5 shrink-0" />
                <span>Biometric</span>
              </button>
            </div>

            {/* Optional Operator Quick Sign-In */}
            {operatorEmail && (
              <button
                type="button"
                onClick={() =>
                  completeSmsAuth({
                    name: normalizedDisplay || operatorEmail.split("@")[0],
                    contact: operatorEmail,
                    method: "gmail"
                  })
                }
                className="w-full mb-2.5 h-[36px] px-3 rounded-[7px] bg-[#132436]/90 hover:bg-[#193047] border border-[#2b6cb0]/60 hover:border-[#38bdf8]/70 text-sky-200 text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span className="truncate">
                  Quick Sign In as {normalizedDisplay || operatorEmail}
                </span>
              </button>
            )}

            {/* TAB 1: GMAIL SIGN IN / SIGN UP */}
            {smsAuthTab === "gmail" && (
              <div className="space-y-2.5">
                <form onSubmit={submitSmsGmailAuth} className="space-y-2 sm:space-y-2.5">
                  {smsGmailSubMode === "signup" && (
                    <div>
                      <label
                        htmlFor="smsGmailName"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        type="text"
                        id="smsGmailName"
                        required
                        value={smsGName}
                        onChange={(e) => setSmsGName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full h-[38px] sm:h-[40px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="smsGmailEmail"
                      className="block text-[12px] sm:text-[12.5px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                    >
                      Gmail Address
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="email"
                        id="smsGmailEmail"
                        required
                        value={smsGEmail}
                        onChange={(e) => setSmsGEmail(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="w-full h-[38px] sm:h-[42px] pl-10 pr-4 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                      <label
                        htmlFor="smsGmailPass"
                        className="text-[12px] sm:text-[12.5px] font-medium text-slate-200"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setSmsGmailSubMode((prev) => (prev === "signin" ? "signup" : "signin"))
                        }
                        className="text-[11px] sm:text-[11.5px] font-medium text-[#2b82d9] hover:text-[#38bdf8] transition-colors cursor-pointer"
                      >
                        {smsGmailSubMode === "signin" ? "Create Account?" : "Already have account?"}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showSmsGPass ? "text" : "password"}
                        id="smsGmailPass"
                        required
                        value={smsGPass}
                        onChange={(e) => setSmsGPass(e.target.value)}
                        placeholder="Password (min 6 chars)"
                        className="w-full h-[38px] sm:h-[42px] pl-4 pr-11 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSmsGPass((prev) => !prev)}
                        aria-label={showSmsGPass ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                      >
                        {showSmsGPass ? (
                          <EyeOff className="w-[17px] h-[17px]" />
                        ) : (
                          <Eye className="w-[17px] h-[17px]" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full h-[38px] sm:h-[42px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] active:bg-[#1158a8] text-white text-[12.5px] sm:text-[13px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
                  >
                    {smsGmailSubMode === "signin" ? "SIGN IN TO SMS HUB" : "SIGN UP WITH GMAIL"}
                  </button>
                </form>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <div className="flex-1 h-px bg-slate-700/70" />
                  <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    or continue with
                  </span>
                  <div className="flex-1 h-px bg-slate-700/70" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSmsDgEmail("");
                    setShowDirectGmailModal(true);
                  }}
                  className="w-full h-[38px] sm:h-[40px] rounded-[7px] bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 text-[12.5px] sm:text-[13px] font-semibold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
                >
                  {googleGIcon}
                  <span>Continue with Gmail</span>
                </button>
              </div>
            )}

            {/* TAB 2: PHONE NUMBER OTP LOGIN */}
            {smsAuthTab === "phone" && (
              <div className="space-y-2.5">
                {smsPhoneStep === "enter" ? (
                  <form onSubmit={submitSmsPhoneSendOtp} className="space-y-2.5">
                    <div>
                      <label
                        htmlFor="smsPhoneName"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Display Name (Optional)
                      </label>
                      <input
                        type="text"
                        id="smsPhoneName"
                        value={smsPName}
                        onChange={(e) => setSmsPName(e.target.value)}
                        placeholder="Your name"
                        className="w-full h-[38px] sm:h-[40px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="smsPhoneInput"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Phone Number (with country code)
                      </label>
                      <div className="grid grid-cols-12 gap-2">
                        <select
                          value={smsPCode}
                          onChange={(e) => setSmsPCode(e.target.value)}
                          className="col-span-4 h-[38px] sm:h-[42px] px-2 rounded-[7px] text-[11.5px] text-white bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none"
                        >
                          <option value="+1">+1 (US)</option>
                          <option value="+44">+44 (UK)</option>
                          <option value="+49">+49 (DE)</option>
                          <option value="+61">+61 (AU)</option>
                          <option value="+33">+33 (FR)</option>
                          <option value="+65">+65 (SG)</option>
                          <option value="+971">+971 (UAE)</option>
                          <option value="+91">+91 (IN)</option>
                          <option value="+880">+880 (BD)</option>
                        </select>
                        <div className="col-span-8 relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                            <Phone className="w-3.5 h-3.5" />
                          </div>
                          <input
                            type="tel"
                            id="smsPhoneInput"
                            required
                            value={smsPNum}
                            onChange={(e) => setSmsPNum(e.target.value)}
                            placeholder="302 555 0194"
                            className="w-full h-[38px] sm:h-[42px] pl-9 pr-3 rounded-[7px] text-[13px] font-mono text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full h-[38px] sm:h-[42px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] text-white text-[12.5px] sm:text-[13px] font-semibold tracking-wider uppercase shadow-[0_6px_18px_rgba(20,101,192,0.38)] transition-all cursor-pointer"
                    >
                      SEND OTP CODE
                    </button>
                  </form>
                ) : (
                  <form onSubmit={submitSmsPhoneVerifyOtp} className="space-y-3">
                    <p className="text-[12px] text-slate-300">
                      Enter the 6-digit SMS code sent to{" "}
                      <span className="font-mono font-semibold text-sky-300">
                        {smsPendingPhoneValue}
                      </span>
                      .
                    </p>
                    <div>
                      <label
                        htmlFor="smsPhoneOtp"
                        className="block text-[12px] font-medium text-slate-200 mb-1"
                      >
                        6-Digit SMS OTP Code
                      </label>
                      <input
                        type="text"
                        id="smsPhoneOtp"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={smsPOtpInput}
                        onChange={(e) => setSmsPOtpInput(e.target.value.replace(/\D/g, ""))}
                        placeholder="000000"
                        className="w-full h-[42px] px-4 rounded-[7px] text-center text-[18px] font-mono tracking-[0.45em] text-white placeholder-slate-500 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-[40px] rounded-[7px] bg-emerald-600 hover:bg-emerald-500 text-white text-[12.5px] sm:text-[13px] font-semibold tracking-wider uppercase shadow-sm transition-all cursor-pointer"
                    >
                      VERIFY &amp; CONTINUE
                    </button>
                    <button
                      type="button"
                      onClick={() => setSmsPhoneStep("enter")}
                      className="w-full flex items-center justify-center gap-1.5 text-[12px] text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Change Phone Number</span>
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-2.5 pt-0.5">
                  <div className="flex-1 h-px bg-slate-700/70" />
                  <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                    or continue with
                  </span>
                  <div className="flex-1 h-px bg-slate-700/70" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSmsDgEmail("");
                    setShowDirectGmailModal(true);
                  }}
                  className="w-full h-[38px] sm:h-[40px] rounded-[7px] bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 text-[12.5px] sm:text-[13px] font-semibold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
                >
                  {googleGIcon}
                  <span>Continue with Gmail</span>
                </button>
              </div>
            )}

            {/* TAB 3: BIOMETRIC LOGIN */}
            {smsAuthTab === "biometric" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={smsBName}
                    onChange={(e) => setSmsBName(e.target.value)}
                    placeholder="Display Name (Optional)"
                    className="h-[36px] px-3 rounded-[7px] text-[12px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={smsBId}
                    onChange={(e) => setSmsBId(e.target.value)}
                    placeholder="Gmail/Phone (Optional)"
                    className="h-[36px] px-3 rounded-[7px] text-[12px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none"
                  />
                </div>
                <div
                  className={`relative mx-auto ${
                    isMobileMode ? "w-28 h-28" : "w-32 h-32"
                  } rounded-full bg-[#08131f] border-2 border-[#38bdf8]/55 flex items-center justify-center overflow-hidden shadow-[0_0_24px_rgba(56,189,248,0.2)]`}
                >
                  <video
                    ref={smsBioVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`${
                      smsBioVideoVisible ? "block" : "hidden"
                    } w-full h-full object-cover scale-x-[-1]`}
                  />
                  {!smsBioVideoVisible && (
                    <div className="flex flex-col items-center gap-1 text-sky-300">
                      <ScanFace className="w-7 h-7" />
                      <span className="text-[10px] font-semibold">Biometric Ready</span>
                    </div>
                  )}
                  {smsBioActive && <div className="face-laser" />}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium">
                    <span className="text-sky-300">{smsBioStatus}</span>
                    <span className="font-mono-tabular text-slate-300">{smsBioPct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#08131f] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1465c0] to-[#38bdf8] transition-all duration-100"
                      style={{ width: `${smsBioPct}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startSmsBiometric("face")}
                    className="h-[38px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] text-white font-semibold text-[12px] tracking-wide uppercase shadow-[0_6px_18px_rgba(20,101,192,0.35)] cursor-pointer transition-all"
                  >
                    Face Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => startSmsBiometric("fingerprint")}
                    className="h-[38px] rounded-[7px] bg-[#132436] hover:bg-[#193047] border border-slate-500/45 hover:border-[#38bdf8]/60 text-slate-100 font-semibold text-[12px] tracking-wide uppercase cursor-pointer transition-all"
                  >
                    Fingerprint
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Card Bar matching Global Gmail Footer */}
            <div className="mt-3 pt-2.5 border-t border-slate-700/50 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">SMS Hub • Instant OTP &amp; SIM Wallet</span>
              <span className="text-sky-300 font-semibold whitespace-nowrap shrink-0">
                Sign in to continue
              </span>
            </div>
          </div>
        </div>

        {/* Direct Gmail Verification Modal */}
        {showDirectGmailModal && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#121c2b] border border-cyan-400/40 rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Verify Google / Gmail Account</h3>
                <button
                  type="button"
                  onClick={() => setShowDirectGmailModal(false)}
                  className="w-7 h-7 rounded-lg bg-[#1a273b] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300">
                Enter your Gmail address to complete verification and open your SMS Wallet ($
                {state.balance.toFixed(2)}).
              </p>
              <form onSubmit={confirmSmsDirectGmailModal} className="space-y-3">
                <input
                  type="email"
                  required
                  value={smsDgEmail}
                  onChange={(e) => setSmsDgEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full bg-[#172335] border border-[#2a3d56] focus:border-cyan-400 focus:outline-none rounded-lg px-3.5 py-2.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#1465c0] hover:bg-[#1976d2] text-white font-bold text-xs cursor-pointer"
                >
                  Verify &amp; Enter SMS Hub
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (showPaymentPage) {
    const reqStatus = latestRechargeReq?.status || null;
    const step2Done = Boolean(latestRechargeReq);
    const step3Active = reqStatus === "pending";
    const step3Done = reqStatus === "approved";
    const isReqDeclined = reqStatus === "declined";
    const step4Done = reqStatus === "approved";
    const effectiveDisplayUsd =
      parsedDepositAmount < SMS_MIN_RECHARGE_USD
        ? SMS_MIN_RECHARGE_USD
        : parsedDepositAmount > SMS_MAX_RECHARGE_USD
          ? SMS_MAX_RECHARGE_USD
          : parsedDepositAmount;

    return (
      <div
        className={`w-full h-full min-h-full flex flex-col select-none ${
          isMobileMode
            ? "bg-[#f4f7fb] text-slate-900 px-3 pt-2 pb-2 justify-between gap-2 overflow-y-auto"
            : "bg-[#f4f7fb] text-slate-900 px-5 py-4 overflow-y-auto"
        }`}
      >
        {toastMsg && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[95] bg-[#1e293b] border border-[#3b82f6]/50 text-white text-[11px] font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-in fade-in duration-150 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {isMobileMode ? (
          <div className="space-y-2">
            {/* Compact Mobile Top Header */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowPaymentPage(false)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>SMS Hub</span>
              </button>
              <div className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[10.5px] font-extrabold text-blue-700 tabular-nums">
                Top-Up ${effectiveDisplayUsd.toFixed(2)} · {activeWallet.shortLabel}
              </div>
              {onOpenPlans ? (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg cursor-pointer"
                >
                  <Crown className="w-3 h-3" />
                  <span>Plans</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSupportModal(true)}
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-600 cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5 text-sky-600" />
                  <span>Help</span>
                </button>
              )}
            </div>

            {/* 3-Step Mobile Tab Switcher matching CryptoGatewayView */}
            <div className="grid grid-cols-3 gap-1 bg-slate-200/80 p-1 rounded-xl">
              {[
                { id: "pay" as const, label: "1. Plan & QR" },
                { id: "submit" as const, label: "2. Submit TXID" },
                { id: "track" as const, label: "3. Track Status" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobilePayStep(tab.id)}
                  className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-extrabold transition-all cursor-pointer ${
                    mobilePayStep === tab.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {mobilePayStep === "pay" && (
              <div className="bg-white rounded-xl border border-slate-200/90 p-2.5 shadow-2xs space-y-2">
                {/* SMS Top-Up Packages ($45 - $100) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold text-slate-800">
                    SMS Credit Packs (${SMS_MIN_RECHARGE_USD}–${SMS_MAX_RECHARGE_USD})
                  </span>
                  <span className="text-[10px] font-bold text-blue-600 tabular-nums">
                    Bal: ${state.balance.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {SMS_TOPUP_PLANS.map((tp) => {
                    const active = parsedDepositAmount === tp.amountUsd;
                    return (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() => {
                          setDepositAmountInput(String(tp.amountUsd));
                          setPaymentFormError("");
                        }}
                        className={`rounded-lg py-1.5 px-1 text-center border cursor-pointer transition-all ${
                          active
                            ? "bg-blue-600 border-blue-600 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-800"
                        }`}
                      >
                        <div className="text-[11px] font-black tabular-nums">${tp.amountUsd}</div>
                        <div
                          className={`text-[8px] font-bold truncate ${
                            active ? "text-blue-100" : "text-slate-500"
                          }`}
                        >
                          {tp.id === "starter-45"
                            ? "Min"
                            : tp.id === "vip-100"
                              ? "Max"
                              : tp.badge}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Amount Input ($45 - $100) directly in Step 1 */}
                <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <label className="text-[10px] font-bold text-slate-700 shrink-0">
                    Custom (${SMS_MIN_RECHARGE_USD}–${SMS_MAX_RECHARGE_USD}):
                  </label>
                  <input
                    type="number"
                    min={SMS_MIN_RECHARGE_USD}
                    max={SMS_MAX_RECHARGE_USD}
                    step="1"
                    value={depositAmountInput}
                    onChange={(e) => {
                      setDepositAmountInput(e.target.value);
                      setPaymentFormError("");
                    }}
                    className="w-24 bg-white border border-slate-300 rounded-md px-2 py-1 text-[11px] font-extrabold text-slate-900 tabular-nums text-right focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* 5 Crypto Wallets matching Software Gateway */}
                <div className="grid grid-cols-5 gap-1">
                  {effectiveWallets.map((item, idx) => {
                    const isActive = item.id === activeWallet.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedWalletIdx(idx)}
                        className={`rounded-lg py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 border cursor-pointer ${
                          isActive ? "bg-sky-50 border-sky-500" : "bg-white border-slate-200"
                        }`}
                      >
                        <CryptoCoinBadge currencyId={item.id} size="sm" />
                        <span className="text-[8.5px] font-extrabold text-slate-800 truncate max-w-full">
                          {item.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Dark Deposit Scanner Box */}
                <div className="bg-[#050608] text-white rounded-xl p-2.5 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold">{activeWallet.depositTitle}</span>
                    <span className="text-slate-300 font-semibold">{activeWallet.network}</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="bg-white p-2 rounded-xl relative inline-flex items-center justify-center">
                      {activeWallet.qrImageUrl ? (
                        <img
                          src={activeWallet.qrImageUrl}
                          alt={`${activeWallet.depositTitle} Scanner`}
                          className="w-[108px] h-[108px] object-contain rounded"
                        />
                      ) : (
                        <>
                          <QRCodeSVG
                            value={activeWallet.address}
                            size={108}
                            level="H"
                            bgColor="#ffffff"
                            fgColor="#111827"
                            includeMargin={false}
                          />
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className="w-6 h-6 rounded-full bg-white p-0.5 shadow-sm flex items-center justify-center">
                              <CryptoCoinBadge currencyId={activeWallet.id} size="sm" />
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="bg-[#181a1f] border border-white/10 rounded-xl p-2 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 text-[10.5px] font-mono text-white truncate">
                      {activeWallet.address}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(activeWallet.address, "sms-pay-addr")}
                      className="px-2.5 py-1 rounded-full bg-[#23262d] border border-white/15 text-[10px] font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedId === "sms-pay-addr" ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedId === "sms-pay-addr" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMobilePayStep("submit")}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white text-xs font-extrabold cursor-pointer"
                >
                  Next: Submit TXID (${effectiveDisplayUsd.toFixed(2)}) &rarr;
                </button>
              </div>
            )}

            {mobilePayStep === "submit" && (
              <form
                onSubmit={handleSubmitDepositRequest}
                className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs space-y-2"
              >
                {paymentFormError && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                    {paymentFormError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                      Amount USD (${SMS_MIN_RECHARGE_USD}–${SMS_MAX_RECHARGE_USD}):
                    </label>
                    <input
                      type="number"
                      min={SMS_MIN_RECHARGE_USD}
                      max={SMS_MAX_RECHARGE_USD}
                      step="1"
                      value={depositAmountInput}
                      onChange={(e) => {
                        setDepositAmountInput(e.target.value);
                        setPaymentFormError("");
                      }}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                      Selected Crypto:
                    </label>
                    <div className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-800 truncate">
                      {activeWallet.shortLabel}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[10.5px] font-bold text-slate-700">
                      Transaction ID (TXID / TRX):
                    </label>
                    <button
                      type="button"
                      onClick={handleFillDemoTxid}
                      className="px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[10px] font-extrabold text-sky-700 cursor-pointer"
                    >
                      Fill Demo TXID
                    </button>
                  </div>
                  <input
                    type="text"
                    value={depositTxHash}
                    onChange={(e) => setDepositTxHash(e.target.value)}
                    placeholder="Enter TXID or click Fill Demo TXID"
                    maxLength={180}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                    Payment Screenshot (Optional):
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={screenshotInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePaymentScreenshotChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => screenshotInputRef.current?.click()}
                      className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-[10.5px] font-semibold text-slate-600 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-slate-400" />
                      <span>{depositScreenshot ? "Screenshot attached" : "Upload screenshot"}</span>
                    </button>
                    {depositScreenshot && (
                      <img
                        src={depositScreenshot}
                        alt="Payment proof"
                        className="w-9 h-9 rounded object-cover border border-slate-300 shrink-0"
                      />
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                    Telegram or Email for Delivery:
                  </label>
                  <input
                    type="text"
                    value={depositDeliveryContact}
                    onChange={(e) => setDepositDeliveryContact(e.target.value)}
                    placeholder="e.g., @user_name or email"
                    maxLength={120}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white text-xs font-extrabold cursor-pointer"
                >
                  Submit Payment Details (${effectiveDisplayUsd.toFixed(2)})
                </button>
              </form>
            )}

            {mobilePayStep === "track" && (
              <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between text-[11px] border-b border-slate-100 pb-2">
                  <span className="font-extrabold text-slate-900">
                    {matchedTopUpPlan ? matchedTopUpPlan.summaryTitle : `SMS Balance Top-Up`}
                  </span>
                  <span className="font-mono font-bold text-blue-600">
                    ${(latestRechargeReq ? latestRechargeReq.amountUsd : effectiveDisplayUsd).toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1 text-center text-[9px] font-bold">
                  <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                    1. Placed
                  </div>
                  <div
                    className={`p-1.5 rounded-lg border ${
                      step2Done
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-400 border-slate-200"
                    }`}
                  >
                    2. TXID
                  </div>
                  <div
                    className={`p-1.5 rounded-lg border ${
                      isReqDeclined
                        ? "bg-red-50 text-red-700 border-red-200"
                        : step3Done
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : step3Active
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-50 text-slate-400 border-slate-200"
                    }`}
                  >
                    {isReqDeclined ? "Payment Failed" : step3Done ? "3. Approved" : step3Active ? "3. Processing" : "3. Processing"}
                  </div>
                  <div
                    className={`p-1.5 rounded-lg border ${
                      step4Done
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-400 border-slate-200"
                    }`}
                  >
                    4. Code & Credit
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-2.5 space-y-1.5 ${
                    isReqDeclined
                      ? "bg-red-50/80 border-red-200"
                      : step4Done
                        ? "bg-emerald-50/70 border-emerald-200"
                        : step3Active
                          ? "bg-amber-50/70 border-amber-200"
                          : "bg-slate-50 border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-900">
                    {step4Done ? (
                      <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : isReqDeclined ? (
                      <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    ) : (
                      <Package className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    )}
                    <span>
                      {isReqDeclined
                        ? "Payment Failed"
                        : step4Done
                          ? "Balance Credited & Activation Code Issued"
                          : step3Active
                            ? "Payment Processing (Live in Admin Panel)"
                            : "Wallet Credit Status (Ready to Pay)"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 leading-snug">
                    {isReqDeclined
                      ? "Payment Failed — Payment was rejected or could not be verified. Please double-check your TXID and submit again."
                      : step4Done
                        ? `+$${latestRechargeReq!.amountUsd.toFixed(2)} credited to your SMS wallet! Current Balance: $${state.balance.toFixed(2)}`
                        : step3Active
                          ? `TXID ${latestRechargeReq!.txid} is Processing — Visible live in Admin Panel. Activation code & +$${latestRechargeReq!.amountUsd.toFixed(2)} credit arrive immediately upon approval.`
                          : `Deposit range is $${SMS_MIN_RECHARGE_USD.toFixed(2)}–$${SMS_MAX_RECHARGE_USD.toFixed(2)}. Send crypto and submit TXID to top up.`}
                  </p>
                  {step4Done && latestRechargeReq?.activationCode && (
                    <div className="mt-1 flex items-center justify-between gap-2 bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5">
                      <div className="min-w-0">
                        <div className="text-[9px] font-extrabold uppercase text-emerald-700">
                          Activation Code
                        </div>
                        <div className="text-[11px] font-mono font-black text-slate-900 truncate">
                          {latestRechargeReq.activationCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(latestRechargeReq.activationCode!, `mob-act-${latestRechargeReq.id}`)
                        }
                        className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedId === `mob-act-${latestRechargeReq.id}` ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copy</span>
                      </button>
                    </div>
                  )}
                </div>

                {rechargeRequests.length > 0 && (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                      Recent Top-Up Requests ({rechargeRequests.length})
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {rechargeRequests.slice(0, 5).map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[10px]"
                        >
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 tabular-nums">
                              +${req.amountUsd.toFixed(2)} • {req.method}
                            </div>
                            <div className="font-mono text-slate-500 truncate">
                              TXID: {req.txid}
                            </div>
                            {req.status === "approved" && req.activationCode && (
                              <div className="font-mono font-bold text-emerald-700 truncate">
                                Code: {req.activationCode}
                              </div>
                            )}
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase shrink-0 ${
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
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowPaymentPage(false)}
                  className="w-full py-2 rounded-xl bg-blue-600 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to SMS Wallet (${state.balance.toFixed(2)})</span>
                </button>

                {onOpenPlans && (
                  <button
                    type="button"
                    onClick={onOpenPlans}
                    className="w-full py-2 rounded-xl bg-slate-900 text-amber-300 border border-amber-400/35 text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Open Software Subscription Plans ($70+)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-5xl w-full mx-auto space-y-3">
            {/* PC Header Row matching CryptoGatewayView */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={() => setShowPaymentPage(false)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to SMS Hub</span>
                </button>
                <h1 className="text-[20px] font-black text-slate-900 tracking-tight leading-tight">
                  SMS Balance &amp; Crypto Payment Gateway
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-900 tabular-nums shadow-2xs">
                  SMS Wallet: <span className="text-blue-600">${state.balance.toFixed(2)}</span>
                </div>
                {onOpenPlans && (
                  <button
                    type="button"
                    onClick={onOpenPlans}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/40 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Software Plans ($70+)</span>
                  </button>
                )}
              </div>
            </div>

            {/* PC 2-Column Crypto Gateway Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
              {/* LEFT COLUMN */}
              <div className="lg:col-span-7 space-y-3">
                {/* 1. SMS Top-Up Plans ($45 - $100) */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-[12.5px] font-extrabold text-slate-900">
                      1. Select SMS Top-Up Plan (${SMS_MIN_RECHARGE_USD.toFixed(2)} – ${SMS_MAX_RECHARGE_USD.toFixed(2)})
                    </div>
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                      Min ${SMS_MIN_RECHARGE_USD} • Max ${SMS_MAX_RECHARGE_USD}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {SMS_TOPUP_PLANS.map((tp) => {
                      const active = parsedDepositAmount === tp.amountUsd;
                      return (
                        <button
                          key={tp.id}
                          type="button"
                          onClick={() => {
                            setDepositAmountInput(String(tp.amountUsd));
                            setPaymentFormError("");
                          }}
                          className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                            active
                              ? "bg-sky-50 border-blue-600 ring-1 ring-blue-300 shadow-xs"
                              : tp.isPopular
                                ? "bg-white border-[#c99b42]/70 hover:bg-amber-50/40"
                                : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] font-extrabold uppercase text-sky-700 truncate">
                              {tp.badge}
                            </span>
                          </div>
                          <div className="text-[17px] font-black text-slate-900 leading-none tabular-nums">
                            ${tp.amountUsd.toFixed(2)}
                          </div>
                          <div className="text-[9.5px] font-bold text-slate-700 leading-tight">
                            {tp.name}
                          </div>
                          <div className="text-[8.5px] text-slate-500 leading-tight">
                            {tp.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="text-[11px] font-bold text-slate-700 shrink-0">
                      Custom Amount (USD):
                    </label>
                    <input
                      type="number"
                      min={SMS_MIN_RECHARGE_USD}
                      max={SMS_MAX_RECHARGE_USD}
                      step="1"
                      value={depositAmountInput}
                      onChange={(e) => {
                        setDepositAmountInput(e.target.value);
                        setPaymentFormError("");
                      }}
                      className="w-32 bg-slate-50 border border-slate-300 focus:border-blue-500 rounded-lg px-2.5 py-1 text-xs font-extrabold text-slate-900 tabular-nums focus:outline-none"
                    />
                    <span className="text-[10.5px] text-slate-500 font-medium">
                      Deposit limit: ${SMS_MIN_RECHARGE_USD.toFixed(2)} – ${SMS_MAX_RECHARGE_USD.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* 2. Currency Selector + Dark Deposit Scanner Card */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
                  <div>
                    <div className="text-[12.5px] font-extrabold text-slate-900 mb-2">
                      2. Select Deposited Currency (Same Software Wallets)
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {effectiveWallets.map((item, idx) => {
                        const isActive = item.id === activeWallet.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedWalletIdx(idx)}
                            className={`rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer ${
                              isActive
                                ? "bg-sky-50 border-sky-500 ring-1 ring-sky-200 shadow-2xs"
                                : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <CryptoCoinBadge currencyId={item.id} size="md" />
                            <span className="text-[9.5px] font-extrabold text-slate-800 leading-tight text-center">
                              {item.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-[12.5px] font-extrabold text-slate-900">
                        3. {activeWallet.depositTitle} ({activeWallet.network})
                      </div>
                      <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Scanner Active</span>
                      </span>
                    </div>

                    <div className="bg-[#050608] text-white rounded-2xl p-4 border border-slate-800 shadow-lg space-y-3.5">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setShowPaymentPage(false)}
                          className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          aria-label="Back to SMS Hub"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div className="flex items-center gap-2">
                          <CryptoCoinBadge currencyId={activeWallet.id} size="sm" />
                          <span className="text-sm font-extrabold tracking-tight text-white">
                            {activeWallet.depositTitle}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-300">
                          <button
                            type="button"
                            onClick={() => setShowSupportModal(true)}
                            className="p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                            aria-label="Deposit help"
                          >
                            <HelpCircle className="w-4 h-4" />
                          </button>
                          <span className="p-1 rounded-lg text-slate-400">
                            <FileText className="w-4 h-4" />
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-1.5 text-xs">
                        <span className="text-slate-400 font-medium">Network:</span>
                        <span className="text-white font-bold inline-flex items-center gap-1">
                          {activeWallet.network}
                          <ChevronDown className="w-3 h-3 text-slate-300" />
                        </span>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className="bg-white p-3.5 rounded-2xl shadow-md relative inline-flex items-center justify-center">
                          {activeWallet.qrImageUrl ? (
                            <img
                              src={activeWallet.qrImageUrl}
                              alt={`${activeWallet.depositTitle} Scanner`}
                              className="w-[156px] h-[156px] object-contain rounded-lg"
                            />
                          ) : (
                            <>
                              <QRCodeSVG
                                value={activeWallet.address}
                                size={156}
                                level="H"
                                bgColor="#ffffff"
                                fgColor="#111827"
                                includeMargin={false}
                              />
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="w-9 h-9 rounded-full bg-white p-1 shadow-sm flex items-center justify-center">
                                  <CryptoCoinBadge currencyId={activeWallet.id} size="md" />
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                        <span className="text-[10.5px] font-semibold text-slate-400 mt-1.5">
                          {activeWallet.qrImageUrl ? "Scan Wallet QR" : "Scan to Pay"}
                        </span>
                      </div>

                      <div className="bg-[#181a1f] border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] text-slate-400 font-medium flex items-center gap-1 mb-0.5">
                            <span>Wallet Address</span>
                            <span className="text-slate-500">&rsaquo;</span>
                          </div>
                          <div className="text-[12px] font-bold text-white font-mono break-all leading-snug select-all">
                            {activeWallet.address}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopy(activeWallet.address, "sms-pay-addr-pc")}
                          aria-label="Copy wallet address"
                          className={`px-3 py-2 rounded-full border flex items-center gap-1.5 text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                            copiedId === "sms-pay-addr-pc"
                              ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                              : "bg-[#23262d] hover:bg-[#2d313b] border-white/15 text-white"
                          }`}
                        >
                          {copiedId === "sms-pay-addr-pc" ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-slate-600 font-medium">
                      <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>
                        Network: <strong className="text-slate-800">{activeWallet.network}</strong>. Only send{" "}
                        {activeWallet.onlySendCoin} to this address.
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Submit Payment Details Form */}
                <form
                  onSubmit={handleSubmitDepositRequest}
                  className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[12.5px] font-extrabold text-slate-900">
                      4. Submit Payment Details
                    </div>
                    <button
                      type="button"
                      onClick={handleFillDemoTxid}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[10.5px] font-extrabold text-sky-700 cursor-pointer transition-colors"
                    >
                      Fill Demo TXID
                    </button>
                  </div>

                  {paymentFormError && (
                    <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                      {paymentFormError}
                    </div>
                  )}

                  {paymentSubmittedBanner && (
                    <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Top-up submitted! Approve it in Admin Panel &rarr; SMS Control to credit wallet.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPaymentPage(false)}
                        className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold shrink-0 cursor-pointer"
                      >
                        SMS Hub
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Enter Transaction ID (TXID / TRX):
                    </label>
                    <input
                      type="text"
                      value={depositTxHash}
                      onChange={(e) => setDepositTxHash(e.target.value)}
                      placeholder="Enter real TXID or click 'Fill Demo TXID' above"
                      maxLength={180}
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Upload Payment Screenshot:
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        ref={screenshotInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePaymentScreenshotChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => screenshotInputRef.current?.click()}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 text-[11px] font-semibold text-slate-600 cursor-pointer transition-colors"
                      >
                        <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>
                          {depositScreenshot
                            ? "Screenshot attached (click to replace)"
                            : "Drag & drop or Click to upload screenshot"}
                        </span>
                      </button>
                      {depositScreenshot && (
                        <img
                          src={depositScreenshot}
                          alt="Payment proof"
                          className="w-12 h-12 rounded-lg object-cover border border-slate-300 shrink-0"
                        />
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Enter Your Telegram/Email for Delivery Info:
                    </label>
                    <input
                      type="text"
                      value={depositDeliveryContact}
                      onChange={(e) => setDepositDeliveryContact(e.target.value)}
                      placeholder="e.g., @user_name or email"
                      maxLength={120}
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#2563eb] to-[#3b82f6] hover:brightness-110 text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer"
                  >
                    Submit Crypto Payment (${effectiveDisplayUsd.toFixed(2)})
                  </button>
                </form>
              </div>

              {/* RIGHT COLUMN */}
              <div className="lg:col-span-5 space-y-3">
                {/* Order Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
                  <div className="text-[13px] font-extrabold text-slate-900">Your Order Summary</div>
                  <div className="text-[10.5px] font-semibold text-slate-500">SMS Pack Selected</div>

                  <div className="rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] px-3 py-2 text-white flex items-center justify-between text-xs font-extrabold shadow-2xs">
                    <span>
                      {matchedTopUpPlan
                        ? matchedTopUpPlan.summaryTitle
                        : `Custom SMS Top-Up ($${effectiveDisplayUsd.toFixed(2)})`}
                    </span>
                    <span>&rarr; ${effectiveDisplayUsd.toFixed(2)}</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] pt-1">
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Deposit limit</span>
                      <span className="font-bold text-slate-800">
                        ${SMS_MIN_RECHARGE_USD.toFixed(2)} – ${SMS_MAX_RECHARGE_USD.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Platform fee</span>
                      <span className="font-bold text-slate-800">$0.00</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Total to Pay</span>
                      <span className="font-extrabold text-slate-900">
                        ${effectiveDisplayUsd.toFixed(2)} {activeWallet.shortLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span className="text-slate-500 font-medium">Date &amp; time</span>
                      <span className="font-semibold text-slate-700">{formattedPayDate}</span>
                    </div>
                  </div>
                </div>

                {/* Main Software Subscription Plans Card */}
                <div
                  className="rounded-2xl p-3.5 text-white border border-sky-400/25 shadow-sm space-y-2.5"
                  style={{
                    background: "linear-gradient(135deg, #07192c 0%, #0b2340 60%, #08182e 100%)"
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold">
                      <Crown className="w-4 h-4 text-amber-400" />
                      <span>Software Subscription Plans</span>
                    </div>
                    <span className="text-[9.5px] font-bold text-sky-300">Crypto Gateway</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SUBSCRIPTION_PLANS.map((sp) => (
                      <div
                        key={sp.id}
                        className="rounded-xl bg-white/10 border border-white/15 p-2 text-center"
                      >
                        <div className="text-[9px] font-bold text-sky-300 truncate">{sp.name}</div>
                        <div className="text-sm font-black text-white mt-0.5">{sp.priceDisplay}</div>
                        <div className="text-[8.5px] text-slate-300">{sp.periodLabel}</div>
                      </div>
                    ))}
                  </div>
                  {onOpenPlans && (
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Software Subscription &amp; License Plans</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* 4-Step Order Tracking & Delivery Status Panel */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
                  <div>
                    <div className="text-[13px] font-extrabold text-slate-900">
                      Order Tracking &amp; Wallet Delivery
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-medium">
                      Live SMS recharge status tracking
                    </div>
                  </div>

                  <div className="space-y-2.5 relative pl-1">
                    <div className="flex items-start gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                      <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold text-slate-500">Step 1</div>
                          <div className="text-[11px] font-extrabold text-emerald-700 uppercase">
                            TOP-UP SELECTED
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-600">
                          ${effectiveDisplayUsd.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          step2Done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {step2Done ? <Check className="w-3 h-3 stroke-[3]" /> : <Clock className="w-3 h-3" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-slate-500">Step 2</div>
                        <div
                          className={`text-[11px] font-extrabold uppercase ${
                            step2Done ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          PAYMENT SUBMITTED
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {latestRechargeReq
                            ? `TXID: ${latestRechargeReq.txid}`
                            : "Awaiting TXID submission"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          isReqDeclined
                            ? "bg-red-500 text-white"
                            : step3Done
                              ? "bg-emerald-500 text-white"
                              : step3Active
                                ? "bg-amber-400 text-white"
                                : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {isReqDeclined ? (
                          <XCircle className="w-3 h-3 stroke-[2.5]" />
                        ) : step3Done ? (
                          <Check className="w-3 h-3 stroke-[3]" />
                        ) : step3Active ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-slate-500">Step 3</div>
                        <div
                          className={`text-[11px] font-extrabold uppercase ${
                            isReqDeclined
                              ? "text-red-600"
                              : step3Done
                                ? "text-emerald-700"
                                : step3Active
                                  ? "text-amber-600"
                                  : "text-slate-400"
                          }`}
                        >
                          {isReqDeclined
                            ? "PAYMENT FAILED"
                            : step3Done
                              ? "VERIFIED & APPROVED"
                              : "PROCESSING"}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {isReqDeclined
                            ? "Payment Failed — Rejected by administrator"
                            : step3Done
                              ? "Approved — Activation Code Issued"
                              : "Payment Processing (Live in Admin Panel)"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          step4Done
                            ? "bg-emerald-500 text-white"
                            : "bg-white border-2 border-slate-300 text-slate-400"
                        }`}
                      >
                        {step4Done && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="text-[10px] font-bold text-slate-500">Step 4</div>
                        <div
                          className={`text-[11px] font-extrabold uppercase ${
                            step4Done ? "text-emerald-700" : "text-slate-700"
                          }`}
                        >
                          BALANCE &amp; ACTIVATION CODE
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {step4Done && latestRechargeReq
                            ? `+$${latestRechargeReq.amountUsd.toFixed(2)} credited to SMS Hub`
                            : isReqDeclined
                              ? "Payment Failed — Submit a valid TXID to retry"
                              : "Visible live in Admin Panel — Instant approval & code delivery"}
                        </div>
                        {step4Done && latestRechargeReq?.activationCode && (
                          <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                            <div className="min-w-0">
                              <div className="text-[9px] font-extrabold uppercase text-emerald-700">
                                Activation Code
                              </div>
                              <div className="text-[11px] font-mono font-black text-slate-900 truncate">
                                {latestRechargeReq.activationCode}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  latestRechargeReq.activationCode!,
                                  `pc-act-${latestRechargeReq.id}`
                                )
                              }
                              className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              {copiedId === `pc-act-${latestRechargeReq.id}` ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>Copy</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Submitted Top-Up Requests Queue for This User */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-slate-800">
                        Submitted Top-Up History ({rechargeRequests.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPaymentPage(false)}
                        className="text-[10.5px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Back to Wallet &rarr;
                      </button>
                    </div>
                    {rechargeRequests.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[10.5px] text-slate-500 font-medium">
                        No top-up requests yet. Pick a plan ($45–$100), click <strong>Fill Demo TXID</strong> (or enter a TXID), and submit!
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                        {rechargeRequests.slice(0, 6).map((req) => (
                          <div
                            key={req.id}
                            className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-[10.5px]"
                          >
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-900 tabular-nums">
                                +${req.amountUsd.toFixed(2)}{" "}
                                <span className="text-slate-500 font-semibold">• {req.method}</span>
                              </div>
                              <div className="font-mono text-[10px] text-slate-500 truncate">
                                TXID: {req.txid}
                              </div>
                              {req.status === "approved" && req.activationCode && (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(req.activationCode!, `hist-${req.id}`)}
                                  className="mt-0.5 text-[10px] font-mono font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>{req.activationCode}</span>
                                  {copiedId === `hist-${req.id}` ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    <Copy className="w-3 h-3 opacity-75" />
                                  )}
                                </button>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase shrink-0 ${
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
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-full bg-[#121417] text-white flex flex-col justify-between relative select-none">
      {/* Inline toast notice */}
      {toastMsg && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[95] bg-[#1e293b] border border-[#3b82f6]/50 text-white text-[11px] font-bold px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 animate-in fade-in duration-150 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main Scroll/Fit Workspace */}
      <div
        className={`flex-1 flex flex-col min-h-0 overflow-y-auto overscroll-contain ${
          isMobileMode ? "px-3 pt-2.5 pb-1.5 justify-between gap-2" : "px-6 pt-4 pb-3 gap-4"
        }`}
      >
        {/* Delivery Notification Banner when Admin approves an ordered number */}
        {visibleDeliveryAlerts.length > 0 && (() => {
          const latestDelivered = visibleDeliveryAlerts[0];
          return (
            <div className="bg-[#0f241f] border border-emerald-500/45 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shrink-0 max-w-4xl w-full mx-auto shadow-sm">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                  <Bell className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-emerald-200 truncate">
                    Delivery Notification: {latestDelivered.countryFlag} {latestDelivered.serviceName}
                  </div>
                  <div className="text-[10.5px] text-slate-200 font-mono truncate">
                    {latestDelivered.phoneNumber || "Assigned"} • OTP:{" "}
                    <span className="text-emerald-300 font-extrabold">
                      {latestDelivered.otpCode || "Ready"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {latestDelivered.otpCode && (
                  <button
                    type="button"
                    onClick={() => handleCopy(latestDelivered.otpCode!, `${latestDelivered.id}-banner`)}
                    className="px-2 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-100 text-[10px] font-bold cursor-pointer"
                  >
                    {copiedId === `${latestDelivered.id}-banner` ? "Copied" : "Copy OTP"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOrdersFilter("all");
                    setActiveTab("orders");
                  }}
                  className="px-2 py-1 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[10px] font-bold cursor-pointer"
                >
                  Orders
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedDeliveryIds((prev) => [...prev, latestDelivered.id])
                  }
                  aria-label="Dismiss delivery notification"
                  className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* Live Wallet Deposit Notification Banner when Admin approves/declines a top-up */}
        {visibleDepositAlerts.length > 0 && (() => {
          const latestDepositAlert = visibleDepositAlerts[0];
          const isApprovedAlert = latestDepositAlert.status === "approved";
          return (
            <div
              className={`border rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shrink-0 max-w-4xl w-full mx-auto shadow-sm ${
                isApprovedAlert
                  ? "bg-[#0f241f] border-emerald-500/45"
                  : "bg-[#261318] border-rose-500/45"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 ${
                    isApprovedAlert
                      ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                      : "bg-rose-500/20 border-rose-400/40 text-rose-300"
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-extrabold truncate ${
                      isApprovedAlert ? "text-emerald-200" : "text-rose-200"
                    }`}
                  >
                    {isApprovedAlert
                      ? `Deposit Approved: +$${latestDepositAlert.amountUsd.toFixed(2)} Credited`
                      : `Payment Failed ($${latestDepositAlert.amountUsd.toFixed(2)})`}
                  </div>
                  <div className="text-[10.5px] text-slate-300 font-mono truncate">
                    {latestDepositAlert.method} • TXID: {latestDepositAlert.txid}
                  </div>
                  {isApprovedAlert && latestDepositAlert.activationCode && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(latestDepositAlert.activationCode!, `ban-${latestDepositAlert.id}`)
                      }
                      className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono font-bold text-emerald-200 cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Activation Code: {latestDepositAlert.activationCode}</span>
                      {copiedId === `ban-${latestDepositAlert.id}` ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3 opacity-80" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setOrdersFilter("deposits");
                    setActiveTab("orders");
                  }}
                  className="px-2 py-1 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[10px] font-bold cursor-pointer"
                >
                  Deposits
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedDepositIds((prev) => [
                      ...prev,
                      `${latestDepositAlert.id}:${latestDepositAlert.status}`
                    ])
                  }
                  aria-label="Dismiss deposit notification"
                  className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* PAGE TAB 1: HOME (Exact screenshot design for Mobile & PC) */}
        {activeTab === "home" && (
          isMobileMode ? (
            <div className="flex-1 flex flex-col justify-between gap-2 min-h-0">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <h2 className="text-[21px] font-extrabold text-white tracking-tight truncate">
                  Hi, {displayHandle}
                </h2>
              </div>

              {isHubOrUserLocked && (
                <AdminLockNotice
                  title="SMS Hub Temporarily Paused"
                  subtitle="Buying & top-ups are temporarily paused by Billing Security."
                />
              )}

              <div className="shrink-0">{BalanceCard}</div>
              <div className="shrink-0 py-0.5">{QuickActionsRow}</div>
              <div className="shrink-0">{WaitingSmsSection}</div>
              <div className="shrink-0">{NewsSection}</div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4 max-w-4xl w-full mx-auto">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[26px] font-extrabold text-white tracking-tight">
                  Hi, {displayHandle}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("buy")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1a2230] border border-[#2b374c] hover:border-[#3b82f6]/60 text-xs font-semibold text-blue-300 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#3b82f6]" />
                  <span>Instant OTP Pool Ready</span>
                </button>
              </div>

              {isHubOrUserLocked && (
                <AdminLockNotice
                  title="SMS Hub Temporarily Paused"
                  subtitle="Your wallet & SMS services are temporarily restricted. Contact Support Desk for assistance."
                />
              )}

              <div className="grid grid-cols-12 gap-5 items-start">
                <div className="col-span-6 space-y-5">
                  {BalanceCard}
                  <div className="bg-[#16191e] border border-[#252a33] rounded-2xl px-4 py-3.5">
                    {QuickActionsRow}
                  </div>
                </div>
                <div className="col-span-6 space-y-4">
                  {WaitingSmsSection}
                  {NewsSection}
                </div>
              </div>
            </div>
          )
        )}

        {/* PAGE TAB 2: BUY NUMBER */}
        {activeTab === "buy" && (
          <div className="flex-1 flex flex-col justify-between gap-2 max-w-4xl w-full mx-auto min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className={`font-extrabold text-white tracking-tight ${isMobileMode ? "text-base" : "text-xl"}`}>
                  Buy Virtual Number
                </h2>
                <p className="text-[10.5px] text-slate-400">
                  Choose country, service &amp; SIM pool for instant OTP.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddFunds}
                className="text-right shrink-0 bg-[#181b20] border border-[#2a2e36] hover:border-[#3b82f6]/60 rounded-xl px-2.5 py-1 cursor-pointer"
              >
                <span className="text-[9.5px] text-slate-400 block leading-none">
                  {isRechargeBlocked ? "Balance" : "Balance +"}
                </span>
                <span className="text-xs font-extrabold text-[#3b82f6] tabular-nums">
                  ${state.balance.toFixed(2)}
                </span>
              </button>
            </div>

            {/* 200-Country & Service Dropdown Menus */}
            {CountryServiceDropdownBar}

            {/* Category Quick Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0 scrollbar-none">
              {(
                [
                  { id: "all", label: `All Apps (${serviceCounts.all})` },
                  { id: "dating", label: `Dating Apps (${serviceCounts.dating})` },
                  { id: "banking", label: `US Banking (${serviceCounts.banking})` },
                  { id: "popular", label: `Popular (${serviceCounts.popular})` }
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setServiceCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-xl border text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    serviceCategoryFilter === cat.id
                      ? "bg-[#1d4ed8] border-[#3b82f6] text-white"
                      : "bg-[#181b20] border-[#2a2e36] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Search + Pool Selector Row */}
            <div className={`grid gap-1.5 shrink-0 ${isMobileMode ? "grid-cols-1" : "grid-cols-12"}`}>
              <div className={`relative ${isMobileMode ? "" : "col-span-7"}`}>
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={serviceSearch}
                  onChange={(e) => setServiceSearch(e.target.value)}
                  placeholder="Filter grid (Tinder, Bumble, Badoo, US Bank, Cash App...)"
                  className="w-full bg-[#181b20] border border-[#2a2e36] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3b82f6]"
                />
              </div>

              <div className={`grid grid-cols-3 gap-1 bg-[#181b20] border border-[#2a2e36] p-1 rounded-xl ${isMobileMode ? "" : "col-span-5"}`}>
                {(
                  [
                    { id: "high", label: "Best (99%)" },
                    { id: "balanced", label: "Balanced" },
                    { id: "budget", label: "Lowest $" }
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPoolQuality(p.id)}
                    className={`py-1 px-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer truncate ${
                      poolQuality === p.id
                        ? "bg-[#1d4ed8] text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Services grid */}
            <div className={`grid gap-1.5 overflow-y-auto pr-0.5 flex-1 min-h-0 ${isMobileMode ? "grid-cols-2" : "grid-cols-4"}`}>
              {filteredServices.map((srv) => {
                const price = Math.max(
                  5.25,
                  srv.price * selectedCountry.multiplier * poolMultiplier
                ).toFixed(2);
                const active = srv.id === selectedServiceId;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => setSelectedServiceId(srv.id)}
                    className={`flex flex-col justify-between p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "bg-[#162742] border-[#3b82f6] ring-1 ring-[#3b82f6]/40"
                        : "bg-[#181b20] border-[#2a2e36] hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span className="text-[11.5px] font-bold text-white truncate">{srv.name}</span>
                      <span className="text-[8.5px] font-bold px-1 py-0.5 rounded bg-[#232832] text-emerald-400 shrink-0 tabular-nums">
                        {srv.successRate}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between w-full mt-1.5">
                      <span className="text-xs font-extrabold text-[#3b82f6] tabular-nums">
                        ${price}
                      </span>
                      <span className="text-[9.5px] text-slate-400 tabular-nums">
                        {srv.stock.toLocaleString()} left
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Purchase CTA bar */}
            <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-2.5 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {selectedCountry.flag} {selectedService.name}
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  {selectedCountry.dial} • Instant OTP • ${computedPrice.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleBuyNumber()}
                className="px-4 py-2 rounded-full text-xs font-extrabold shadow-sm shrink-0 transition-all inline-flex items-center gap-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-[0.98] text-white cursor-pointer"
              >
                <span>Buy Now (${computedPrice.toFixed(2)})</span>
              </button>
            </div>
          </div>
        )}

        {/* PAGE TAB 3: ORDERS & HISTORY */}
        {activeTab === "orders" && (
          <div className="flex-1 flex flex-col gap-2 max-w-4xl w-full mx-auto min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className={`font-extrabold text-white tracking-tight ${isMobileMode ? "text-base" : "text-xl"}`}>
                  {ordersFilter === "completed" ? "Order History" : "Orders & History"}
                </h2>
                <p className="text-[10.5px] text-slate-400 tabular-nums">
                  Active: {state.waitingOrders.length + pendingNumberOrders.length} • Total Orders: {state.ordersCount.toLocaleString("en-US")}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {(state.historyOrders.length > 0 ||
                  approvedNumberOrders.length > 0 ||
                  declinedNumberOrders.length > 0 ||
                  remoteCompletedNumberOrders.length > 0 ||
                  remoteCancelledNumberOrders.length > 0) &&
                  ordersFilter !== "deposits" &&
                  ordersFilter !== "active" && (
                    <button
                      type="button"
                      onClick={handleClearAllHistoryOrders}
                      title="Clear Order History"
                      className="px-2.5 py-1.5 rounded-full bg-[#2a1f24] hover:bg-rose-600/80 border border-rose-500/30 text-rose-200 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setActiveTab("buy")}
                  className="px-3 py-1.5 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  + Buy Now
                </button>
              </div>
            </div>

            {/* Filter Pills + Search */}
            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "active", label: `Active (${state.waitingOrders.length + pendingNumberOrders.length})` },
                    { id: "completed", label: "Completed" },
                    { id: "cancelled", label: "Refunded" },
                    { id: "deposits", label: "Deposits" }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOrdersFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      ordersFilter === tab.id
                        ? "bg-[#1d4ed8] text-white"
                        : "bg-[#181b20] border border-[#2a2e36] text-slate-300"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {ordersFilter !== "deposits" && (
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={ordersSearch}
                    onChange={(e) => setOrdersSearch(e.target.value)}
                    placeholder="Filter by service, number or code..."
                    className="w-full bg-[#181b20] border border-[#2a2e36] rounded-full pl-7 pr-3 py-1 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:border-[#3b82f6]"
                  />
                </div>
              )}
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
              {ordersFilter === "deposits" ? (
                <div className="space-y-2">
                  {rechargeRequests.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                        Wallet Top-Up Requests
                      </div>
                      {rechargeRequests.map((req) => (
                        <div
                          key={req.id}
                          className="bg-[#181b20] border border-[#2a2e36] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {req.method}
                            </div>
                            <div className="text-[10.5px] font-mono text-slate-400 truncate">
                              TXID: {req.txid}
                            </div>
                            {req.status === "approved" && req.activationCode && (
                              <button
                                type="button"
                                onClick={() => handleCopy(req.activationCode!, `dep-tab-${req.id}`)}
                                className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-mono font-bold text-emerald-300 cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>Activation Code: {req.activationCode}</span>
                                {copiedId === `dep-tab-${req.id}` ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <Copy className="w-3 h-3 opacity-80" />
                                )}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                                req.status === "approved"
                                  ? "bg-emerald-950/70 text-emerald-300 border border-emerald-500/30"
                                  : req.status === "declined"
                                    ? "bg-rose-950/70 text-rose-300 border border-rose-500/30"
                                    : "bg-amber-950/70 text-amber-300 border border-amber-500/30"
                              }`}
                            >
                              {req.status === "pending"
                                ? "Processing"
                                : req.status === "declined"
                                  ? "Payment Failed"
                                  : "Approved"}
                            </span>
                            <span className="text-xs font-extrabold text-[#3b82f6] tabular-nums">
                              +${req.amountUsd.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {(() => {
                    const existingReqTxids = new Set(
                      rechargeRequests.map((r) => r.txid.trim().toLowerCase())
                    );
                    const uniqueLocalDeposits = state.deposits.filter(
                      (dep) => !existingReqTxids.has(dep.txRef.trim().toLowerCase())
                    );
                    if (uniqueLocalDeposits.length === 0 && rechargeRequests.length === 0) {
                      return (
                        <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-6 text-center text-xs text-slate-400">
                          No deposit transactions recorded yet.
                        </div>
                      );
                    }
                    return uniqueLocalDeposits.map((dep) => (
                      <div
                        key={dep.id}
                        className="bg-[#181b20] border border-[#2a2e36] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{dep.method}</div>
                          <div className="text-[10.5px] font-mono text-slate-400 truncate">
                            {dep.txRef} • {formatShortDate(dep.createdAt)}
                          </div>
                        </div>
                        <span className="text-xs font-extrabold text-emerald-400 tabular-nums shrink-0">
                          +${dep.amount.toFixed(2)}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              ) : (() => {
                const qOrd = ordersSearch.trim().toLowerCase();
                const matchesSearch = (o: SmsNumberOrder) =>
                  !qOrd ||
                  o.serviceName.toLowerCase().includes(qOrd) ||
                  (o.phoneNumber || "").toLowerCase().includes(qOrd) ||
                  (o.otpCode || "").toLowerCase().includes(qOrd);
                const visiblePendingNumOrders =
                  ordersFilter === "all" || ordersFilter === "active"
                    ? pendingNumberOrders.filter(matchesSearch)
                    : [];
                const visibleApprovedNumOrders =
                  ordersFilter === "all" || ordersFilter === "completed"
                    ? approvedNumberOrders.filter(matchesSearch)
                    : [];
                const visibleRemoteCompletedNumOrders =
                  ordersFilter === "all" || ordersFilter === "completed"
                    ? remoteCompletedNumberOrders.filter(matchesSearch)
                    : [];
                const visibleDeclinedNumOrders =
                  ordersFilter === "all" || ordersFilter === "cancelled"
                    ? declinedNumberOrders.filter(matchesSearch)
                    : [];
                const visibleRemoteCancelledNumOrders =
                  ordersFilter === "all" || ordersFilter === "cancelled"
                    ? remoteCancelledNumberOrders.filter(matchesSearch)
                    : [];

                return (
                <>
                  {(ordersFilter === "all" || ordersFilter === "active") && (
                    <>
                      {visiblePendingNumOrders.map(renderNumberOrderCard)}
                      {state.waitingOrders.map(renderWaitingOrderCard)}
                    </>
                  )}

                  {ordersFilter === "active" &&
                    state.waitingOrders.length === 0 &&
                    visiblePendingNumOrders.length === 0 && (
                    <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-6 text-center space-y-2">
                      <div className="text-xs font-bold text-white">No active numbers right now</div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("buy")}
                        className="px-4 py-1.5 rounded-full bg-[#2563eb] text-white text-xs font-bold cursor-pointer"
                      >
                        Buy a Number
                      </button>
                    </div>
                  )}

                  {ordersFilter === "completed" &&
                    state.waitingOrders
                      .filter(
                        (o) =>
                          o.status === "received" &&
                          (!qOrd ||
                            o.serviceName.toLowerCase().includes(qOrd) ||
                            o.phoneNumber.toLowerCase().includes(qOrd) ||
                            (o.otpCode || "").toLowerCase().includes(qOrd))
                      )
                      .map(renderWaitingOrderCard)}

                  {(ordersFilter === "all" || ordersFilter === "completed") && (
                    <>
                      {visibleApprovedNumOrders.map(renderNumberOrderCard)}
                      {visibleRemoteCompletedNumOrders.map(renderNumberOrderCard)}
                    </>
                  )}

                  {(ordersFilter === "all" || ordersFilter === "cancelled") && (
                    <>
                      {visibleDeclinedNumOrders.map(renderNumberOrderCard)}
                      {visibleRemoteCancelledNumOrders.map(renderNumberOrderCard)}
                    </>
                  )}

                  {ordersFilter !== "active" &&
                    (filteredHistoryOrders.length === 0 &&
                    (ordersFilter === "cancelled" ||
                      (ordersFilter === "completed"
                        ? state.waitingOrders.filter((o) => o.status === "received").length === 0
                        : state.waitingOrders.length === 0)) &&
                    visiblePendingNumOrders.length === 0 &&
                    visibleApprovedNumOrders.length === 0 &&
                    visibleRemoteCompletedNumOrders.length === 0 &&
                    visibleDeclinedNumOrders.length === 0 &&
                    visibleRemoteCancelledNumOrders.length === 0 ? (
                      <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-6 text-center text-xs text-slate-400">
                        No matching SMS orders found.
                      </div>
                    ) : (
                      filteredHistoryOrders.map((item) => {
                        const matchedService =
                          SMS_SERVICES_CATALOG.find((s) => s.id === item.serviceId) ||
                          SMS_SERVICES_CATALOG[0];
                        return (
                          <div
                            key={item.id}
                            className="bg-[#181b20] border border-[#2a2e36] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-base shrink-0">{item.countryFlag}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {item.serviceName}
                                </div>
                                <div className="text-[10.5px] font-mono text-slate-400 truncate">
                                  {item.phoneNumber} • {formatShortDate(item.createdAt)}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.otpCode ? (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(item.otpCode!, item.id)}
                                  className="px-2 py-1 rounded-lg bg-[#162742] border border-[#3b82f6]/40 text-xs font-mono font-extrabold text-emerald-400 flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{item.otpCode}</span>
                                  {copiedId === item.id ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    <Copy className="w-3 h-3 text-blue-300" />
                                  )}
                                </button>
                              ) : (
                                <span className="px-2 py-0.5 rounded-lg bg-rose-950/60 border border-rose-500/30 text-[10px] font-bold text-rose-300 uppercase">
                                  Refunded
                                </span>
                              )}

                              <button
                                type="button"
                                title="Buy Again"
                                onClick={() => handleBuyNumber(matchedService, item.countryCode)}
                                className="w-7 h-7 rounded-lg bg-[#222731] hover:bg-[#1d4ed8] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                title="Delete Order"
                                onClick={() => handleDeleteHistoryOrder(item.id)}
                                className="w-7 h-7 rounded-lg bg-[#2a1f24] hover:bg-rose-600 text-rose-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ))}
                </>
                );
              })()}
            </div>
          </div>
        )}

        {/* PAGE TAB 4: RENTALS */}
        {activeTab === "rentals" && (
          <div className="flex-1 flex flex-col gap-2 max-w-4xl w-full mx-auto min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className={`font-extrabold text-white tracking-tight ${isMobileMode ? "text-base" : "text-xl"}`}>
                  Rent Dedicated SIM
                </h2>
                <p className="text-[10.5px] text-slate-400">
                  Long-term physical SIM lines for unlimited verification codes.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddFunds}
                className="text-xs font-extrabold text-[#3b82f6] tabular-nums shrink-0 cursor-pointer"
              >
                Bal: ${state.balance.toFixed(2)} {isRechargeBlocked ? "" : "+"}
              </button>
            </div>

            {isRentBlocked && (
              <AdminLockNotice
                title="SIM Rentals Paused"
                subtitle="New SIM rentals and extensions are temporarily paused for carrier maintenance."
              />
            )}

            {/* 200-Country & Service Dropdown Menus */}
            {CountryServiceDropdownBar}

            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
            <div className="grid grid-cols-2 gap-1.5 bg-[#181b20] border border-[#2a2e36] p-1 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setRentalMode("all-services")}
                className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  rentalMode === "all-services"
                    ? "bg-[#1d4ed8] text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                All Services SIM (Standard)
              </button>
              <button
                type="button"
                onClick={() => setRentalMode("dedicated")}
                className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  rentalMode === "dedicated"
                    ? "bg-[#1d4ed8] text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Private Non-VoIP (+25%)
              </button>
            </div>

            {/* Rental Duration Packages */}
            <div className={`grid gap-1.5 shrink-0 ${isMobileMode ? "grid-cols-2" : "grid-cols-4"}`}>
              {SMS_RENTAL_PACKAGES.map((pkg) => {
                const price = (pkg.price * (rentalMode === "dedicated" ? 1.25 : 1)).toFixed(2);
                return (
                  <div
                    key={pkg.id}
                    className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-2.5 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <span className="text-[9px] font-extrabold text-[#3b82f6] uppercase tracking-wider">
                        {pkg.badge}
                      </span>
                      <div className="text-xs font-bold text-white mt-0.5 leading-tight">
                        {pkg.label}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {selectedCountry.flag} {selectedService.name} • Unlimited SMS
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRentBlocked}
                      onClick={() => handleRentSim(pkg)}
                      className={`w-full py-1.5 rounded-full text-xs font-extrabold tabular-nums ${
                        isRentBlocked
                          ? "bg-rose-950/80 border border-rose-500/40 text-rose-200 cursor-not-allowed"
                          : "bg-[#2563eb] hover:bg-[#1d4ed8] text-white cursor-pointer"
                      }`}
                    >
                      {isRentBlocked ? "Locked" : `Rent $${price}`}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Active Rented SIMs & Live SIM Inbox */}
            <div className="space-y-1.5 pb-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  Active Rented SIMs ({state.rentals.length})
                </span>
              </div>

              {state.rentals.length === 0 ? (
                <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-3.5 text-center text-[11px] text-slate-400">
                  No active SIM rentals yet. Pick a plan above to activate your dedicated number.
                </div>
              ) : (
                state.rentals.map((r) => {
                  const isExpanded = expandedRentalId === r.id;
                  return (
                    <div
                      key={r.id}
                      className="bg-[#181b20] border border-[#2d3646] rounded-2xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{r.countryFlag}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(r.phoneNumber, r.id)}
                              className="font-mono text-[#3b82f6] hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <span>{r.phoneNumber}</span>
                              {copiedId === r.id ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                            {r.serviceName && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">
                                {r.serviceName}
                              </span>
                            )}
                            {r.grantedByAdmin && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">
                                Dedicated SIM
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                            {formatRentalRemaining(r.expiresAt)} • {r.messages.length} SMS received
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRentalId((prev) => (prev === r.id ? null : r.id))
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#162742] text-[#3b82f6] text-[10.5px] font-bold cursor-pointer"
                          >
                            {isExpanded ? "Hide SMS" : "Inbox"}
                          </button>
                          <button
                            type="button"
                            disabled={isRentBlocked}
                            onClick={() => handleExtendRental(r.id)}
                            className="px-2 py-1 rounded-lg bg-[#222731] hover:bg-[#2c3340] disabled:opacity-45 text-slate-200 text-[10.5px] font-bold cursor-pointer"
                          >
                            +3d
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReleaseRental(r.id)}
                            title="Release SIM"
                            className="w-6 h-6 rounded-lg bg-[#2a1f24] text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="bg-[#121417] border border-[#252a33] rounded-xl p-2.5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10.5px] font-bold text-slate-300 flex items-center gap-1">
                              <MessageSquareText className="w-3.5 h-3.5 text-[#3b82f6]" />
                              SIM SMS Inbox
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSimulateRentalSms(r.id)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#3b82f6] hover:text-blue-300 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Fetch Incoming SMS</span>
                            </button>
                          </div>

                          <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-0.5">
                            {r.messages.map((m) => (
                              <div
                                key={m.id}
                                className="bg-[#181b20] border border-[#252a33] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-[10.5px] font-bold text-white">
                                    {m.sender} •{" "}
                                    <span className="text-slate-400 font-normal">
                                      {formatShortDate(m.receivedAt)}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-300 truncate">{m.text}</div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(m.otp, m.id)}
                                  className="px-2 py-0.5 rounded bg-[#162742] text-emerald-400 font-mono text-[10.5px] font-extrabold shrink-0 cursor-pointer"
                                >
                                  {copiedId === m.id ? "Copied" : m.otp}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            </div>
          </div>
        )}

        {/* PAGE TAB 5: ACCOUNT */}
        {activeTab === "account" && (
          <div className="flex-1 flex flex-col gap-2 max-w-4xl w-full mx-auto min-h-0 overflow-y-auto pr-0.5">
            <h2 className={`font-extrabold text-white tracking-tight ${isMobileMode ? "text-base" : "text-xl"}`}>
              SMS Pool Account
            </h2>

            <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#162742] border border-[#3b82f6]/40 flex items-center justify-center text-[#3b82f6] shrink-0">
                    <CircleUserRound className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white truncate">{displayHandle}</div>
                    <div className="text-[10.5px] text-slate-400">
                      {isHubOrUserLocked
                        ? "Account Restricted"
                        : "Verified Virtual SMS Operator"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddFunds}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer shrink-0 ${
                    isRechargeBlocked
                      ? "bg-[#2a1f24] text-rose-200 border border-rose-500/35"
                      : "bg-[#2563eb] text-white"
                  }`}
                >
                  {isRechargeBlocked ? "Top-Ups Paused" : "+ Request Funds"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#252a33]">
                <div className="bg-[#121417] rounded-xl p-2 text-center">
                  <div className="text-xs font-extrabold text-white tabular-nums">
                    ${state.balance.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-400">Balance</div>
                </div>
                <div className="bg-[#121417] rounded-xl p-2 text-center">
                  <div className="text-xs font-extrabold text-white tabular-nums">
                    ${state.deposited.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-slate-400">Deposited</div>
                </div>
                <div className="bg-[#121417] rounded-xl p-2 text-center">
                  <div className="text-xs font-extrabold text-white tabular-nums">
                    {state.ordersCount.toLocaleString("en-US")}
                  </div>
                  <div className="text-[10px] text-slate-400">Orders</div>
                </div>
              </div>
            </div>

            {/* Preferences */}
            <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-3">
              {/* Auto-copy preference */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-300">
                  Auto-copy OTP code when SMS arrives
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      autoCopyOtp: !prev.autoCopyOtp,
                      updatedAt: new Date().toISOString()
                    }))
                  }
                  className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                    state.autoCopyOtp ? "bg-[#2563eb]" : "bg-[#2a2e36]"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      state.autoCopyOtp ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Display Handle */}
            <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-3 space-y-2">
              <label className="text-[11px] font-bold text-slate-300 block">
                Operator Display Handle
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editingHandle || displayHandle}
                  onChange={(e) => setEditingHandle(e.target.value)}
                  placeholder="Enter display handle"
                  className="flex-1 bg-[#121417] border border-[#2a2e36] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = (editingHandle || displayHandle).trim();
                    if (!next) return;
                    setState((prev) => ({
                      ...prev,
                      handle: next,
                      updatedAt: new Date().toISOString()
                    }));
                    setEditingHandle("");
                    setToastMsg("Display handle saved");
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setOrdersFilter("deposits");
                  setActiveTab("orders");
                }}
                className="py-2 rounded-xl bg-[#181b20] border border-[#2a2e36] text-[11px] font-bold text-slate-200 hover:border-[#3b82f6]/50 cursor-pointer"
              >
                Deposits &amp; Requests ({state.deposits.length + rechargeRequests.length})
              </button>
              <div
                className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-[11px] font-bold ${
                  isHubOrUserLocked
                    ? "bg-rose-950/60 border-rose-500/40 text-rose-200"
                    : "bg-[#12261e] border-emerald-500/35 text-emerald-300"
                }`}
              >
                {isHubOrUserLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Account Restricted</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified Operator</span>
                  </>
                )}
              </div>
            </div>

            {/* Session Sign Out Row */}
            <div className="bg-[#181b20] border border-[#2a2e36] rounded-2xl p-3 flex items-center justify-between gap-2 mb-1">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white truncate">
                  Signed in: {smsCurrentUser.contact}
                </div>
                <div className="text-[10px] text-slate-400">
                  3-hour persistent SMS Hub session
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOutSmsUser("manual")}
                className="px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 5-Tab Bar matching Screenshot (Home | Buy | Orders | Rentals | Account) */}
      <div
        className={`grid grid-cols-5 bg-[#14171c] border-t border-[#23272e] shrink-0 ${
          isMobileMode ? "px-1.5 py-1.5" : "px-4 py-2"
        }`}
      >
        {navTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === "orders" && ordersFilter === "completed") {
                  setOrdersFilter("all");
                }
                setActiveTab(tab.id);
              }}
              className="flex flex-col items-center justify-center gap-0.5 py-0.5 cursor-pointer group relative"
            >
              <div
                className={`px-4 py-1 rounded-full transition-colors flex items-center justify-center relative ${
                  active ? "bg-[#162742]" : "bg-transparent group-hover:bg-[#1b2029]"
                }`}
              >
                {tab.renderIcon(active)}
                {tab.badge && (
                  <span className="absolute -top-0.5 right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-[#3b82f6] text-white text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10.5px] leading-none font-semibold ${
                  active ? "text-[#3b82f6]" : "text-slate-400"
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Legacy Add Funds Modal removed — replaced with full software-aligned Crypto Payment & Plans view above */}

      {/* NEWS READER MODAL */}
      {showNewsModal && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowNewsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#181b20] border border-[#2b323d] rounded-2xl p-4 space-y-3 shadow-2xl text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold text-[#3b82f6] uppercase tracking-wider">
                  {currentArticle.date} • {currentArticle.tag}
                </span>
                <h3 className="text-sm font-extrabold text-white mt-0.5">
                  {currentArticle.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewsModal(false)}
                className="w-7 h-7 rounded-lg bg-[#232832] text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{currentArticle.summary}</p>
            <div className="bg-[#121417] border border-[#262b34] rounded-xl p-3 text-[11px] text-slate-400 space-y-1">
              <div className="font-bold text-slate-200">Highlights:</div>
              {currentArticle.bullets.map((b, i) => (
                <div key={i}>• {b}</div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setNewsIndex((prev) => (prev - 1 + SMS_NEWS_ARTICLES.length) % SMS_NEWS_ARTICLES.length)
                  }
                  className="w-8 h-8 rounded-full bg-[#232832] hover:bg-[#2d3442] text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                  {newsIndex + 1} / {SMS_NEWS_ARTICLES.length}
                </span>
                <button
                  type="button"
                  onClick={() => setNewsIndex((prev) => (prev + 1) % SMS_NEWS_ARTICLES.length)}
                  className="w-8 h-8 rounded-full bg-[#232832] hover:bg-[#2d3442] text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowNewsModal(false)}
                className="px-5 py-2 rounded-full bg-[#2563eb] text-white text-xs font-extrabold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUPPORT CENTER MODAL */}
      {showSupportModal && (
        <div
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowSupportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#181b20] border border-[#2b323d] rounded-2xl p-4 space-y-3 shadow-2xl text-white"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#162742] text-[#3b82f6] flex items-center justify-center">
                  <Headphones className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">SMS Support Desk</h3>
                  <p className="text-[10.5px] text-slate-400">24/7 OTP, Balance &amp; SIM Help</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="w-7 h-7 rounded-lg bg-[#232832] text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {["SMS OTP Delivery", "Balance / Deposit", "SIM Rental Help"].map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setSupportTopic(topic)}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap cursor-pointer ${
                    supportTopic === topic
                      ? "bg-[#2563eb] text-white"
                      : "bg-[#121417] border border-[#2a2e36] text-slate-300"
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <textarea
                rows={3}
                value={supportMessageInput}
                onChange={(e) => setSupportMessageInput(e.target.value)}
                placeholder={`Describe your ${supportTopic} issue (include number or order ID if any)...`}
                className="w-full bg-[#121417] border border-[#2a2e36] rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#3b82f6] resize-none"
              />
              <button
                type="button"
                onClick={handleSubmitSupportTicket}
                disabled={!supportMessageInput.trim()}
                className="w-full py-2 rounded-full bg-[#2563eb] disabled:opacity-45 hover:bg-[#1d4ed8] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit SMS Support Ticket</span>
              </button>
            </div>

            {state.tickets.length > 0 && (
              <div className="bg-[#121417] border border-[#262b34] rounded-xl p-2.5 space-y-1.5 max-h-[100px] overflow-y-auto">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Recent Tickets</div>
                {state.tickets.map((t) => (
                  <div key={t.id} className="text-[11px] flex items-center justify-between gap-2">
                    <span className="text-slate-200 truncate">
                      <strong className="text-[#3b82f6]">#{t.id}</strong> {t.message}
                    </span>
                    <span className="text-[9.5px] font-bold text-emerald-400 uppercase shrink-0">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {onOpenSupport && (
              <button
                type="button"
                onClick={() => {
                  setShowSupportModal(false);
                  onOpenSupport();
                }}
                className="w-full py-2 rounded-full bg-[#162742] border border-[#3b82f6]/40 hover:bg-[#1c3255] text-[#3b82f6] text-xs font-extrabold cursor-pointer"
              >
                Open Live Operator Chat
              </button>
            )}
          </div>
        </div>
      )}
      {/* INSUFFICIENT BALANCE / RECHARGE REQUIRED MODAL */}
      {rechargeRequiredPrompt && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setRechargeRequiredPrompt(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#181b20] border border-[#3b82f6]/45 rounded-2xl p-5 space-y-4 shadow-2xl text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white leading-tight">
                    Recharge Your SMS Balance
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Insufficient wallet balance to buy this number
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRechargeRequiredPrompt(null)}
                className="w-7 h-7 rounded-lg bg-[#232832] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-[#121417] border border-[#2a2e36] rounded-xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Selected Item:</span>
                <span className="font-bold text-white truncate max-w-[60%]">
                  {rechargeRequiredPrompt.itemLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Item Price:</span>
                <span className="font-extrabold text-[#3b82f6] tabular-nums">
                  ${rechargeRequiredPrompt.requiredAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[#23272e]">
                <span className="text-slate-400">Your Current Balance:</span>
                <span className="font-extrabold text-rose-400 tabular-nums">
                  ${rechargeRequiredPrompt.currentBalance.toFixed(2)}
                </span>
              </div>
            </div>

            <p className="text-[11.5px] text-slate-300 leading-relaxed">
              Please recharge your SMS wallet (${SMS_MIN_RECHARGE_USD.toFixed(2)}–$
              {SMS_MAX_RECHARGE_USD.toFixed(2)}) and submit your Payment ID (TXID). Your top-up
              order will appear immediately in the Admin Panel for real-time balance approval.
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRechargeRequiredPrompt(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#232832] hover:bg-[#2d3340] text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setRechargeRequiredPrompt(null);
                  handleOpenAddFunds();
                }}
                className="flex-[1.5] py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-all"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Recharge Balance (${SMS_MIN_RECHARGE_USD}+)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
