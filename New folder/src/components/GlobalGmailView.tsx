import { useState, useEffect, useRef, FormEvent, useMemo } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Menu,
  Package,
  Phone,
  ScanFace,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  X,
  XCircle
} from "lucide-react";
import {
  CRYPTO_WALLETS,
  CryptoCurrencyId,
  CryptoWalletOption,
  copyTextSafely
} from "../data/cryptoWallets";
import CryptoCoinBadge from "./CryptoCoinBadge";
import { sha256Hex } from "./AdminAccessModal";
import {
  GTW_MIN_ORDER_QTY,
  GTW_MIN_UNIT_RATE,
  GTW_STORAGE_KEY,
  GtwOrder,
  GtwSellSubmission,
  GtwState,
  GtwSubscription,
  GtwTicket,
  loadInitialGtwState
} from "../data/gtwAdminTypes";

const MIN_ORDER_QTY = GTW_MIN_ORDER_QTY;
const MIN_UNIT_RATE = GTW_MIN_UNIT_RATE;
const GTW_AUTH_SESSION_KEY = "gtw_auth_session_v1";
const GTW_LAST_AUTH_HINT_KEY = "gtw_last_auth_hint_v1";
const GTW_GMAIL_ACCOUNTS_KEY = "gtw_gmail_accounts_v1";
const GTW_THREE_HOURS_MS = 3 * 60 * 60 * 1000;

interface GtwStoredSession {
  name: string;
  contact: string;
  method: "phone" | "gmail" | "biometric";
  loggedInAt: number;
  expiresAt: number;
}

interface GtwLastHint {
  contact: string;
  method: "phone" | "gmail" | "biometric";
  expiredReason?: boolean;
}

interface GtwRegisteredAccount {
  email: string;
  name: string;
  passwordDigest: string;
}

function readGtwLastHint(): GtwLastHint | null {
  try {
    const raw = localStorage.getItem(GTW_LAST_AUTH_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.contact === "string" && typeof parsed.method === "string") {
      return parsed as GtwLastHint;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeGtwLastHint(hint: GtwLastHint | null): void {
  try {
    if (!hint) {
      localStorage.removeItem(GTW_LAST_AUTH_HINT_KEY);
    } else {
      localStorage.setItem(GTW_LAST_AUTH_HINT_KEY, JSON.stringify(hint));
    }
  } catch {
    // ignore storage errors
  }
}

function readActiveGtwSession(): { session: GtwStoredSession | null; justExpired: boolean } {
  try {
    const raw = localStorage.getItem(GTW_AUTH_SESSION_KEY);
    if (!raw) return { session: null, justExpired: false };
    const parsed = JSON.parse(raw) as Partial<GtwStoredSession>;
    if (!parsed || typeof parsed.contact !== "string" || typeof parsed.expiresAt !== "number") {
      localStorage.removeItem(GTW_AUTH_SESSION_KEY);
      return { session: null, justExpired: false };
    }
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(GTW_AUTH_SESSION_KEY);
      writeGtwLastHint({
        contact: parsed.contact,
        method: (parsed.method as GtwStoredSession["method"]) || "gmail",
        expiredReason: true
      });
      return { session: null, justExpired: true };
    }
    return {
      session: {
        name: parsed.name || parsed.contact.split("@")[0] || "Trader",
        contact: parsed.contact,
        method: (parsed.method as GtwStoredSession["method"]) || "gmail",
        loggedInAt: typeof parsed.loggedInAt === "number" ? parsed.loggedInAt : Date.now(),
        expiresAt: parsed.expiresAt
      },
      justExpired: false
    };
  } catch {
    return { session: null, justExpired: false };
  }
}

function readGtwAccounts(): GtwRegisteredAccount[] {
  try {
    const raw = localStorage.getItem(GTW_GMAIL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGtwAccounts(accounts: GtwRegisteredAccount[]): void {
  try {
    localStorage.setItem(GTW_GMAIL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage errors
  }
}

type GtwPage =
  | "login"
  | "home"
  | "buy"
  | "sell"
  | "bulk"
  | "verification"
  | "pricing"
  | "support";

type AuthTab = "phone" | "gmail" | "biometric";

interface GtwUser {
  name: string;
  contact: string;
  method: AuthTab;
}

interface CartItem {
  listingId: string;
  quantity: number;
}

type ModalConfig =
  | null
  | {
      type: "checkout";
      title: string;
      amount: number;
      mode: "listing" | "package" | "cart";
      targetId?: string;
      qty?: number;
    }
  | { type: "direct-gmail" }
  | { type: "account" };

export default function GlobalGmailView({
  isMobileMode = false,
  gtwState,
  onUpdateGtwState,
  cryptoWallets = CRYPTO_WALLETS,
  operatorEmail,
  operatorDisplayName,
  onSendSupportToAdmin
}: {
  isMobileMode?: boolean;
  gtwState?: GtwState;
  onUpdateGtwState?: (updater: (prev: GtwState) => GtwState) => void;
  cryptoWallets?: CryptoWalletOption[];
  operatorEmail?: string;
  operatorDisplayName?: string;
  onSendSupportToAdmin?: (text: string) => void;
}) {
  const [localState, setLocalState] = useState<GtwState>(() => loadInitialGtwState());
  const state = gtwState || localState;
  const updateState = (updater: (prev: GtwState) => GtwState) => {
    if (onUpdateGtwState) {
      onUpdateGtwState(updater);
    } else {
      setLocalState((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(GTW_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    }
  };
  const saveState = (next: GtwState) => updateState(() => next);

  const [initialSessionCheck] = useState(() => readActiveGtwSession());
  const [initialLastHint] = useState(() => readGtwLastHint());
  const [activePage, setActivePage] = useState<GtwPage>(() =>
    initialSessionCheck.session ? "home" : "login"
  );
  const [mobilePkgIdx, setMobilePkgIdx] = useState<number>(1);
  const [currentUser, setCurrentUser] = useState<GtwUser | null>(() =>
    initialSessionCheck.session
      ? {
          name: initialSessionCheck.session.name,
          contact: initialSessionCheck.session.contact,
          method: initialSessionCheck.session.method
        }
      : null
  );
  const [authTab, setAuthTab] = useState<AuthTab>(() =>
    initialLastHint?.method || "gmail"
  );
  const [phoneStep, setPhoneStep] = useState<"enter" | "otp">("enter");
  const [pendingPhoneOtp, setPendingPhoneOtp] = useState("");
  const [pendingPhoneValue, setPendingPhoneValue] = useState("");
  const [gmailSubMode, setGmailSubMode] = useState<"signin" | "signup">("signin");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedOrderQty, setSelectedOrderQty] = useState<number>(MIN_ORDER_QTY);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Form states
  const [pName, setPName] = useState("");
  const [pCode, setPCode] = useState("+1");
  const [pNum, setPNum] = useState(() =>
    initialLastHint?.method === "phone" ? initialLastHint.contact.replace(/^\+\d{1,3}/, "") : ""
  );
  const [pOtpInput, setPOtpInput] = useState("");

  const [gName, setGName] = useState("");
  const [gEmail, setGEmail] = useState(() =>
    initialLastHint?.method === "gmail" ? initialLastHint.contact : ""
  );
  const [gPass, setGPass] = useState("");
  const [showGPass, setShowGPass] = useState(false);
  const [dgEmail, setDgEmail] = useState("");

  const [bName, setBName] = useState("");
  const [bId, setBId] = useState("");
  const [bioPct, setBioPct] = useState(0);
  const [bioStatus, setBioStatus] = useState("Ready");
  const [bioActive, setBioActive] = useState(false);
  const [bioVideoVisible, setBioVideoVisible] = useState(false);

  const [sellCountry, setSellCountry] = useState("");
  const [sellQty, setSellQty] = useState(10);
  const [sellMethod, setSellMethod] = useState("USDT (TRC20)");
  const [sellAddr, setSellAddr] = useState("");

  const [tktSubject, setTktSubject] = useState("");
  const [tktMsg, setTktMsg] = useState("");

  // Checkout Modal + Toast states
  const [modal, setModal] = useState<ModalConfig>(null);
  const [selectedWalletId, setSelectedWalletId] = useState<string>("");
  const [coTxid, setCoTxid] = useState("");
  const [coError, setCoError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [manualOrderIds, setManualOrderIds] = useState<string[]>([]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const rootScrollRef = useRef<HTMLDivElement>(null);
  const buyPanelRef = useRef<HTMLDivElement>(null);
  const bioVideoRef = useRef<HTMLVideoElement>(null);
  const bioStreamRef = useRef<MediaStream | null>(null);
  const bioTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const todayKey = new Date().toISOString().slice(0, 10);

  const normalizedUserContact = currentUser?.contact.trim().toLowerCase() || "";
  const userOrders = useMemo(
    () =>
      normalizedUserContact
        ? state.orders.filter((o) => o.buyer.trim().toLowerCase() === normalizedUserContact)
        : [],
    [state.orders, normalizedUserContact]
  );
  const userSubscriptions = useMemo(
    () =>
      normalizedUserContact
        ? state.subscriptions.filter(
            (s) => s.buyer.trim().toLowerCase() === normalizedUserContact
          )
        : [],
    [state.subscriptions, normalizedUserContact]
  );

  const checkoutWallets = useMemo(() => {
    if (cryptoWallets && cryptoWallets.length > 0) {
      return cryptoWallets.map((w) => ({
        id: w.id,
        coinId: w.id as CryptoCurrencyId,
        label: w.shortLabel,
        network: w.network,
        address: w.address,
        qrImageUrl: w.qrImageUrl,
        note: `Send only ${w.onlySendCoin} via ${w.network}.`
      }));
    }
    return state.wallets
      .filter((w) => w.active)
      .map((w) => ({
        id: w.id,
        coinId: undefined as CryptoCurrencyId | undefined,
        label: w.label,
        network: w.network,
        address: w.address,
        qrImageUrl: undefined as string | undefined,
        note: w.note
      }));
  }, [cryptoWallets, state.wallets]);

  const syncedDefaultWalletId =
    checkoutWallets.find((w) => w.id === "usdt-trc20")?.id || checkoutWallets[0]?.id || "";

  // Track initial daily visitor once on mount
  useEffect(() => {
    let visitorId = "";
    try {
      visitorId = sessionStorage.getItem("gtw_vis_id") || "";
      if (!visitorId) {
        visitorId = "vis_" + Math.random().toString(36).slice(2, 10);
        sessionStorage.setItem("gtw_vis_id", visitorId);
      }
    } catch {
      visitorId = "vis_" + Math.random().toString(36).slice(2, 10);
    }

    updateState((prev) => {
      const currToday = prev.dailyTraffic[todayKey] || { visitors: [], pageViews: 0 };
      const nextVisitors = currToday.visitors.includes(visitorId)
        ? currToday.visitors
        : [...currToday.visitors, visitorId];
      return {
        ...prev,
        dailyTraffic: {
          ...prev.dailyTraffic,
          [todayKey]: {
            visitors: nextVisitors,
            pageViews: currToday.pageViews + 1,
          },
        },
      };
    });
  }, [todayKey]);

  const stopBiometricCam = () => {
    if (bioTimerRef.current !== null) {
      window.clearInterval(bioTimerRef.current);
      bioTimerRef.current = null;
    }
    if (bioStreamRef.current) {
      bioStreamRef.current.getTracks().forEach((t) => t.stop());
      bioStreamRef.current = null;
    }
    setBioActive(false);
    setBioVideoVisible(false);
  };

  useEffect(() => {
    return () => {
      stopBiometricCam();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string, durationMs = 3600) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), durationMs);
  };

  const handleCopyText = async (text: string, id: string, label = "Copied") => {
    await copyTextSafely(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    showToast(`${label} copied to clipboard!`);
  };

  const navigate = (page: GtwPage) => {
    stopBiometricCam();
    setActivePage(page);
    setMobileMenuOpen(false);
    updateState((prev) => {
      const currToday = prev.dailyTraffic[todayKey];
      if (!currToday) return prev;
      return {
        ...prev,
        dailyTraffic: {
          ...prev.dailyTraffic,
          [todayKey]: {
            ...currToday,
            pageViews: currToday.pageViews + 1,
          },
        },
      };
    });
    rootScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBrandTap = () => {
    if (currentUser && activePage !== "home") {
      navigate("home");
    } else if (!currentUser) {
      navigate("home");
    }
  };

  const completeAuth = (user: GtwUser) => {
    stopBiometricCam();
    const now = Date.now();
    const stored: GtwStoredSession = {
      name: user.name,
      contact: user.contact,
      method: user.method,
      loggedInAt: now,
      expiresAt: now + GTW_THREE_HOURS_MS
    };
    try {
      localStorage.setItem(GTW_AUTH_SESSION_KEY, JSON.stringify(stored));
    } catch {
      // ignore storage errors
    }
    writeGtwLastHint({
      contact: user.contact,
      method: user.method,
      expiredReason: false
    });
    setManualOrderIds([]);
    setCurrentUser(user);
    setActivePage("home");
    showToast("Verified & signed in as " + user.contact);
  };

  const signOutUser = (reason?: "expired") => {
    try {
      localStorage.removeItem(GTW_AUTH_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    if (currentUser) {
      writeGtwLastHint({
        contact: currentUser.contact,
        method: currentUser.method,
        expiredReason: reason === "expired"
      });
      if (currentUser.method === "gmail") {
        setGEmail(currentUser.contact);
      }
      setAuthTab(currentUser.method);
    }
    setGPass("");
    setPOtpInput("");
    setPhoneStep("enter");
    setManualOrderIds([]);
    setCurrentUser(null);
    setActivePage("login");
    showToast(
      reason === "expired"
        ? "Your 3-hour session expired. Please sign in again with your password or previous method."
        : "Signed out"
    );
  };

  useEffect(() => {
    if (initialSessionCheck.justExpired) {
      showToast(
        "Your 3-hour session expired. Please sign in again with your password or previous method.",
        6000
      );
    }
  }, [initialSessionCheck.justExpired]);

  useEffect(() => {
    if (!currentUser) return;

    const checkGtwExpiry = () => {
      const { session } = readActiveGtwSession();
      if (!session) {
        signOutUser("expired");
      }
    };

    const { session } = readActiveGtwSession();
    const remainingMs = session ? Math.max(1000, session.expiresAt - Date.now()) : GTW_THREE_HOURS_MS;
    const exactTimeout = window.setTimeout(checkGtwExpiry, remainingMs);
    const periodic = window.setInterval(checkGtwExpiry, 15000);
    const onVisible = () => {
      if (document.visibilityState === "visible") checkGtwExpiry();
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(exactTimeout);
      window.clearInterval(periodic);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [currentUser]);

  const requireLogin = (thenFn: () => void) => {
    if (!currentUser) {
      showToast("Please verify with Phone, Gmail, or Biometric first.");
      navigate("login");
      return false;
    }
    thenFn();
    return true;
  };

  const submitPhoneSendOtp = (e: FormEvent) => {
    e.preventDefault();
    const raw = pNum.replace(/\D/g, "");
    if (raw.length < 7) {
      showToast("Enter a valid phone number (7+ digits).");
      return;
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    setPendingPhoneValue(pCode + raw);
    setPendingPhoneOtp(otp);
    setPOtpInput("");
    setPhoneStep("otp");
    showToast(`SMS Alert • Verification code for ${pCode + raw}: ${otp}`, 9000);
  };

  const submitPhoneVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    if (pOtpInput.trim() !== pendingPhoneOtp) {
      showToast("Invalid 6-digit OTP code.");
      return;
    }
    const name = pName.trim() || "Phone Trader " + pendingPhoneValue.slice(-4);
    completeAuth({ name, contact: pendingPhoneValue, method: "phone" });
  };

  const triggerDirectGmailVerify = () => {
    setAuthTab("gmail");
    setDgEmail("");
    setModal({ type: "direct-gmail" });
  };

  const submitGmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    const email = gEmail.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
      showToast("Enter a valid @gmail.com address.");
      return;
    }
    if (gPass.length < 6) {
      showToast("Password must be at least 6 characters.");
      return;
    }

    const digest = await sha256Hex(`${email}:${gPass}`);
    const accounts = readGtwAccounts();
    const existing = accounts.find((a) => a.email === email);

    if (gmailSubMode === "signup") {
      if (existing) {
        showToast("This Gmail is already signed up. Please sign in with your password.");
        setGmailSubMode("signin");
        return;
      }
      const name = gName.trim() || email.split("@")[0];
      writeGtwAccounts([...accounts, { email, name, passwordDigest: digest }]);
      completeAuth({ name, contact: email, method: "gmail" });
      return;
    }

    if (existing) {
      if (existing.passwordDigest !== digest) {
        showToast("Incorrect password. Please enter the password you signed up with.");
        return;
      }
      completeAuth({ name: existing.name, contact: email, method: "gmail" });
      return;
    }

    const name = gName.trim() || email.split("@")[0];
    writeGtwAccounts([...accounts, { email, name, passwordDigest: digest }]);
    completeAuth({ name, contact: email, method: "gmail" });
  };

  const confirmDirectGmailModal = (e: FormEvent) => {
    e.preventDefault();
    const email = dgEmail.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
      showToast("Enter a valid @gmail.com address.");
      return;
    }
    setModal(null);
    completeAuth({ name: email.split("@")[0], contact: email, method: "gmail" });
  };

  const startBiometric = async (mode: "face" | "fingerprint") => {
    stopBiometricCam();
    setBioPct(0);
    setBioStatus("Ready");
    setBioActive(true);

    if (mode === "face" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        bioStreamRef.current = stream;
        setBioVideoVisible(true);
        if (bioVideoRef.current) {
          bioVideoRef.current.srcObject = stream;
        }
      } catch {
        // fallback cleanly to scanner sweep if camera unavailable
      }
    }

    let pct = 0;
    bioTimerRef.current = window.setInterval(() => {
      pct = Math.min(100, pct + 8);
      setBioPct(pct);
      setBioStatus(
        pct < 50
          ? "Scanning biometric template..."
          : pct < 100
            ? "Verifying liveness..."
            : "Match Confirmed!"
      );
      if (pct >= 100) {
        if (bioTimerRef.current !== null) {
          window.clearInterval(bioTimerRef.current);
          bioTimerRef.current = null;
        }
        const name =
          bName.trim() ||
          operatorDisplayName ||
          (mode === "face" ? "Face ID Trader" : "Fingerprint Trader");
        const contact =
          bId.trim() ||
          operatorEmail ||
          "passkey-" + Math.random().toString(36).slice(2, 7).toUpperCase();
        completeAuth({ name, contact, method: "biometric" });
      }
    }, 70);
  };

  const addToCart = (listingId: string, qty = selectedOrderQty) => {
    const l = state.listings.find((x) => x.id === listingId);
    if (!l) return;
    const safeQty = Math.max(MIN_ORDER_QTY, qty);
    setCart((prev) => {
      const ex = prev.find((c) => c.listingId === listingId);
      if (ex) {
        return prev.map((c) =>
          c.listingId === listingId ? { ...c, quantity: c.quantity + safeQty } : c
        );
      }
      return [...prev, { listingId, quantity: safeQty }];
    });
    showToast(`Added ${safeQty}x ${l.title} to Cart`);
  };

  const openListingCheckout = (listingId: string, qty = selectedOrderQty) => {
    requireLogin(() => {
      const l = state.listings.find((x) => x.id === listingId);
      if (!l) return;
      const safeQty = Math.max(MIN_ORDER_QTY, qty);
      const unit = Math.max(MIN_UNIT_RATE, l.pricePerAccount);
      setSelectedWalletId(syncedDefaultWalletId);
      setCoTxid("");
      setCoError("");
      setModal({
        type: "checkout",
        mode: "listing",
        targetId: listingId,
        qty: safeQty,
        title: `Checkout: ${l.title} (${safeQty} Accounts)`,
        amount: Number((unit * safeQty).toFixed(2)),
      });
    });
  };

  const openPackageCheckout = (pkgId: string) => {
    requireLogin(() => {
      const p = state.packages.find((x) => x.id === pkgId);
      if (!p) return;
      setSelectedWalletId(syncedDefaultWalletId);
      setCoTxid("");
      setCoError("");
      setModal({
        type: "checkout",
        mode: "package",
        targetId: pkgId,
        title: `Activate ${p.name}`,
        amount: p.price,
      });
    });
  };

  const openCartModal = () => {
    requireLogin(() => {
      const total = cart.reduce((s, item) => {
        const l = state.listings.find((x) => x.id === item.listingId);
        return s + (l ? Math.max(MIN_UNIT_RATE, l.pricePerAccount) * item.quantity : 0);
      }, 0);
      setSelectedWalletId(syncedDefaultWalletId);
      setCoTxid("");
      setCoError("");
      setModal({
        type: "checkout",
        mode: "cart",
        title: "Cart Crypto Checkout",
        amount: total,
      });
    });
  };

  const handleConfirmCryptoPayment = () => {
    if (!modal || modal.type !== "checkout" || !currentUser) return;
    const txHash = coTxid.trim();
    if (txHash.length < 6) {
      setCoError("Please enter a valid Transaction ID / Hash (at least 6 characters).");
      return;
    }
    setCoError("");
    const w = checkoutWallets.find((x) => x.id === selectedWalletId) || checkoutWallets[0];
    const method = w ? `${w.label} (${w.network})` : "Crypto Payment";

    if (modal.mode === "listing" && modal.targetId) {
      const l = state.listings.find((x) => x.id === modal.targetId);
      if (!l) return;
      const safeQty = Math.max(MIN_ORDER_QTY, modal.qty || MIN_ORDER_QTY);
      const unit = Math.max(MIN_UNIT_RATE, l.pricePerAccount);
      const newOrder: GtwOrder = {
        id: "ORD-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        title: l.title,
        qty: safeQty,
        total: Number((unit * safeQty).toFixed(2)),
        method,
        txHash,
        buyer: currentUser.contact,
        status: "Pending Verification",
        date: new Date().toISOString(),
      };
      saveState({
        ...state,
        orders: [newOrder, ...state.orders],
      });
      setManualOrderIds((prev) => [newOrder.id, ...prev]);
      setModal({ type: "account" });
      showToast(`Order ${newOrder.id} submitted — Payment verification in progress.`);
    } else if (modal.mode === "package" && modal.targetId) {
      const p = state.packages.find((x) => x.id === modal.targetId);
      if (!p) return;
      const newSub: GtwSubscription = {
        id: "PASS-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        packageName: p.name,
        pricePaid: p.price,
        method,
        txHash,
        buyer: currentUser.contact,
        status: "Pending Verification",
        date: new Date().toISOString(),
      };
      saveState({
        ...state,
        subscriptions: [newSub, ...state.subscriptions],
      });
      setManualOrderIds((prev) => [newSub.id, ...prev]);
      setModal({ type: "account" });
      showToast(`Pass ${newSub.id} submitted — Payment verification in progress.`);
    } else if (modal.mode === "cart") {
      const newOrders: GtwOrder[] = [];
      state.listings.forEach((l) => {
        const matched = cart.find((c) => c.listingId === l.id);
        if (!matched) return;
        newOrders.unshift({
          id: "ORD-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
          title: l.title,
          qty: matched.quantity,
          total: Number((Math.max(MIN_UNIT_RATE, l.pricePerAccount) * matched.quantity).toFixed(2)),
          method,
          txHash,
          buyer: currentUser.contact,
          status: "Pending Verification",
          date: new Date().toISOString(),
        });
      });
      saveState({
        ...state,
        orders: [...newOrders, ...state.orders],
      });
      if (newOrders.length > 0) {
        setManualOrderIds((prev) => [...newOrders.map((o) => o.id), ...prev]);
      }
      setCart([]);
      setModal({ type: "account" });
      showToast("Order submitted — Payment verification in progress.");
    }
  };

  const handleCopyAddress = async (txt: string) => {
    await copyTextSafely(txt);
    setCopiedId("checkout-addr");
    setTimeout(() => setCopiedId((prev) => (prev === "checkout-addr" ? null : prev)), 2000);
    showToast("Wallet address copied!");
  };

  const submitSellOrder = (e: FormEvent) => {
    e.preventDefault();
    requireLogin(() => {
      if (!currentUser) return;
      const nextSub: GtwSellSubmission = {
        id: "SELL-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        country: sellCountry.trim(),
        qty: Number(sellQty),
        method: sellMethod,
        address: sellAddr.trim(),
        seller: currentUser.contact,
        status: "Pending Review",
        date: new Date().toISOString(),
      };
      saveState({
        ...state,
        sellSubmissions: [nextSub, ...state.sellSubmissions],
      });
      onSendSupportToAdmin?.(
        `[Gmail Trade World Seller Batch #${nextSub.id}] Origin: ${nextSub.country} • Qty: ${nextSub.qty} • Payout: ${nextSub.method} (${nextSub.address})`
      );
      showToast("Seller batch submitted for verification & crypto payout!");
      setSellCountry("");
      setSellQty(10);
      setSellAddr("");
    });
  };

  const submitSupportTicket = (e: FormEvent) => {
    e.preventDefault();
    requireLogin(() => {
      if (!currentUser) return;
      const nextTkt: GtwTicket = {
        id: "TKT-" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        subject: tktSubject.trim(),
        msg: tktMsg.trim(),
        user: currentUser.contact,
        status: "Open",
        date: new Date().toISOString(),
      };
      saveState({
        ...state,
        tickets: [nextTkt, ...state.tickets],
      });
      onSendSupportToAdmin?.(
        `[Gmail Trade World Ticket #${nextTkt.id}] ${nextTkt.subject}: ${nextTkt.msg}`
      );
      showToast("Support ticket logged & routed to Verification Desk!");
      setTktSubject("");
      setTktMsg("");
    });
  };

  const cartQty = cart.reduce((s, c) => s + c.quantity, 0);

  const navLinks: Array<{ key: GtwPage; label: string }> = [
    { key: "home", label: "Overview" },
    { key: "buy", label: "Buy Accounts" },
    { key: "sell", label: "Sell Accounts" },
    { key: "bulk", label: "Bulk Orders" },
    { key: "verification", label: "Escrow & Trust" },
    { key: "pricing", label: "Unlimited Passes" },
    { key: "support", label: "Support" },
  ];

  const categories = [
    "all",
    "Outlook Recovery",
    "PVA",
    "Aged",
    "2FA Enabled",
    "Workspace",
    "Business / Ads",
    "Fresh",
    "Non-PVA",
  ];
  const listingCountries = ["ALL", ...Array.from(new Set(state.listings.map((l) => l.countryCode)))];
  const filteredListings = state.listings.filter(
    (l) =>
      (countryFilter === "ALL" || l.countryCode === countryFilter) &&
      (typeFilter === "all" || l.accountType === typeFilter)
  );

  const renderPackagesSection = () => {
    const activePkgs = state.packages.filter((p) => p.active);
    if (isMobileMode) {
      const focusedPkg = activePkgs[mobilePkgIdx] || activePkgs[0];
      return (
        <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-3 space-y-2.5">
          <div>
            <h2 className="text-xs font-bold text-amber-300 uppercase tracking-wide">
              {state.siteSettings.packagesSectionTitle}
            </h2>
            <p className="text-[10px] text-slate-400">
              Tap a pass to view details &amp; crypto checkout
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[#0b111b] p-1 rounded-lg border border-[#223247]">
            {activePkgs.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setMobilePkgIdx(idx)}
                className={`py-1.5 px-1 rounded-md text-center cursor-pointer ${
                  idx === mobilePkgIdx
                    ? "bg-[#1a2b42] text-cyan-300 border border-cyan-500/40"
                    : "text-slate-400"
                }`}
              >
                <div className="text-[9.5px] font-bold truncate">{p.durationLabel}</div>
                <div className="text-xs font-extrabold text-white font-mono-tabular">${p.price}</div>
              </button>
            ))}
          </div>
          {focusedPkg && (
            <div className="rounded-xl p-3 bg-[#162438] border border-cyan-400/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{focusedPkg.name}</span>
                <span className="text-[10px] font-semibold text-cyan-300">
                  {focusedPkg.badgeText || ""}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-extrabold text-white font-mono-tabular">
                  ${focusedPkg.price}
                </span>
                <span className="text-[10px] text-slate-400">/ {focusedPkg.durationLabel}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 border-t border-[#24364e] pt-2">
                {focusedPkg.features.map((f, idx) => (
                  <div key={idx} className="text-[10px] text-slate-200 truncate">
                    ✓ {f}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openPackageCheckout(focusedPkg.id)}
                className="w-full py-2 rounded-md font-bold text-xs cursor-pointer bg-[#eba01c] text-[#0c131f]"
              >
                Get {focusedPkg.durationLabel} Unlimited (${focusedPkg.price})
              </button>
            </div>
          )}
          <div className="bg-[#0e1826] border border-[#234861] rounded-lg px-3 py-2">
            <div className="text-cyan-300 text-[10px] font-bold uppercase">
              {state.siteSettings.refundGuaranteeTitle}
            </div>
            <div className="text-[10px] text-slate-300/85 truncate">
              {state.siteSettings.refundGuaranteeHeadline}
            </div>
          </div>
        </section>
      );
    }

    return (
    <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="text-base font-bold text-amber-300 uppercase tracking-wide">
          {state.siteSettings.packagesSectionTitle}
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          {state.siteSettings.packagesSectionSubtitle}
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.packages
          .filter((p) => p.active)
          .map((p) => (
            <div
              key={p.id}
              className={`rounded-xl p-5 flex flex-col justify-between ${
                p.highlighted
                  ? "bg-[#162438] border border-cyan-400/60 shadow-lg"
                  : "bg-[#172335] border border-[#263850]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">{p.name}</span>
                  <span className="text-[11px] font-semibold text-cyan-300">
                    {p.badgeText || ""}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-white font-mono-tabular">
                    ${p.price}
                  </span>
                  <span className="text-xs text-slate-400">/ {p.durationLabel}</span>
                </div>
                <p className="mt-2 text-xs text-slate-300/90">{p.tagline}</p>
                <ul className="mt-4 space-y-2 border-t border-[#24364e] pt-4">
                  {p.features.map((f, idx) => (
                    <li key={idx} className="text-xs text-slate-200">
                      ✓ {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => openPackageCheckout(p.id)}
                className={`mt-5 w-full py-2.5 rounded-md font-bold text-xs cursor-pointer ${
                  p.highlighted
                    ? "bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f]"
                    : "bg-[#239ab6] hover:bg-[#2bb0cf] text-[#08131d]"
                }`}
              >
                Get {p.durationLabel} Unlimited (${p.price})
              </button>
            </div>
          ))}
      </div>
      <div className="bg-[#0e1826] border border-[#234861] rounded-xl p-4 sm:p-5">
        <div className="text-cyan-300 text-xs font-bold uppercase tracking-wider">
          {state.siteSettings.refundGuaranteeTitle}
        </div>
        <h3 className="text-sm sm:text-base font-bold text-white mt-1">
          {state.siteSettings.refundGuaranteeHeadline}
        </h3>
        <p className="text-xs text-slate-300/85 mt-1.5">
          {state.siteSettings.refundGuaranteeBody}
        </p>
      </div>
    </section>
    );
  };

  const renderBuyPanel = () => (
    <section
      ref={buyPanelRef}
      className={`bg-[#121c2b] border border-[#223247] rounded-xl ${
        isMobileMode ? "p-3 space-y-2.5" : "p-5 sm:p-6 space-y-4"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2
              className={`${
                isMobileMode ? "text-xs" : "text-sm sm:text-base"
              } font-bold text-white tracking-tight`}
            >
              Live Gmail Stock &amp; Per-Account Pricing
            </h2>
            <p className={`${isMobileMode ? "text-[10px]" : "text-xs"} text-slate-400 mt-0.5`}>
              1 Gmail from <strong className="text-cyan-300 font-mono-tabular">${MIN_UNIT_RATE.toFixed(2)}</strong>
              {" · "}Min Order <strong className="text-amber-300 font-mono-tabular">{MIN_ORDER_QTY} Accounts</strong>
              {" · "}Selected Batch <strong className="text-white font-mono-tabular">{selectedOrderQty} Accounts</strong>
            </p>
          </div>
          {isMobileMode && (
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="bg-[#172335] border border-[#2a3d56] rounded-md px-2 py-1 text-[10.5px] text-white shrink-0"
            >
              {listingCountries.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All" : c}
                </option>
              ))}
            </select>
          )}
        </div>
        {!isMobileMode && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-[#0e1726] border border-[#243752] p-1 rounded-lg">
              {[5, 10, 25, 50].map((qtyOption) => (
                <button
                  key={qtyOption}
                  type="button"
                  onClick={() => setSelectedOrderQty(qtyOption)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedOrderQty === qtyOption
                      ? "bg-[#eba01c] text-[#0c131f]"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {qtyOption === MIN_ORDER_QTY ? `${qtyOption} (Min)` : `${qtyOption} Acc`}
                </button>
              ))}
            </div>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="bg-[#172335] border border-[#2a3d56] rounded-md px-3 py-1.5 text-xs text-white"
            >
              {listingCountries.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All Countries" : c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className={`flex ${isMobileMode ? "gap-1 overflow-x-auto scrollbar-none pb-0.5" : "flex-wrap gap-1.5"}`}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setTypeFilter(cat)}
            className={`${
              isMobileMode ? "px-2 py-1 text-[10px] whitespace-nowrap shrink-0" : "px-2.5 py-1.5 text-[11px]"
            } rounded-md font-semibold cursor-pointer ${
              typeFilter === cat
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-400/50"
                : "bg-[#172335] text-slate-300 border border-[#25364d]"
            }`}
          >
            {cat === "all" ? "All Categories" : cat}
          </button>
        ))}
      </div>

      <div className={isMobileMode ? "space-y-2 max-h-[250px] overflow-y-auto pr-0.5" : "space-y-3"}>
        {filteredListings.map((l) => {
          const unit = Math.max(MIN_UNIT_RATE, l.pricePerAccount);
          const selectedTotal = (unit * selectedOrderQty).toFixed(2);
          return (
            <div
              key={l.id}
              className={`bg-[#172335] border border-[#263850] rounded-xl flex flex-col md:flex-row md:items-center justify-between ${
                isMobileMode ? "p-2.5 gap-2" : "p-4 gap-4"
              }`}
            >
              <div className={isMobileMode ? "space-y-0.5" : "space-y-1"}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`${isMobileMode ? "text-xs" : "text-sm"} font-bold text-white`}>
                    {l.title}
                  </span>
                  <span className="text-[11px] font-medium text-cyan-300">· {l.accountType}</span>
                  <span className="text-[11px] text-slate-400 font-mono-tabular">
                    · Stock: <strong className="text-emerald-400">{l.stock}</strong>
                  </span>
                </div>
                {!isMobileMode && (
                  <div className="text-xs text-slate-400">{l.features.join(" · ")}</div>
                )}
                <div className={`${isMobileMode ? "text-[10.5px]" : "text-xs"} text-amber-300 font-mono-tabular`}>
                  1 Gmail: ${unit.toFixed(2)} · {selectedOrderQty} Accounts:{" "}
                  <strong>${selectedTotal}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => addToCart(l.id, selectedOrderQty)}
                  className={`${
                    isMobileMode ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
                  } rounded-md bg-[#1d2e45] hover:bg-[#263c5a] border border-[#344d6e] font-semibold text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer`}
                >
                  + Add {selectedOrderQty}
                </button>
                <button
                  type="button"
                  onClick={() => openListingCheckout(l.id, selectedOrderQty)}
                  className={`${
                    isMobileMode ? "flex-1 px-3 py-1.5 text-[11px]" : "px-4 py-2 text-xs"
                  } rounded-md bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-bold whitespace-nowrap shrink-0 cursor-pointer`}
                >
                  Order {selectedOrderQty} (${selectedTotal})
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const renderSellPanel = () => (
    <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-5 sm:p-6 space-y-4">
      <h2 className="text-sm sm:text-base font-bold text-white uppercase tracking-wide">
        SELL YOUR GMAIL ACCOUNTS — CRYPTO PAYOUTS
      </h2>
      <form onSubmit={submitSellOrder} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          type="text"
          required
          value={sellCountry}
          onChange={(e) => setSellCountry(e.target.value)}
          placeholder="Origin Country (e.g. USA, UK, DE)"
          className="bg-[#172335] border border-[#2a3d56] rounded-md px-3 py-2.5 text-xs text-white"
        />
        <input
          type="number"
          min={1}
          required
          value={sellQty}
          onChange={(e) => setSellQty(Number(e.target.value) || 1)}
          placeholder="Quantity"
          className="bg-[#172335] border border-[#2a3d56] rounded-md px-3 py-2.5 text-xs text-white"
        />
        <select
          value={sellMethod}
          onChange={(e) => setSellMethod(e.target.value)}
          className="bg-[#172335] border border-[#2a3d56] rounded-md px-3 py-2.5 text-xs text-white"
        >
          <option value="USDT (TRC20)">USDT (TRC20)</option>
          <option value="BTC">BTC</option>
          <option value="ETH (ERC20)">ETH (ERC20)</option>
        </select>
        <input
          type="text"
          required
          value={sellAddr}
          onChange={(e) => setSellAddr(e.target.value)}
          placeholder="Your Crypto Payout Address"
          className="bg-[#172335] border border-[#2a3d56] rounded-md px-3 py-2.5 text-xs text-white"
        />
        <button
          type="submit"
          className="md:col-span-2 py-2.5 rounded-md bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-bold text-xs cursor-pointer"
        >
          Submit Batch for Verification &amp; Crypto Payout
        </button>
      </form>
    </section>
  );

  const renderLoginPage = () => {
    const headerTitle =
      authTab === "gmail"
        ? gmailSubMode === "signup"
          ? "Create Your Account"
          : "Sign In to Your Account"
        : authTab === "phone"
        ? "Phone Number Sign Up / In"
        : "Biometric Verification";

    const headerSubtitle =
      authTab === "gmail"
        ? gmailSubMode === "signup"
          ? "Gmail Sign Up"
          : "Gmail & Password"
        : authTab === "phone"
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
        className={`relative flex-1 w-full overflow-hidden flex flex-col items-center justify-center select-none ${
          isMobileMode ? "px-2.5 py-3" : "px-3 py-5 sm:px-4 sm:py-8"
        }`}
        style={{
          background:
            "radial-gradient(circle at 26% 50%, rgba(20, 92, 152, 0.42) 0%, rgba(7, 23, 38, 0) 48%), radial-gradient(circle at 76% 62%, rgba(16, 145, 134, 0.28) 0%, rgba(6, 20, 34, 0) 50%), linear-gradient(135deg, #05111c 0%, #071929 50%, #092233 100%)"
        }}
      >
        {/* Ambient Tech Grid Overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(rgba(66, 133, 244, 0.24) 1.2px, transparent 1.2px)",
            backgroundSize: "32px 32px",
            animation: "kyc-grid-drift 10s linear infinite"
          }}
        />

        {/* Breathing Gmail-Tinted Ambient Aurora Glow Orbs */}
        <div
          className="pointer-events-none absolute -left-16 top-1/4 w-[380px] h-[380px] rounded-full bg-[#ea4335]/15 blur-3xl"
          style={{ animation: "kyc-pulse-glow 6s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute -right-16 bottom-1/4 w-[380px] h-[380px] rounded-full bg-[#4285f4]/18 blur-3xl"
          style={{ animation: "kyc-pulse-glow 7.5s ease-in-out infinite reverse" }}
        />
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-0 w-[340px] h-[220px] rounded-full bg-[#34a853]/10 blur-3xl"
          style={{ animation: "kyc-pulse-glow 8.5s ease-in-out infinite" }}
        />

        {/* Subtle Floating Gmail Envelopes visible across Mobile & Desktop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute top-6 left-5 sm:top-10 sm:left-10 opacity-25"
            style={{ animation: "kyc-float-a 5.5s ease-in-out infinite" }}
          >
            <svg width="58" height="44" viewBox="0 0 64 48" fill="none" aria-hidden="true">
              <rect x="4" y="6" width="56" height="36" rx="7" fill="#0d1b2d" stroke="#4285f4" strokeWidth="1.8" />
              <path d="M7 12L32 29L57 12" stroke="#ea4335" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7 36V12L20 22" stroke="#4285f4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M57 36V12L44 22" stroke="#34a853" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div
            className="absolute bottom-7 right-6 sm:bottom-10 sm:right-10 opacity-25"
            style={{ animation: "kyc-float-b 6.2s ease-in-out infinite" }}
          >
            <svg width="54" height="40" viewBox="0 0 64 48" fill="none" aria-hidden="true">
              <rect x="4" y="6" width="56" height="36" rx="7" fill="#0d1b2d" stroke="#fbbc05" strokeWidth="1.8" />
              <path d="M7 12L32 29L57 12" stroke="#ea4335" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="52" cy="10" r="6" fill="#34a853" />
              <path d="M49.5 10L51.3 11.8L54.8 8.3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* Desktop Background Gmail Animations */}
        {!isMobileMode && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            {/* LEFT BACKGROUND ANIMATION: Orbiting Gmail Verification Core & Floating Envelope */}
            <div
              className="hidden md:flex items-center justify-center absolute left-1/2 -translate-x-[365px] top-1/2 -translate-y-1/2 w-[340px] h-[340px]"
              style={{ animation: "kyc-float-a 6.5s ease-in-out infinite" }}
            >
              <svg
                viewBox="0 0 360 360"
                className="w-full h-full drop-shadow-[0_0_45px_rgba(66,133,244,0.34)]"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="gtwGmailLeftGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="45%" stopColor="#ea4335" stopOpacity="0.22" />
                    <stop offset="75%" stopColor="#4285f4" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="gtwGmailCardBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#162840" stopOpacity="0.96" />
                    <stop offset="100%" stopColor="#091524" stopOpacity="0.98" />
                  </linearGradient>
                </defs>

                {/* Breathing Outer Halo */}
                <circle
                  cx="180"
                  cy="180"
                  r="172"
                  fill="url(#gtwGmailLeftGlow)"
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-pulse-glow 4.8s ease-in-out infinite"
                  }}
                />

                {/* Rotating Outer Mail Ring with Google Color Nodes */}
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
                    stroke="rgba(66,133,244,0.34)"
                    strokeWidth="1.6"
                    strokeDasharray="12 8"
                  />
                  <circle cx="180" cy="38" r="6" fill="#ea4335" />
                  <circle cx="322" cy="180" r="5" fill="#4285f4" />
                  <circle cx="180" cy="322" r="5.5" fill="#34a853" />
                  <circle cx="38" cy="180" r="5" fill="#fbbc05" />
                </g>

                {/* Counter-rotating Inner Verification Ring + Orbiting Mini Envelope */}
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
                    stroke="rgba(234,67,53,0.32)"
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
                  {/* Orbiting Mini Envelope Badge */}
                  <g transform="translate(274, 108)">
                    <rect x="-15" y="-11" width="30" height="22" rx="4" fill="#0f2036" stroke="#38bdf8" strokeWidth="1.5" />
                    <path d="M-12 -7L0 2L12 -7" stroke="#fbbc05" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </g>
                  {/* Orbiting @ Symbol Node */}
                  <g transform="translate(86, 250)">
                    <circle r="13" fill="#0f2036" stroke="#34a853" strokeWidth="1.5" />
                    <text x="0" y="4.5" textAnchor="middle" fill="#86efac" fontSize="13" fontWeight="700">
                      @
                    </text>
                  </g>
                </g>

                {/* Breathing Center Gmail Envelope Emblem */}
                <g
                  style={{
                    transformOrigin: "180px 180px",
                    animation: "kyc-iris-breathe 4.2s ease-in-out infinite"
                  }}
                >
                  <rect
                    x="114"
                    y="132"
                    width="132"
                    height="96"
                    rx="16"
                    fill="url(#gtwGmailCardBg)"
                    stroke="rgba(125,211,252,0.52)"
                    strokeWidth="2"
                  />
                  {/* Classic Multi-color Gmail 'M' Envelope Fold */}
                  <path
                    d="M126 212V150L154 172"
                    stroke="#4285f4"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M234 212V150L206 172"
                    stroke="#34a853"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M126 150L180 190L234 150"
                    stroke="#ea4335"
                    strokeWidth="9.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M206 172L234 150"
                    stroke="#fbbc05"
                    strokeWidth="9.5"
                    strokeLinecap="round"
                  />
                  {/* Verified Badge */}
                  <circle cx="240" cy="136" r="14" fill="#10b981" stroke="#081322" strokeWidth="2.5" />
                  <path
                    d="M234 136L238.2 140.2L246.5 131.5"
                    stroke="#ffffff"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
            </div>

            {/* RIGHT BACKGROUND ANIMATION: Gmail Verification Shield + Live Mail Stream */}
            <div
              className="hidden md:flex items-center justify-center absolute left-1/2 translate-x-[15px] top-1/2 -translate-y-1/2 w-[355px] h-[340px]"
              style={{ animation: "kyc-float-b 7s ease-in-out infinite" }}
            >
              <svg viewBox="0 0 380 360" className="w-full h-full" fill="none" aria-hidden="true">
                <defs>
                  <path id="gtwGmailArcPath" d="M 90,165 A 90,90 0 0,1 270,165" />
                  <radialGradient id="gtwGmailRightGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#4285f4" stopOpacity="0.24" />
                    <stop offset="68%" stopColor="#34a853" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="gtwGmailScanBeam" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                    <stop offset="50%" stopColor="#7dd3fc" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id="gtwGmailShieldClip">
                    <path d="M-46 -38 L0 -58 L46 -38 V10 C46 40 24 62 0 72 C-24 62 -46 40 -46 10 Z" />
                  </clipPath>
                </defs>

                <circle
                  cx="180"
                  cy="180"
                  r="165"
                  fill="url(#gtwGmailRightGlow)"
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
                    stroke="rgba(125, 211, 252, 0.22)"
                    strokeWidth="1.2"
                    strokeDasharray="18 10"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="122"
                    stroke="rgba(234, 67, 53, 0.28)"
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
                    stroke="rgba(52, 168, 83, 0.28)"
                    strokeWidth="1.2"
                    strokeDasharray="10 6"
                  />
                  <circle
                    cx="180"
                    cy="180"
                    r="80"
                    stroke="rgba(125, 211, 252, 0.36)"
                    strokeWidth="1.6"
                    strokeDasharray="3 4"
                  />
                </g>
                <text
                  fill="rgba(125, 211, 252, 0.5)"
                  fontSize="14.5"
                  fontWeight="700"
                  letterSpacing="2.5"
                >
                  <textPath href="#gtwGmailArcPath" startOffset="50%" textAnchor="middle">
                    GMAIL VERIFIED
                  </textPath>
                </text>

                {/* Outbound Encrypted Mail Circuit Lines */}
                <line
                  x1="276"
                  y1="158"
                  x2="352"
                  y2="158"
                  stroke="rgba(125, 211, 252, 0.28)"
                  strokeWidth="1.2"
                />
                <line
                  x1="276"
                  y1="184"
                  x2="342"
                  y2="184"
                  stroke="rgba(234, 67, 53, 0.28)"
                  strokeWidth="1.2"
                />
                <g
                  style={{
                    transformOrigin: "346px 142px",
                    animation: "kyc-float-a 4s ease-in-out infinite"
                  }}
                >
                  <rect x="330" y="128" width="32" height="24" rx="5" fill="#0d1d31" stroke="#38bdf8" strokeWidth="1.4" />
                  <path d="M333 132L346 142L359 132" stroke="#ea4335" strokeWidth="2" strokeLinecap="round" />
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

                {/* Center Gmail Security Shield with Mail Envelope & Live Scan Beam */}
                <g transform="translate(180, 182)">
                  <path
                    d="M-46 -38 L0 -58 L46 -38 V10 C46 40 24 62 0 72 C-24 62 -46 40 -46 10 Z"
                    fill="rgba(14, 116, 144, 0.2)"
                    stroke="rgba(125, 211, 252, 0.52)"
                    strokeWidth="2.4"
                  />
                  <g clipPath="url(#gtwGmailShieldClip)">
                    <rect
                      x="-48"
                      y="-3"
                      width="96"
                      height="6"
                      fill="url(#gtwGmailScanBeam)"
                      style={{ animation: "kyc-scan-sweep 3.2s ease-in-out infinite" }}
                    />
                  </g>
                  {/* Mini Gmail Envelope Inside Shield */}
                  <rect
                    x="-24"
                    y="-16"
                    width="48"
                    height="34"
                    rx="6"
                    fill="#091524"
                    stroke="rgba(125, 211, 252, 0.65)"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M-20 -10L0 5L20 -10"
                    stroke="#ea4335"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M-20 12V-10"
                    stroke="#4285f4"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M20 12V-10"
                    stroke="#34a853"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <text
                    x="0"
                    y="38"
                    textAnchor="middle"
                    fill="rgba(186, 230, 253, 0.72)"
                    fontSize="12"
                    fontWeight="700"
                    letterSpacing="1.6"
                  >
                    GMAIL
                  </text>
                </g>
              </svg>
            </div>
          </div>
        )}

        {/* Centered Foreground Content: ONLY the Sign In to Your Account Popup */}
        <div className="relative z-10 w-full flex flex-col items-center justify-center">
          {/* CENTER FLOATING GLASSMORPHIC LOGIN POPUP */}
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
                  stopBiometricCam();
                  setAuthTab("gmail");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  authTab === "gmail"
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
                  stopBiometricCam();
                  setAuthTab("phone");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  authTab === "phone"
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
                  stopBiometricCam();
                  setAuthTab("biometric");
                }}
                className={`py-1.5 px-2 rounded-md text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  authTab === "biometric"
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
                  completeAuth({
                    name: operatorDisplayName || operatorEmail.split("@")[0],
                    contact: operatorEmail,
                    method: "gmail"
                  })
                }
                className="w-full mb-2.5 h-[36px] px-3 rounded-[7px] bg-[#132436]/90 hover:bg-[#193047] border border-[#2b6cb0]/60 hover:border-[#38bdf8]/70 text-sky-200 text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span className="truncate">
                  Quick Sign In as {operatorDisplayName || operatorEmail}
                </span>
              </button>
            )}

            {/* TAB 1: GMAIL SIGN IN / SIGN UP */}
            {authTab === "gmail" && (
              <div className="space-y-2.5">
                <form onSubmit={submitGmailAuth} className="space-y-2 sm:space-y-2.5">
                  {gmailSubMode === "signup" && (
                    <div>
                      <label
                        htmlFor="gtwGmailName"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        type="text"
                        id="gtwGmailName"
                        required
                        value={gName}
                        onChange={(e) => setGName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full h-[38px] sm:h-[40px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="gtwGmailEmail"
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
                        id="gtwGmailEmail"
                        required
                        value={gEmail}
                        onChange={(e) => setGEmail(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="w-full h-[38px] sm:h-[42px] pl-10 pr-4 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-[#2b6cb0]/80 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-0.5 sm:mb-1">
                      <label
                        htmlFor="gtwGmailPass"
                        className="text-[12px] sm:text-[12.5px] font-medium text-slate-200"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setGmailSubMode((prev) => (prev === "signin" ? "signup" : "signin"))
                        }
                        className="text-[11px] sm:text-[11.5px] font-medium text-[#2b82d9] hover:text-[#38bdf8] transition-colors cursor-pointer"
                      >
                        {gmailSubMode === "signin" ? "Create Account?" : "Already have account?"}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showGPass ? "text" : "password"}
                        id="gtwGmailPass"
                        required
                        value={gPass}
                        onChange={(e) => setGPass(e.target.value)}
                        placeholder="Password (min 6 chars)"
                        className="w-full h-[38px] sm:h-[42px] pl-4 pr-11 rounded-[7px] text-[13px] sm:text-[13.5px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGPass((prev) => !prev)}
                        aria-label={showGPass ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-300 hover:text-white transition-colors cursor-pointer"
                      >
                        {showGPass ? (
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
                    {gmailSubMode === "signin" ? "SIGN IN WITH GMAIL" : "SIGN UP WITH GMAIL"}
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
                  onClick={triggerDirectGmailVerify}
                  className="w-full h-[38px] sm:h-[40px] rounded-[7px] bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 text-[12.5px] sm:text-[13px] font-semibold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
                >
                  {googleGIcon}
                  <span>Continue with Gmail</span>
                </button>
              </div>
            )}

            {/* TAB 2: PHONE NUMBER OTP LOGIN */}
            {authTab === "phone" && (
              <div className="space-y-2.5">
                {phoneStep === "enter" ? (
                  <form onSubmit={submitPhoneSendOtp} className="space-y-2.5">
                    <div>
                      <label
                        htmlFor="gtwPhoneName"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Display Name (Optional)
                      </label>
                      <input
                        type="text"
                        id="gtwPhoneName"
                        value={pName}
                        onChange={(e) => setPName(e.target.value)}
                        placeholder="Your name"
                        className="w-full h-[38px] sm:h-[40px] px-3.5 rounded-[7px] text-[13px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]/40 transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="gtwPhoneInput"
                        className="block text-[12px] font-medium text-slate-200 mb-0.5 sm:mb-1"
                      >
                        Phone Number (with country code)
                      </label>
                      <div className="grid grid-cols-12 gap-2">
                        <select
                          value={pCode}
                          onChange={(e) => setPCode(e.target.value)}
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
                            id="gtwPhoneInput"
                            required
                            value={pNum}
                            onChange={(e) => setPNum(e.target.value)}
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
                  <form onSubmit={submitPhoneVerifyOtp} className="space-y-3">
                    <p className="text-[12px] text-slate-300">
                      Enter the 6-digit SMS code sent to{" "}
                      <span className="font-mono font-semibold text-sky-300">
                        {pendingPhoneValue}
                      </span>
                      .
                    </p>
                    <div>
                      <label
                        htmlFor="gtwPhoneOtp"
                        className="block text-[12px] font-medium text-slate-200 mb-1"
                      >
                        6-Digit SMS OTP Code
                      </label>
                      <input
                        type="text"
                        id="gtwPhoneOtp"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={pOtpInput}
                        onChange={(e) => setPOtpInput(e.target.value.replace(/\D/g, ""))}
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
                      onClick={() => setPhoneStep("enter")}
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
                  onClick={triggerDirectGmailVerify}
                  className="w-full h-[38px] sm:h-[40px] rounded-[7px] bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 text-[12.5px] sm:text-[13px] font-semibold flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer"
                >
                  {googleGIcon}
                  <span>Continue with Gmail</span>
                </button>
              </div>
            )}

            {/* TAB 3: BIOMETRIC LOGIN */}
            {authTab === "biometric" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="Trader Name (Optional)"
                    className="h-[36px] px-3 rounded-[7px] text-[12px] text-white placeholder-slate-400 bg-[#1c2836]/90 border border-slate-500/45 focus:border-[#38bdf8] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={bId}
                    onChange={(e) => setBId(e.target.value)}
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
                    ref={bioVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`${
                      bioVideoVisible ? "block" : "hidden"
                    } w-full h-full object-cover scale-x-[-1]`}
                  />
                  {!bioVideoVisible && (
                    <div className="flex flex-col items-center gap-1 text-sky-300">
                      <ScanFace className="w-7 h-7" />
                      <span className="text-[10px] font-semibold">Biometric Ready</span>
                    </div>
                  )}
                  {bioActive && <div className="face-laser" />}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium">
                    <span className="text-sky-300">{bioStatus}</span>
                    <span className="font-mono-tabular text-slate-300">{bioPct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#08131f] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1465c0] to-[#38bdf8] transition-all duration-100"
                      style={{ width: `${bioPct}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startBiometric("face")}
                    className="h-[38px] rounded-[7px] bg-[#1465c0] hover:bg-[#1976d2] text-white font-semibold text-[12px] tracking-wide uppercase shadow-[0_6px_18px_rgba(20,101,192,0.35)] cursor-pointer transition-all"
                  >
                    Face Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => startBiometric("fingerprint")}
                    className="h-[38px] rounded-[7px] bg-[#132436] hover:bg-[#193047] border border-slate-500/45 hover:border-[#38bdf8]/60 text-slate-100 font-semibold text-[12px] tracking-wide uppercase cursor-pointer transition-all"
                  >
                    Fingerprint
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Card Bar matching Main Software Login Footer */}
            <div className="mt-3 pt-2.5 border-t border-slate-700/50 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">Gmail • Phone • Biometric Access</span>
              <button
                type="button"
                onClick={() => navigate("home")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#132436]/90 hover:bg-[#193047] border border-slate-500/40 hover:border-[#38bdf8]/60 text-sky-300 hover:text-white font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse Shop &rarr;
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSupportPage = () => (
    <div
      className={
        isMobileMode
          ? "w-full space-y-2.5"
          : "max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6"
      }
    >
      <section
        className={`bg-[#121c2b] border border-[#223247] rounded-xl ${
          isMobileMode ? "p-3 space-y-2" : "p-6 space-y-4"
        }`}
      >
        <h1 className={isMobileMode ? "text-sm font-extrabold text-white" : "text-xl font-extrabold text-white"}>
          24/7 Global Support &amp; Escrow Desk
        </h1>
        {!isMobileMode && (
          <p className="text-xs sm:text-sm text-slate-300">{state.siteSettings.responseSla}</p>
        )}
        <div className={`grid ${isMobileMode ? "grid-cols-2 gap-2 text-[10.5px]" : "grid-cols-1 md:grid-cols-3 gap-4 text-xs"}`}>
          <div className={`bg-[#172335] border border-[#25364d] rounded-lg ${isMobileMode ? "p-2 col-span-2 flex items-center justify-between gap-2" : "p-4"}`}>
            <div className="text-slate-400">Official Telegram</div>
            <a
              href={state.siteSettings.telegramHandle}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 font-bold text-xs inline-block hover:underline truncate"
            >
              {state.siteSettings.telegramHandle}
            </a>
          </div>
          <div className={`bg-[#172335] border border-[#25364d] rounded-lg ${isMobileMode ? "p-2" : "p-4"}`}>
            <div className="text-slate-400">Support Email</div>
            <div className="text-white font-semibold mt-0.5 truncate">{state.siteSettings.supportEmail}</div>
          </div>
          <div className={`bg-[#172335] border border-[#25364d] rounded-lg ${isMobileMode ? "p-2" : "p-4"}`}>
            <div className="text-slate-400">Escrow Desk</div>
            <div className="text-white font-semibold mt-0.5 truncate">{state.siteSettings.escrowEmail}</div>
          </div>
        </div>
      </section>
      <form
        onSubmit={submitSupportTicket}
        className={`bg-[#121c2b] border border-[#223247] rounded-xl ${
          isMobileMode ? "p-3 space-y-2" : "p-6 space-y-3"
        }`}
      >
        <h2 className="text-xs sm:text-sm font-bold text-white uppercase">
          Send Direct Support / OTP Refund Ticket
        </h2>
        <input
          type="text"
          required
          value={tktSubject}
          onChange={(e) => setTktSubject(e.target.value)}
          placeholder="Order ID or Subject"
          className={`w-full bg-[#172335] border border-[#2a3d56] rounded-md px-3 ${
            isMobileMode ? "py-1.5" : "py-2.5"
          } text-xs text-white`}
        />
        <textarea
          rows={isMobileMode ? 2 : 3}
          required
          value={tktMsg}
          onChange={(e) => setTktMsg(e.target.value)}
          placeholder="Describe your request..."
          className={`w-full bg-[#172335] border border-[#2a3d56] rounded-md px-3 ${
            isMobileMode ? "py-1.5" : "py-2.5"
          } text-xs text-white`}
        />
        <button
          type="submit"
          className={`${isMobileMode ? "w-full py-2" : "px-5 py-2.5"} rounded-md bg-[#eba01c] text-[#0c131f] font-bold text-xs cursor-pointer`}
        >
          Submit Ticket
        </button>
      </form>
    </div>
  );

  const renderMainBody = () => {
    if (activePage === "login") return renderLoginPage();
    if (activePage === "support") {
      return isMobileMode ? (
        <div className="px-3 py-2.5 space-y-2.5">{renderSupportPage()}</div>
      ) : (
        renderSupportPage()
      );
    }
    if (activePage === "buy") {
      return (
        <div className={isMobileMode ? "px-2.5 py-2 space-y-2" : "max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6"}>
          {renderBuyPanel()}
        </div>
      );
    }
    if (activePage === "sell") {
      return (
        <div className={isMobileMode ? "px-2.5 py-2 space-y-2" : "max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6"}>
          {renderSellPanel()}
        </div>
      );
    }
    if (activePage === "pricing") {
      return (
        <div className={isMobileMode ? "px-2.5 py-2 space-y-2" : "max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6"}>
          {renderPackagesSection()}
        </div>
      );
    }
    if (activePage === "bulk" || activePage === "verification") {
      return (
        <div className={isMobileMode ? "px-2.5 py-2 space-y-2" : "max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6"}>
          <section className={`bg-[#121c2b] border border-[#223247] rounded-xl ${isMobileMode ? "p-3 space-y-1.5" : "p-6 space-y-3"}`}>
            <h1 className={isMobileMode ? "text-sm font-extrabold text-white" : "text-xl font-extrabold text-white"}>
              {activePage === "bulk"
                ? "Bulk Enterprise Gmail Orders"
                : "Verification, Escrow & OTP Refund"}
            </h1>
            <p className="text-[11px] sm:text-sm text-slate-300">
              Verified clean residential IP &amp; 2FA ready. Min order {MIN_ORDER_QTY} accounts from $
              {MIN_UNIT_RATE.toFixed(2)}/ea.
            </p>
          </section>
          {renderBuyPanel()}
        </div>
      );
    }

    const marketingAds = [
      {
        id: "ad-ads",
        kicker: "Google Ads & Media Buying",
        title: "Warmed Ads & Marketing Gmail",
        summary:
          "High-trust EU & USA residential accounts built for Google Ads, YouTube brand outreach, and campaign scaling.",
        rateLabel: "From $5.95 / Gmail",
        minTotalLabel: "Min 5: $29.75",
        category: "Business / Ads",
        cta: "Shop Ads Accounts",
      },
      {
        id: "ad-outreach",
        kicker: "Cold Email & Lead Outreach",
        title: "Outlook-Recovery Marketing Packs",
        summary:
          "Clean-IP Gmail batches with pre-configured Outlook recovery and SMTP/IMAP readiness for high inbox placement.",
        rateLabel: "From $4.75 / Gmail",
        minTotalLabel: "Min 5: $23.75",
        category: "Outlook Recovery",
        cta: "Browse Outreach Stock",
      },
      {
        id: "ad-aged",
        kicker: "Agency & Brand Growth",
        title: "Aged 2020–2021 Trust Gmail",
        summary:
          "Multi-year aged PVA & 2FA-enabled accounts from USA, UK, Canada & Germany for long-term marketing operations.",
        rateLabel: "From $5.40 / Gmail",
        minTotalLabel: "Min 5: $27.00",
        category: "Aged",
        cta: "View Aged Inventory",
      },
    ];

    const rateTiers = [
      {
        qty: 5,
        label: "Minimum Order",
        sub: "5 Gmail Accounts",
        perUnit: MIN_UNIT_RATE,
        sampleTitle: "Starter Batch",
      },
      {
        qty: 10,
        label: "Campaign Pack",
        sub: "10 Gmail Accounts",
        perUnit: MIN_UNIT_RATE,
        sampleTitle: "Growth Marketing",
      },
      {
        qty: 25,
        label: "Team Volume",
        sub: "25 Gmail Accounts",
        perUnit: MIN_UNIT_RATE,
        sampleTitle: "Outreach Scale",
      },
      {
        qty: 50,
        label: "Agency Bulk",
        sub: "50 Gmail Accounts",
        perUnit: MIN_UNIT_RATE,
        sampleTitle: "Enterprise Pool",
      },
    ];

    const handleSelectAdCategory = (category: string) => {
      setTypeFilter(category);
      if (isMobileMode) {
        navigate("buy");
      } else {
        setTimeout(() => {
          buyPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
      }
    };

    if (isMobileMode) {
      return (
        <div className="px-2.5 py-2 space-y-2.5">
          {/* 1. Gmail Marketing Ads (Mobile) */}
          <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-amber-300">
                Gmail Marketing Featured Ads
              </h2>
              <button
                type="button"
                onClick={() => navigate("buy")}
                className="text-[10.5px] font-semibold text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
              >
                All Stock &rarr;
              </button>
            </div>
            <div className="space-y-2">
              {marketingAds.map((ad) => (
                <div
                  key={ad.id}
                  className="bg-[#172335] border border-[#263850] rounded-lg p-2.5 space-y-1.5"
                >
                  <div className="text-[10px] text-cyan-300 font-medium">{ad.kicker}</div>
                  <div className="text-xs font-bold text-white">{ad.title}</div>
                  <p className="text-[10.5px] text-slate-300 leading-relaxed">{ad.summary}</p>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#24364e]">
                    <span className="text-[10.5px] font-mono-tabular text-amber-300 font-semibold">
                      {ad.rateLabel} · {ad.minTotalLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAdCategory(ad.category)}
                      className="px-2.5 py-1 rounded bg-[#eba01c] text-[#0c131f] font-bold text-[10px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {ad.cta}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. What is Available on Global Gmail (Mobile) */}
          <section className="bg-gradient-to-br from-[#142033] to-[#0f1928] border border-[#24364e] rounded-xl p-3 space-y-2">
            <h1 className="text-sm font-extrabold text-white tracking-tight leading-snug">
              Available on Global Gmail
            </h1>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Verified global Gmail accounts from 60+ countries are available right here—including
              Aged (2020–2021), PVA, Outlook Recovery, 2FA-Protected, Workspace Business, and Ads
              Marketing batches with instant crypto checkout and 100% OTP refund escrow.
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular pt-1">
              <div className="bg-[#101a29] border border-[#23354d] rounded-lg p-2">
                <div className="text-slate-400 text-[9.5px]">1 Gmail Price</div>
                <div className="text-sm font-extrabold text-amber-300">
                  From ${MIN_UNIT_RATE.toFixed(2)}
                </div>
              </div>
              <div className="bg-[#101a29] border border-[#23354d] rounded-lg p-2">
                <div className="text-slate-400 text-[9.5px]">Minimum Order</div>
                <div className="text-sm font-extrabold text-cyan-300">
                  {MIN_ORDER_QTY} Acc (${(MIN_UNIT_RATE * MIN_ORDER_QTY).toFixed(2)})
                </div>
              </div>
            </div>
          </section>

          {/* 3. Single Gmail Price & Min Quantity Breakdown (Mobile) */}
          <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-white">
                Gmail Rate &amp; Minimum Quantity
              </h2>
              <span className="text-[10px] font-mono-tabular text-cyan-300">
                Min {MIN_ORDER_QTY} Acc
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {rateTiers.map((tier) => (
                <button
                  key={tier.qty}
                  type="button"
                  onClick={() => setSelectedOrderQty(tier.qty)}
                  className={`p-2 rounded-lg border text-left cursor-pointer ${
                    selectedOrderQty === tier.qty
                      ? "bg-[#1a2b42] border-cyan-400/60"
                      : "bg-[#172335] border-[#25364d]"
                  }`}
                >
                  <div className="text-[10px] text-slate-400">{tier.label}</div>
                  <div className="text-xs font-bold text-white font-mono-tabular">{tier.sub}</div>
                  <div className="text-[10.5px] text-amber-300 font-mono-tabular mt-0.5">
                    ${tier.perUnit.toFixed(2)}/ea · ${(tier.perUnit * tier.qty).toFixed(2)}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {renderBuyPanel()}
        </div>
      );
    }

    return (
      <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* 1. GMAIL MARKETING ADS SECTION */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                Gmail Marketing Campaigns &amp; Featured Ads
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                High-deliverability Gmail stocks curated for email marketing, Google Ads, and agency outreach.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectAdCategory("all")}
                className="px-4 py-2 rounded-lg bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse All Accounts
              </button>
              <button
                type="button"
                onClick={() => navigate("bulk")}
                className="px-4 py-2 rounded-lg bg-[#172335] hover:bg-[#1e2f47] border border-[#2a3f5d] text-slate-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Bulk Orders
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {marketingAds.map((ad) => (
              <div
                key={ad.id}
                className="bg-[#121c2b] border border-[#23354d] hover:border-cyan-400/50 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2">
                  <div className="text-xs font-medium text-cyan-300">{ad.kicker}</div>
                  <h3 className="text-base font-bold text-white leading-snug">{ad.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{ad.summary}</p>
                </div>
                <div className="pt-3 border-t border-[#1f3047] flex items-center justify-between gap-3">
                  <div className="text-xs font-mono-tabular">
                    <div className="font-bold text-amber-300">{ad.rateLabel}</div>
                    <div className="text-[11px] text-slate-400">{ad.minTotalLabel}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectAdCategory(ad.category)}
                    className="px-3.5 py-2 rounded-lg bg-[#1b2d47] hover:bg-[#233a5b] border border-[#2e486d] text-cyan-200 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ad.cta}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. ABOUT GLOBAL GMAIL — WHAT IS AVAILABLE HERE */}
        <section className="bg-gradient-to-br from-[#142033] to-[#0f1928] border border-[#24364e] rounded-2xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Verified Global Gmail Accounts Available on {state.siteSettings.brandTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Global Gmail is a dedicated marketplace where you can source clean-IP, verified Gmail
              accounts across 60+ countries worldwide—including Aged (2020–2021), Phone Verified
              (PVA), Outlook Recovery, 2FA-Protected, Google Workspace Business, Marketing &amp; Ads
              ready, and Fresh batches. Every order is protected by crypto escrow verification and our
              100% OTP non-delivery replacement or refund guarantee.
            </p>
            <div className="text-xs text-slate-400 pt-1">
              USA · United Kingdom · Canada · Germany · Australia · France · Worldwide IPs
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs font-mono-tabular">
            <div className="bg-[#101a29] border border-[#23354d] rounded-xl p-3.5">
              <div className="text-slate-400">Active Buyers</div>
              <div className="text-lg font-extrabold text-cyan-300 mt-0.5">
                {(state.metrics.activeBuyers / 1000).toFixed(1)}K+
              </div>
            </div>
            <div className="bg-[#101a29] border border-[#23354d] rounded-xl p-3.5">
              <div className="text-slate-400">Accounts Sold</div>
              <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                {Math.round(state.metrics.accountsSold / 1000)}K+
              </div>
            </div>
            <div className="bg-[#101a29] border border-[#23354d] rounded-xl p-3.5">
              <div className="text-slate-400">Supported Countries</div>
              <div className="text-lg font-extrabold text-white mt-0.5">
                {state.metrics.supportedCountries}+ Regions
              </div>
            </div>
            <div className="bg-[#101a29] border border-[#23354d] rounded-xl p-3.5">
              <div className="text-slate-400">Single Gmail Rate</div>
              <div className="text-lg font-extrabold text-emerald-400 mt-0.5">
                From ${MIN_UNIT_RATE.toFixed(2)}
              </div>
            </div>
          </div>
        </section>

        {/* 3. SINGLE GMAIL PRICE & MINIMUM QUANTITY RATE DASHBOARD */}
        <section className="bg-[#121c2b] border border-[#223247] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Gmail Per-Account Price &amp; Minimum Order Rates
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                1 Gmail starts at <strong className="text-amber-300 font-mono-tabular">${MIN_UNIT_RATE.toFixed(2)}</strong>
                {" · "}Minimum order is <strong className="text-cyan-300 font-mono-tabular">{MIN_ORDER_QTY} Gmail Accounts</strong>
                {" "}({`$${(MIN_UNIT_RATE * MIN_ORDER_QTY).toFixed(2)} USD minimum`}). Click any quantity below to calculate &amp; order.
              </p>
            </div>
            <div className="text-xs font-mono-tabular text-slate-300 bg-[#0e1726] border border-[#243752] rounded-lg px-3.5 py-2 shrink-0">
              Base Rate: <strong className="text-amber-300">${MIN_UNIT_RATE.toFixed(2)} / Gmail</strong>
              {" · "}Min Qty: <strong className="text-cyan-300">{MIN_ORDER_QTY} Accounts</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {rateTiers.map((tier) => {
              const isActive = selectedOrderQty === tier.qty;
              const estTotal = (tier.perUnit * tier.qty).toFixed(2);
              return (
                <button
                  key={tier.qty}
                  type="button"
                  onClick={() => setSelectedOrderQty(tier.qty)}
                  className={`rounded-xl p-4 text-left border transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#17273d] border-cyan-400/70"
                      : "bg-[#172335] border-[#263850] hover:border-[#375173]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={isActive ? "text-cyan-300 font-semibold" : "text-slate-400"}>
                      {tier.label}
                    </span>
                    <span className="font-mono-tabular text-slate-400">{tier.sampleTitle}</span>
                  </div>
                  <div className="text-base font-extrabold text-white font-mono-tabular mt-1.5">
                    {tier.sub}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#24364e] flex items-baseline justify-between gap-2 font-mono-tabular">
                    <span className="text-xs text-slate-300">
                      ${tier.perUnit.toFixed(2)} / Gmail
                    </span>
                    <span className="text-sm font-extrabold text-amber-300">
                      ${estTotal}+
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto border border-[#223247] rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0e1726] text-slate-400 border-b border-[#223247]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Gmail Category</th>
                  <th className="py-2.5 px-4 font-semibold text-right">1 Gmail Price</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Min {MIN_ORDER_QTY} Accounts</th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    {selectedOrderQty} Accounts Total
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2d42] font-mono-tabular">
                {state.listings.slice(0, 6).map((item) => {
                  const unit = Math.max(MIN_UNIT_RATE, item.pricePerAccount);
                  return (
                    <tr key={item.id} className="hover:bg-[#162235] transition-colors">
                      <td className="py-2.5 px-4 font-sans font-semibold text-white">
                        {item.title}
                        <span className="text-slate-400 font-normal"> · {item.accountType}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right text-cyan-300 font-bold">
                        ${unit.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-200">
                        ${(unit * MIN_ORDER_QTY).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-amber-300 font-bold">
                        ${(unit * selectedOrderQty).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openListingCheckout(item.id, selectedOrderQty)}
                          className="px-3 py-1 rounded bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-sans font-bold text-[11px] whitespace-nowrap cursor-pointer"
                        >
                          Order {selectedOrderQty}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {renderBuyPanel()}
        {renderSellPanel()}
      </div>
    );
  };

  const selectedWallet =
    checkoutWallets.find((w) => w.id === selectedWalletId) || checkoutWallets[0] || null;

  return (
    <div
      ref={rootScrollRef}
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" }}
      className="min-h-full flex flex-col bg-[#0b111b] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200 select-text relative"
    >
      {/* HEADER / NAVBAR */}
      <header className="sticky top-0 z-30 bg-[#0e1624]/95 backdrop-blur-md border-b border-[#1d2b40]">
        <div className={`max-w-[1320px] mx-auto px-3 sm:px-4 flex items-center justify-between gap-2 ${isMobileMode ? "h-[46px]" : "h-[60px]"}`}>
          <button
            type="button"
            onClick={handleBrandTap}
            className="flex items-center gap-2 text-left shrink-0 group cursor-pointer focus:outline-none select-none"
          >
            <div className="w-8 h-8 rounded-lg bg-[#152236] border border-[#263954] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-6 h-6" aria-hidden="true">
                <circle
                  cx="17"
                  cy="17"
                  r="10.5"
                  fill="#183252"
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                />
                <ellipse
                  cx="17"
                  cy="17"
                  rx="5"
                  ry="10.5"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="1.1"
                />
                <line x1="6.5" y1="17" x2="27.5" y2="17" stroke="#38bdf8" strokeWidth="1.1" />
                <rect
                  x="13"
                  y="15"
                  width="14"
                  height="10"
                  rx="2"
                  fill="#f8fafc"
                  stroke="#0f172a"
                  strokeWidth="1"
                />
                <path
                  d="M13 16.2l7 4.8 7-4.8"
                  fill="none"
                  stroke="#eba01c"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="text-[12.5px] font-bold tracking-tight text-white whitespace-nowrap group-hover:text-cyan-200 transition-colors">
                {state.siteSettings.brandTitle}
              </div>
              <div className="text-[9px] text-slate-400 whitespace-nowrap">
                {state.siteSettings.brandSubtitle}
              </div>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-2.5">
            {navLinks.map((l) => (
              <button
                key={l.key}
                type="button"
                onClick={() => navigate(l.key)}
                className={`text-[11px] font-medium py-1.5 border-b-2 cursor-pointer whitespace-nowrap ${
                  activePage === l.key
                    ? "text-cyan-300 border-cyan-400 font-semibold"
                    : "text-slate-300 border-transparent hover:text-white"
                }`}
              >
                {l.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {cartQty > 0 && (
              <button
                type="button"
                onClick={openCartModal}
                className="flex items-center gap-1 bg-[#162234] hover:bg-[#1b2a40] border border-cyan-500/40 rounded-md px-2 py-1.5 text-[11px] text-cyan-300 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="font-bold font-mono-tabular">{cartQty}</span>
              </button>
            )}

            {currentUser && (
              <button
                type="button"
                onClick={() => setModal({ type: "account" })}
                className="flex items-center gap-1 bg-[#142033] hover:bg-[#1b2d47] border border-[#2a3f5d] rounded-md px-2 py-1.5 text-[11px] font-semibold text-amber-300 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Orders</span>
                {userOrders.length + userSubscriptions.length > 0 && (
                  <span className="px-1 rounded bg-amber-400/20 text-amber-200 font-bold text-[10px] font-mono-tabular">
                    {userOrders.length + userSubscriptions.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (currentUser) setModal({ type: "account" });
                else navigate("login");
              }}
              className="bg-[#17263c] hover:bg-[#1f3350] border border-[#2c4362] text-cyan-200 font-semibold text-[11px] px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer"
            >
              {currentUser ? `${currentUser.name.split(" ")[0]}` : "Sign Up / Sign In"}
            </button>

            <button
              type="button"
              onClick={() => navigate("sell")}
              className="hidden sm:inline-flex bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-bold text-[11px] px-2.5 py-1.5 rounded-md whitespace-nowrap cursor-pointer"
            >
              Sell Accounts
            </button>

            {!isMobileMode && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2 rounded-md text-slate-300 hover:text-white hover:bg-[#162234] cursor-pointer flex items-center justify-center"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {isMobileMode && (
          <div className="border-t border-[#1d2b40] bg-[#0c1421] px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {[
              { key: "home" as const, label: "Overview" },
              { key: "buy" as const, label: "Buy" },
              { key: "sell" as const, label: "Sell" },
              { key: "pricing" as const, label: "Passes" },
              { key: "bulk" as const, label: "Bulk" },
              { key: "support" as const, label: "Support" }
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.key)}
                className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  activePage === item.key
                    ? "bg-[#1c324e] text-cyan-300 border border-cyan-500/40"
                    : "bg-[#142033] text-slate-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {mobileMenuOpen && !isMobileMode && (
          <div className="lg:hidden border-t border-[#1d2b40] bg-[#101928] px-4 py-3 flex flex-wrap gap-2">
            {navLinks.map((l) => (
              <button
                key={l.key}
                type="button"
                onClick={() => navigate(l.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                  activePage === l.key
                    ? "bg-[#1c324e] text-cyan-300"
                    : "bg-[#162234] text-slate-300"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* MANUAL ORDER STATUS BAR (Shown only after the user manually places an order) */}
      {currentUser && manualOrderIds.length > 0 && (() => {
        const manualIdSet = new Set(manualOrderIds);
        const sessionOrders = userOrders.filter((o) => manualIdSet.has(o.id));
        const sessionSubs = userSubscriptions.filter((s) => manualIdSet.has(s.id));
        const approvedWithCode =
          sessionOrders.find((o) => o.status === "Delivered" && o.activationCode) ||
          sessionSubs.find((s) => s.status === "Active" && s.activationCode);
        const processingCount =
          sessionOrders.filter((o) => o.status === "Pending Verification").length +
          sessionSubs.filter((s) => s.status === "Pending Verification").length;
        const failedCount =
          sessionOrders.filter((o) => o.status === "Declined").length +
          sessionSubs.filter((s) => s.status === "Declined").length;

        if (!approvedWithCode && processingCount === 0 && failedCount === 0) return null;

        return (
          <div className="border-b border-[#1d2b40] bg-[#0d1726]">
            <div className="max-w-[1320px] mx-auto px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {processingCount > 0 ? (
                <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    Order Processing ({processingCount}) — Verifying payment confirmation...
                  </span>
                </div>
              ) : approvedWithCode ? (
                <div className="flex items-center gap-1.5 text-emerald-300 font-bold min-w-0">
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    Order Confirmed! Activation Code:{" "}
                    <strong className="font-mono text-white">
                      {approvedWithCode.activationCode}
                    </strong>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-rose-300 font-bold">
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Payment Failed ({failedCount})</span>
                </div>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                {approvedWithCode?.activationCode && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        approvedWithCode.activationCode!,
                        `bar-code-${approvedWithCode.id}`,
                        "Activation Code"
                      )
                    }
                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[10px] font-bold cursor-pointer"
                  >
                    {copiedId === `bar-code-${approvedWithCode.id}` ? "Copied" : "Copy Code"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModal({ type: "account" })}
                  className="px-2.5 py-0.5 rounded bg-[#1a2b42] border border-cyan-500/40 text-cyan-200 text-[10px] font-bold cursor-pointer"
                >
                  View Order
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex flex-col">{renderMainBody()}</main>

      {/* FOOTER */}
      <footer className={`border-t border-[#192639] bg-[#0a1019] text-slate-400 ${isMobileMode ? "py-2 px-3 text-[10px]" : "py-5 px-4 sm:px-6 text-xs"}`}>
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            &copy; {new Date().getFullYear()} {state.siteSettings.brandTitle} &bull; Verified Global
            Gmail Marketplace
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={state.siteSettings.telegramHandle}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 hover:text-cyan-200 font-semibold"
            >
              Telegram Support
            </a>
            <button
              type="button"
              onClick={() => navigate("pricing")}
              className="hover:text-white cursor-pointer"
            >
              Unlimited Plans
            </button>
            <button
              type="button"
              onClick={() => navigate("verification")}
              className="hover:text-white cursor-pointer"
            >
              Escrow &amp; Trust
            </button>
            <button
              type="button"
              onClick={() => navigate("support")}
              className="hover:text-white cursor-pointer"
            >
              Support Desk
            </button>
          </div>
        </div>
      </footer>

      {/* MODALS */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          {modal.type === "checkout" && (
            <div className="w-full max-w-lg bg-[#121c2b] border border-[#263852] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white truncate">{modal.title}</h3>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-7 h-7 rounded-lg bg-[#1a273b] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close checkout"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between bg-[#0e1726] border border-[#243752] rounded-xl px-3.5 py-2.5">
                <span className="text-xs text-slate-300 font-medium">Total Crypto Due</span>
                <span className="text-sm font-extrabold text-amber-300 font-mono-tabular">
                  ${Number(modal.amount).toFixed(2)} USD
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {checkoutWallets.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedWalletId(item.id)}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold cursor-pointer border flex items-center justify-center gap-1.5 ${
                      item.id === selectedWallet?.id
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                        : "bg-[#172335] border-[#293d58] text-slate-300 hover:border-[#3b567a]"
                    }`}
                  >
                    {item.coinId && <CryptoCoinBadge currencyId={item.coinId} size="sm" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
              {selectedWallet && (
                <div className="bg-[#0e1726] border border-[#243752] rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
                  <div className="bg-white p-2 rounded-lg shrink-0 flex items-center justify-center">
                    {selectedWallet.qrImageUrl ? (
                      <img
                        src={selectedWallet.qrImageUrl}
                        alt={selectedWallet.label}
                        className="w-[132px] h-[132px] object-contain"
                      />
                    ) : (
                      <QRCodeSVG
                        value={selectedWallet.address}
                        size={132}
                        fgColor="#0b111b"
                        bgColor="#ffffff"
                      />
                    )}
                  </div>
                  <div className="space-y-2 min-w-0 w-full">
                    <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {selectedWallet.label} &mdash; {selectedWallet.network}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono-tabular text-white break-all bg-[#162235] p-2 rounded border border-[#273b57] select-all">
                      {selectedWallet.address}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 truncate">
                        {selectedWallet.note}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyAddress(selectedWallet.address)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1d2e45] text-[11px] text-amber-300 font-semibold hover:bg-[#253a57] cursor-pointer shrink-0"
                      >
                        {copiedId === "checkout-addr" ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === "checkout-addr" ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300">
                  Transaction ID / Hash (Required for Verification)
                </label>
                <input
                  type="text"
                  required
                  value={coTxid}
                  onChange={(e) => {
                    setCoTxid(e.target.value);
                    if (coError) setCoError("");
                  }}
                  placeholder="Paste your blockchain TXID / Hash..."
                  className="w-full bg-[#172335] border border-[#2a3d56] focus:border-cyan-400 focus:outline-none rounded-lg px-3 py-2 text-xs text-white font-mono-tabular"
                />
                {coError && (
                  <p className="text-[11px] font-semibold text-rose-400">{coError}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleConfirmCryptoPayment}
                className="w-full py-2.5 rounded-lg bg-[#eba01c] hover:bg-[#f5ad2b] text-[#0c131f] font-bold text-xs cursor-pointer"
              >
                Submit Payment &amp; Verify TXID
              </button>
            </div>
          )}

          {modal.type === "direct-gmail" && (
            <div className="w-full max-w-md bg-[#121c2b] border border-cyan-400/40 rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Verify Google / Gmail Account</h3>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-7 h-7 rounded-lg bg-[#1a273b] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300">
                Enter your Gmail address to complete direct verification and enter the marketplace.
              </p>
              <form onSubmit={confirmDirectGmailModal} className="space-y-3">
                <input
                  type="email"
                  required
                  value={dgEmail}
                  onChange={(e) => setDgEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-[#172335] border border-[#2a3d56] text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs cursor-pointer"
                >
                  Verify &amp; Enter Marketplace
                </button>
              </form>
            </div>
          )}

          {modal.type === "account" && currentUser && (
            <div className="w-full max-w-xl bg-[#121c2b] border border-[#263852] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Trader Account, Passes &amp; Orders
                </h3>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-7 h-7 rounded-lg bg-[#1a273b] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-[#172335] border border-[#25364d] rounded-lg p-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-white">{currentUser.name}</div>
                  <div className="text-cyan-300">
                    {currentUser.contact} ({currentUser.method})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    signOutUser();
                  }}
                  className="px-3 py-1.5 rounded bg-rose-500/20 text-rose-200 font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              </div>

              {userSubscriptions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-cyan-300 uppercase">
                    Unlimited Passes ({userSubscriptions.length})
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {userSubscriptions.map((sub) => (
                      <div
                        key={sub.id}
                        className="bg-[#172335] border border-[#25364d] rounded-lg p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {sub.packageName} (${sub.pricePaid})
                            </div>
                            <div className="text-[10.5px] text-slate-400 font-mono truncate">
                              {sub.id} &bull; TXID: {sub.txHash}
                            </div>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              sub.status === "Active"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : sub.status === "Declined"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {sub.status === "Pending Verification" && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            {sub.status === "Declined" && <XCircle className="w-3 h-3" />}
                            {sub.status === "Active" && <CheckCircle2 className="w-3 h-3" />}
                            <span>
                              {sub.status === "Pending Verification"
                                ? "Processing"
                                : sub.status === "Declined"
                                  ? "Payment Failed"
                                  : sub.status}
                            </span>
                          </span>
                        </div>

                        {sub.status === "Active" && sub.activationCode && (
                          <div className="bg-[#0e1726] border border-emerald-500/35 rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-emerald-300 truncate">
                              <KeyRound className="w-3 h-3 shrink-0" />
                              <span>Activation Code: </span>
                              <strong className="text-white">{sub.activationCode}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  sub.activationCode!,
                                  `sub-code-${sub.id}`,
                                  "Activation Code"
                                )
                              }
                              className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold cursor-pointer shrink-0"
                            >
                              {copiedId === `sub-code-${sub.id}` ? "Copied" : "Copy"}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 uppercase">
                  Gmail Account Orders ({userOrders.length})
                </div>
                <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
                  {userOrders.length === 0 ? (
                    <div className="text-slate-400 bg-[#172335] border border-[#25364d] rounded-lg p-4 text-center">
                      No Gmail orders placed yet.
                    </div>
                  ) : (
                    userOrders.map((o) => (
                      <div
                        key={o.id}
                        className="bg-[#172335] border border-[#25364d] rounded-lg p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {o.id} &bull; {o.qty}x {o.title}
                            </div>
                            <div className="text-[10.5px] text-slate-400 font-mono truncate">
                              TXID: {o.txHash || "Pending"} &bull; {o.method}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                o.status === "Delivered"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : o.status === "Declined"
                                    ? "bg-rose-500/20 text-rose-300"
                                    : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {o.status === "Delivered" ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : o.status === "Declined" ? (
                                <XCircle className="w-3 h-3" />
                              ) : (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              )}
                              <span>
                                {o.status === "Pending Verification"
                                  ? "Processing"
                                  : o.status === "Declined"
                                    ? "Payment Failed"
                                    : o.status}
                              </span>
                            </span>
                            <span className="text-amber-300 font-bold font-mono-tabular">
                              ${Number(o.total).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {o.status === "Declined" && (
                          <div className="bg-rose-950/50 border border-rose-500/35 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold text-rose-300">
                            Payment Failed — Rejected by administrator.
                          </div>
                        )}

                        {o.status === "Delivered" && o.activationCode && (
                          <div className="bg-[#0e1726] border border-emerald-500/40 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-emerald-300 truncate">
                              <KeyRound className="w-3.5 h-3.5 shrink-0" />
                              <span>Activation Code: </span>
                              <strong className="text-white">{o.activationCode}</strong>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  o.activationCode!,
                                  `ord-code-${o.id}`,
                                  "Activation Code"
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold cursor-pointer shrink-0"
                            >
                              {copiedId === `ord-code-${o.id}` ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedId === `ord-code-${o.id}` ? "Copied" : "Copy Code"}</span>
                            </button>
                          </div>
                        )}

                        {o.status === "Delivered" && o.deliveredCredentials && (
                          <div className="bg-[#0e1726] border border-emerald-500/35 rounded-lg p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-emerald-300">
                                Delivered Gmail Credentials
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    o.deliveredCredentials!,
                                    `cred-${o.id}`,
                                    "Credentials"
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold cursor-pointer"
                              >
                                {copiedId === `cred-${o.id}` ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>
                                  {copiedId === `cred-${o.id}` ? "Copied" : "Copy Accounts"}
                                </span>
                              </button>
                            </div>
                            <pre className="text-[10.5px] font-mono text-slate-200 whitespace-pre-wrap break-all select-all max-h-28 overflow-y-auto">
                              {o.deliveredCredentials}
                            </pre>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TOAST */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[60] bg-[#152438] border border-cyan-400/50 text-cyan-100 text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl max-w-sm">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
