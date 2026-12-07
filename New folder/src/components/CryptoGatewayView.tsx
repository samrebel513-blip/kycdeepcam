import { useState, useRef, useEffect, FormEvent, ChangeEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Copy,
  Check,
  Upload,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  Headphones,
  Info,
  HelpCircle,
  FileText,
  ChevronDown,
  ShieldCheck,
  XCircle,
  KeyRound
} from "lucide-react";
import {
  CRYPTO_WALLETS,
  SUBSCRIPTION_PLANS,
  ORDER_WAIT_MS,
  CryptoCurrencyId,
  CryptoWalletOption,
  SubscriptionPlanOption,
  CryptoOrderRecord,
  copyTextSafely
} from "../data/cryptoWallets";
import CryptoCoinBadge from "./CryptoCoinBadge";

interface CryptoGatewayViewProps {
  selectedPlanId: SubscriptionPlanOption["id"];
  selectedCurrencyId: CryptoCurrencyId;
  wallets?: CryptoWalletOption[];
  activeOrder: CryptoOrderRecord | null;
  onSelectCurrency: (currencyId: CryptoCurrencyId) => void;
  onReturnToPlans: () => void;
  onSubmitOrder: (payload: {
    planId: SubscriptionPlanOption["id"];
    currencyId: CryptoCurrencyId;
    txid: string;
    deliveryContact: string;
    screenshotPreview?: string;
  }) => void;
  onActivateKey?: (keyString: string) => Promise<{ ok: boolean; message: string }>;
  onOpenSupport: () => void;
  isMobileMode?: boolean;
}

export default function CryptoGatewayView({
  selectedPlanId,
  selectedCurrencyId,
  wallets = CRYPTO_WALLETS,
  activeOrder,
  onSelectCurrency,
  onReturnToPlans,
  onSubmitOrder,
  onActivateKey,
  onOpenSupport,
  isMobileMode = false
}: CryptoGatewayViewProps) {
  const plan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[0];
  const wallet =
    wallets.find((w) => w.id === selectedCurrencyId) || wallets[2] || CRYPTO_WALLETS[2];

  const [copiedAddress, setCopiedAddress] = useState(false);
  const [copiedLicense, setCopiedLicense] = useState(false);
  const [activationFeedback, setActivationFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isActivatingKey, setIsActivatingKey] = useState(false);
  const [txid, setTxid] = useState("");
  const [deliveryContact, setDeliveryContact] = useState("");
  const [screenshotPreview, setScreenshotPreview] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [submitSuccessToast, setSubmitSuccessToast] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [mobileStepTab, setMobileStepTab] = useState<"pay" | "submit" | "track">(
    activeOrder && activeOrder.status !== "placed" ? "track" : "pay"
  );
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (
      activeOrder &&
      (activeOrder.status === "submitted" ||
        activeOrder.status === "verifying" ||
        activeOrder.status === "approved" ||
        activeOrder.status === "completed" ||
        activeOrder.status === "declined")
    ) {
      setMobileStepTab("track");
    }
  }, [activeOrder?.id, activeOrder?.status]);

  useEffect(() => {
    if (
      !activeOrder ||
      (activeOrder.status !== "approved" && activeOrder.status !== "completed")
    ) {
      return;
    }
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeOrder?.id, activeOrder?.status, activeOrder?.approvedAt]);

  const handleCopyWallet = async () => {
    const ok = await copyTextSafely(wallet.address);
    if (ok) {
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    }
  };

  const handleCopyLicense = async (key: string) => {
    const ok = await copyTextSafely(key);
    if (ok) {
      setCopiedLicense(true);
      setTimeout(() => setCopiedLicense(false), 2000);
    }
  };

  const handleScreenshotChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        setScreenshotPreview(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTxid = txid.trim();
    const cleanContact = deliveryContact.trim();
    if (!cleanTxid) {
      setFormError("Please enter your Transaction ID (TXID / TRX).");
      return;
    }
    if (!cleanContact) {
      setFormError("Please enter your Telegram username or email for delivery.");
      return;
    }
    setFormError("");
    onSubmitOrder({
      planId: plan.id,
      currencyId: wallet.id,
      txid: cleanTxid,
      deliveryContact: cleanContact,
      screenshotPreview: screenshotPreview || undefined
    });
    setTxid("");
    setDeliveryContact("");
    setSubmitSuccessToast(true);
    setTimeout(() => setSubmitSuccessToast(false), 4000);
  };

  const handleActivateDirect = async (key: string) => {
    if (!onActivateKey) return;
    setIsActivatingKey(true);
    try {
      const res = await onActivateKey(key);
      setActivationFeedback(res);
    } finally {
      setIsActivatingKey(false);
    }
  };

  const orderStatus = activeOrder?.status || "placed";
  const isDeclined = orderStatus === "declined";
  const isProcessing = orderStatus === "submitted" || orderStatus === "verifying";
  const approvedMs = activeOrder?.approvedAt ? Date.parse(activeOrder.approvedAt) : NaN;
  const waitEndsAtMs = Number.isFinite(approvedMs) ? approvedMs + ORDER_WAIT_MS : 0;
  const remainingWaitMs = waitEndsAtMs > 0 ? Math.max(0, waitEndsAtMs - nowMs) : 0;
  const isKeyReadyToShow =
    (orderStatus === "completed" || orderStatus === "approved") && Boolean(activeOrder?.licenseKey);
  const isWaitingThreeMinutes =
    orderStatus === "approved" && !activeOrder?.licenseKey && remainingWaitMs > 0;

  const remainingTotalSecs = Math.ceil(remainingWaitMs / 1000);
  const waitMins = Math.floor(remainingTotalSecs / 60)
    .toString()
    .padStart(2, "0");
  const waitSecs = (remainingTotalSecs % 60).toString().padStart(2, "0");
  const waitProgressPct =
    waitEndsAtMs > 0
      ? Math.min(100, Math.max(0, Math.round(((ORDER_WAIT_MS - remainingWaitMs) / ORDER_WAIT_MS) * 100)))
      : 100;

  const step2Done =
    orderStatus === "submitted" ||
    orderStatus === "verifying" ||
    orderStatus === "approved" ||
    orderStatus === "completed" ||
    isDeclined;
  const step3Active = isProcessing;
  const step3Done = orderStatus === "approved" || orderStatus === "completed";
  const step4Active = isWaitingThreeMinutes;
  const step4Done = isKeyReadyToShow;

  const formattedNow = activeOrder
    ? new Date(activeOrder.createdAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      })
    : new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });

  if (isMobileMode) {
    return (
      <div className="space-y-2 select-none">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onReturnToPlans}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Plans</span>
          </button>
          <div className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[10.5px] font-extrabold text-blue-700">
            {plan.name} · ${plan.price.toFixed(0)} {wallet.shortLabel}
          </div>
          <button
            type="button"
            onClick={onOpenSupport}
            className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-600 cursor-pointer"
          >
            <Headphones className="w-3.5 h-3.5 text-sky-600" />
            <span>Help</span>
          </button>
        </div>

        {/* 3-Step Mobile Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
          {[
            { id: "pay" as const, label: "1. Pay QR" },
            { id: "submit" as const, label: "2. Submit TXID" },
            { id: "track" as const, label: "3. Track & Key" }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileStepTab(tab.id)}
              className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-extrabold transition-all cursor-pointer ${
                mobileStepTab === tab.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* STEP 1: PAY & QR */}
        {mobileStepTab === "pay" && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-2.5 shadow-2xs space-y-2">
            <div className="grid grid-cols-5 gap-1">
              {wallets.map((item) => {
                const isActive = item.id === wallet.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectCurrency(item.id)}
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

            <div className="bg-[#050608] text-white rounded-xl p-2.5 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-extrabold">{wallet.depositTitle}</span>
                <span className="text-slate-300 font-semibold">{wallet.network}</span>
              </div>

              <div className="flex flex-col items-center">
                <div className="bg-white p-2 rounded-xl relative inline-flex items-center justify-center">
                  {wallet.qrImageUrl ? (
                    <img
                      src={wallet.qrImageUrl}
                      alt={`${wallet.depositTitle} Scanner`}
                      className="w-[116px] h-[116px] object-contain rounded"
                    />
                  ) : (
                    <>
                      <QRCodeSVG
                        value={wallet.address}
                        size={116}
                        level="H"
                        bgColor="#ffffff"
                        fgColor="#111827"
                        includeMargin={false}
                      />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-7 h-7 rounded-full bg-white p-0.5 shadow-sm flex items-center justify-center">
                          <CryptoCoinBadge currencyId={wallet.id} size="sm" />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="bg-[#181a1f] border border-white/10 rounded-xl p-2 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 text-[10.5px] font-mono text-white truncate">
                  {wallet.address}
                </div>
                <button
                  type="button"
                  onClick={handleCopyWallet}
                  className="px-2.5 py-1 rounded-full bg-[#23262d] border border-white/15 text-[10px] font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedAddress ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedAddress ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileStepTab("submit")}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white text-xs font-extrabold cursor-pointer"
            >
              Next: Submit TXID &rarr;
            </button>
          </div>
        )}

        {/* STEP 2: SUBMIT PAYMENT DETAILS */}
        {mobileStepTab === "submit" && (
          <form
            onSubmit={(e) => {
              handleSubmit(e);
              if (txid.trim() && deliveryContact.trim()) {
                setMobileStepTab("track");
              }
            }}
            className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs space-y-2.5"
          >
            {formError && (
              <div className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                {formError}
              </div>
            )}
            <div>
              <label className="block text-[10.5px] font-bold text-slate-700 mb-1">
                Transaction ID (TXID / TRX):
              </label>
              <input
                type="text"
                value={txid}
                onChange={(e) => setTxid(e.target.value)}
                placeholder="e.g., e4b2d56...7a9f"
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
                  onChange={handleScreenshotChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => screenshotInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-[10.5px] font-semibold text-slate-600 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400" />
                  <span>{screenshotPreview ? "Screenshot attached" : "Upload screenshot"}</span>
                </button>
                {screenshotPreview && (
                  <img
                    src={screenshotPreview}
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
                value={deliveryContact}
                onChange={(e) => setDeliveryContact(e.target.value)}
                placeholder="e.g., @user_name or email"
                maxLength={120}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white text-xs font-extrabold cursor-pointer"
            >
              Submit Payment Details
            </button>
          </form>
        )}

        {/* STEP 3: TRACK & DELIVERY KEY BOX */}
        {mobileStepTab === "track" && (
          <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between text-[11px] border-b border-slate-100 pb-2">
              <span className="font-extrabold text-slate-900">{plan.summaryTitle}</span>
              <span className="font-mono font-bold text-blue-600">${plan.price.toFixed(2)}</span>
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
                  isDeclined
                    ? "bg-red-50 text-red-700 border-red-200"
                    : step3Done
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : step3Active
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-slate-50 text-slate-400 border-slate-200"
                }`}
              >
                {isDeclined ? "Payment Failed" : step3Done ? "3. Approved" : "3. Processing"}
              </div>
              <div
                className={`p-1.5 rounded-lg border ${
                  step4Done
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : step4Active
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : "bg-slate-50 text-slate-400 border-slate-200"
                }`}
              >
                {step4Done ? "4. Code Ready" : step4Active ? "Preparing" : "4. Activation"}
              </div>
            </div>

            <div
              className={`rounded-xl border p-2.5 space-y-2 ${
                isDeclined
                  ? "bg-red-50/80 border-red-200"
                  : isKeyReadyToShow
                    ? "bg-emerald-50/70 border-emerald-200"
                    : isWaitingThreeMinutes
                      ? "bg-sky-50/90 border-sky-300"
                      : isProcessing
                        ? "bg-amber-50/70 border-amber-200"
                        : "bg-slate-50 border-slate-200/80"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-900">
                <Package className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>
                  Delivery Box (
                  {isDeclined
                    ? "Payment Failed"
                    : isKeyReadyToShow
                      ? "Approved & Activation Code Ready"
                      : isWaitingThreeMinutes
                        ? "Approved • Finalizing Key"
                        : isProcessing
                          ? "Processing"
                          : "Ready for Payment"}
                  )
                </span>
              </div>

              {isDeclined ? (
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 border border-red-200 text-red-700 text-[10px] font-extrabold uppercase">
                    <XCircle className="w-3 h-3" />
                    <span>Payment Failed</span>
                  </div>
                  <p className="text-[10.5px] text-red-700 font-medium">
                    Payment Failed — Rejected by administrator. Please double-check your TXID or contact support.
                  </p>
                </div>
              ) : isWaitingThreeMinutes ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] font-extrabold text-sky-900">
                    <span>Finalizing Activation Code...</span>
                    {remainingWaitMs > 0 && (
                      <span className="px-2 py-0.5 rounded bg-sky-600 text-white font-mono tabular-nums">
                        {waitMins}:{waitSecs}
                      </span>
                    )}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-blue-600"
                      style={{ width: `${waitProgressPct}%` }}
                    />
                  </div>
                </div>
              ) : isKeyReadyToShow && activeOrder?.licenseKey ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-700">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>Activation Code Issued Instantly:</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5">
                    <span className="text-[11px] font-mono font-extrabold text-slate-900 truncate">
                      {activeOrder.licenseKey}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLicense(activeOrder.licenseKey!)}
                      className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>{copiedLicense ? "Copied" : "Copy Code"}</span>
                    </button>
                  </div>
                  {onActivateKey && (
                    <button
                      type="button"
                      disabled={isActivatingKey}
                      onClick={() => handleActivateDirect(activeOrder.licenseKey!)}
                      className="w-full py-1.5 rounded-lg bg-slate-900 text-amber-300 text-[10.5px] font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {isActivatingKey ? "Activating..." : "Activate Code Now"}
                    </button>
                  )}
                  {activationFeedback && (
                    <div
                      className={`text-[10px] font-bold px-2 py-1 rounded ${
                        activationFeedback.ok
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {activationFeedback.message}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {isProcessing && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-extrabold">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Processing</span>
                    </div>
                  )}
                  <p className="text-[10px] text-slate-600 leading-snug">
                    {isProcessing
                      ? "Payment Processing — Reviewing in Admin Panel in real time. Once approved, your Activation Code appears right here immediately."
                      : "Submit your TXID above. Once Admin approves your order, your Activation Code will appear right inside this box."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 select-none">
      {/* Top Return & Title */}
      <div>
        <button
          type="button"
          onClick={onReturnToPlans}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Plans</span>
        </button>
        <h1 className="text-[20px] font-black text-slate-900 tracking-tight leading-tight">
          Submit &amp; Tracking Gateway: Crypto Purchase
        </h1>
      </div>

      {/* Main 2-Column Gateway Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* LEFT COLUMN: Wallet Selection, QR Scanner Card & Payment Submission */}
        <div className="lg:col-span-7 space-y-3">
          {/* Card 1 & 2: Currency Selector + Dark Deposit Scanner Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
            <div>
              <div className="text-[12.5px] font-extrabold text-slate-900 mb-2">
                1. Select Deposited Currency
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {wallets.map((item) => {
                  const isActive = item.id === wallet.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectCurrency(item.id)}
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
                  2. {wallet.depositTitle} ({wallet.network})
                </div>
                <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Scanner Active</span>
                </span>
              </div>

              {/* Exact Dark Wallet Design matching the 5 uploaded deposit screens */}
              <div className="bg-[#050608] text-white rounded-2xl p-4 border border-slate-800 shadow-lg space-y-3.5">
                {/* Deposit Screen Top Header */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={onReturnToPlans}
                    className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Back to plans"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2">
                    <CryptoCoinBadge currencyId={wallet.id} size="sm" />
                    <span className="text-sm font-extrabold tracking-tight text-white">
                      {wallet.depositTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-300">
                    <button
                      type="button"
                      onClick={onOpenSupport}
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

                {/* Network Row */}
                <div className="flex items-center justify-center gap-1.5 text-xs">
                  <span className="text-slate-400 font-medium">Network:</span>
                  <span className="text-white font-bold inline-flex items-center gap-1">
                    {wallet.network}
                    <ChevronDown className="w-3 h-3 text-slate-300" />
                  </span>
                </div>

                {/* Real Scannable QR Code Card with Center Coin Icon or Admin Custom QR */}
                <div className="flex flex-col items-center">
                  <div className="bg-white p-3.5 rounded-2xl shadow-md relative inline-flex items-center justify-center">
                    {wallet.qrImageUrl ? (
                      <img
                        src={wallet.qrImageUrl}
                        alt={`${wallet.depositTitle} Scanner`}
                        className="w-[164px] h-[164px] object-contain rounded-lg"
                      />
                    ) : (
                      <>
                        <QRCodeSVG
                          value={wallet.address}
                          size={164}
                          level="H"
                          bgColor="#ffffff"
                          fgColor="#111827"
                          includeMargin={false}
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-9 h-9 rounded-full bg-white p-1 shadow-sm flex items-center justify-center">
                            <CryptoCoinBadge currencyId={wallet.id} size="md" />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  <span className="text-[10.5px] font-semibold text-slate-400 mt-1.5">
                    {wallet.qrImageUrl ? "Scan Wallet QR" : "Scan to Pay"}
                  </span>
                </div>

                {/* Dark Wallet Address Box + Copy Button */}
                <div className="bg-[#181a1f] border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10.5px] text-slate-400 font-medium flex items-center gap-1 mb-0.5">
                      <span>Wallet Address</span>
                      <span className="text-slate-500">&rsaquo;</span>
                    </div>
                    <div className="text-[12px] font-bold text-white font-mono break-all leading-snug select-all">
                      {wallet.address}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyWallet}
                    aria-label="Copy wallet address"
                    className={`px-3 py-2 rounded-full border flex items-center gap-1.5 text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                      copiedAddress
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                        : "bg-[#23262d] hover:bg-[#2d313b] border-white/15 text-white"
                    }`}
                  >
                    {copiedAddress ? (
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

              {/* Network Warning Line */}
              <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-slate-600 font-medium">
                <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>
                  Network: <strong className="text-slate-800">{wallet.network}</strong>. Only send{" "}
                  {wallet.onlySendCoin} to this address.
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Submit Payment Details */}
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5"
          >
            <div className="text-[12.5px] font-extrabold text-slate-900">
              3. Submit Payment Details
            </div>

            {formError && (
              <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                {formError}
              </div>
            )}

            {submitSuccessToast && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Payment details submitted! Live verification tracking updated.</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Enter Transaction ID (TXID / TRX):
              </label>
              <input
                type="text"
                value={txid}
                onChange={(e) => setTxid(e.target.value)}
                placeholder="e.g., e4b2d56...7a9f"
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
                  onChange={handleScreenshotChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => screenshotInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 text-[11px] font-semibold text-slate-600 cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    {screenshotPreview
                      ? "Screenshot attached (click to replace)"
                      : "Drag & drop or Click to upload screenshot"}
                  </span>
                </button>
                {screenshotPreview && (
                  <img
                    src={screenshotPreview}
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
                value={deliveryContact}
                onChange={(e) => setDeliveryContact(e.target.value)}
                placeholder="e.g., @user_name or email"
                maxLength={120}
                className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#2563eb] to-[#3b82f6] hover:brightness-110 text-white text-xs font-extrabold shadow-sm transition-all cursor-pointer"
            >
              Submit Payment Details
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: Order Summary & Order Tracking & Delivery Panel */}
        <div className="lg:col-span-5 space-y-3">
          {/* Your Order Summary */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
            <div className="text-[13px] font-extrabold text-slate-900">Your Order Summary</div>
            <div className="text-[10.5px] font-semibold text-slate-500">Plan Selected</div>

            <div className="rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] px-3 py-2 text-white flex items-center justify-between text-xs font-extrabold shadow-2xs">
              <span>{plan.summaryTitle}</span>
              <span>&rarr; ${plan.price.toFixed(2)}</span>
            </div>

            <div className="space-y-1.5 text-[11px] pt-1">
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Platform fee</span>
                <span className="font-bold text-slate-800">$0.00</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Total to Pay</span>
                <span className="font-extrabold text-slate-900">
                  ${plan.price.toFixed(2)} {wallet.shortLabel}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-500 font-medium">Date &amp; time</span>
                <span className="font-semibold text-slate-700">{formattedNow}</span>
              </div>
            </div>
          </div>

          {/* 2. Order Tracking & Delivery Panel */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
            <div>
              <div className="text-[13px] font-extrabold text-slate-900">
                2. Order Tracking &amp; Delivery Panel
              </div>
              <div className="text-[10.5px] text-slate-500 font-medium">
                Order status tracking
              </div>
            </div>

            {/* 4 Steps Timeline */}
            <div className="space-y-2.5 relative pl-1">
              {/* Step 1 */}
              <div className="flex items-start gap-2.5">
                <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500">Step 1</div>
                    <div className="text-[11px] font-extrabold text-emerald-700 uppercase">
                      ORDER PLACED
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-600">
                    {activeOrder?.timeLabel || "Ready"}
                  </span>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    step2Done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {step2Done ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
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
                  <div className="text-[10px] text-slate-500">
                    {step2Done
                      ? `TXID: ${activeOrder?.txid.slice(0, 18)}...`
                      : "Awaiting payment submission"}
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    isDeclined
                      ? "bg-red-500 text-white"
                      : step3Done
                        ? "bg-emerald-500 text-white"
                        : step3Active
                          ? "bg-amber-400 text-white"
                          : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {isDeclined ? (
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
                      isDeclined
                        ? "text-red-600"
                        : step3Done
                          ? "text-emerald-700"
                          : step3Active
                            ? "text-amber-600"
                            : "text-slate-400"
                    }`}
                  >
                    {isDeclined ? "PAYMENT FAILED" : step3Done ? "APPROVED" : "PROCESSING"}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {isDeclined
                      ? "Payment Failed — Rejected by administrator"
                      : step3Done
                        ? "Approved by administrator"
                        : isProcessing
                          ? "Payment Processing — Reviewing in Admin Panel"
                          : "Awaiting payment submission"}
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex items-start gap-2.5">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    step4Done
                      ? "bg-emerald-500 text-white"
                      : step4Active
                        ? "bg-sky-500 text-white"
                        : "bg-white border-2 border-slate-300 text-slate-400"
                  }`}
                >
                  {step4Done ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : step4Active ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-slate-500">Step 4</div>
                  <div
                    className={`text-[11px] font-extrabold uppercase ${
                      step4Done
                        ? "text-emerald-700"
                        : step4Active
                          ? "text-sky-700"
                          : "text-slate-700"
                    }`}
                  >
                    {step4Done
                      ? "ACTIVATION CODE DELIVERED"
                      : step4Active
                        ? "PREPARING ACTIVATION CODE"
                        : "ACTIVATION CODE DELIVERY"}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-snug">
                    {step4Done
                      ? "Your Activation Code is active inside the Delivery Box below."
                      : "Your Activation Code will appear immediately upon Admin approval."}
                  </div>
                </div>
              </div>
            </div>

            {/* Delivery Box */}
            <div
              className={`rounded-xl border p-3 space-y-2 ${
                isDeclined
                  ? "bg-red-50/80 border-red-200"
                  : isKeyReadyToShow
                    ? "bg-emerald-50/70 border-emerald-200"
                    : isWaitingThreeMinutes
                      ? "bg-sky-50/90 border-sky-300"
                      : isProcessing
                        ? "bg-amber-50/70 border-amber-200"
                        : "bg-slate-50 border-slate-200/80"
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Package
                  className={`w-4 h-4 shrink-0 ${
                    isDeclined
                      ? "text-red-600"
                      : isWaitingThreeMinutes
                        ? "text-sky-600"
                        : isKeyReadyToShow
                          ? "text-emerald-600"
                          : "text-amber-600"
                  }`}
                />
                <span>
                  Delivery Box (
                  {isDeclined
                    ? "Payment Failed"
                    : isKeyReadyToShow
                      ? "Approved & Activation Code Ready"
                      : isWaitingThreeMinutes
                        ? "Approved • Finalizing Key"
                        : isProcessing
                          ? "Processing"
                          : "Awaiting Payment"}
                  )
                </span>
              </div>

              {isDeclined ? (
                <div className="space-y-2">
                  <p className="text-[10.5px] text-red-700 font-medium leading-snug">
                    Payment Failed — This payment submission was rejected by an administrator.
                    Please double-check your TXID or contact support for assistance.
                  </p>
                  <div className="flex justify-center pt-0.5">
                    <span className="px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-700 text-[10px] font-extrabold uppercase">
                      Payment Failed
                    </span>
                  </div>
                </div>
              ) : isWaitingThreeMinutes ? (
                <div className="space-y-2.5">
                  <div className="rounded-lg bg-white border border-sky-200 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-sky-900">
                        Order Approved — Finalizing Activation Code...
                      </span>
                      {remainingWaitMs > 0 && (
                        <span className="px-2 py-0.5 rounded bg-sky-600 text-white font-mono text-[11px] font-extrabold tabular-nums">
                          {waitMins}:{waitSecs}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-500 to-blue-600 transition-all duration-500"
                        style={{ width: `${waitProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : isKeyReadyToShow && activeOrder?.licenseKey ? (
                <div className="space-y-2">
                  <p className="text-[10.5px] text-emerald-800 font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Payment Approved! Your Activation Code is ready:</span>
                  </p>
                  <div className="flex items-center justify-between gap-2 bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5">
                    <span className="text-[11px] font-mono font-extrabold text-slate-900 truncate">
                      {activeOrder.licenseKey}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLicense(activeOrder.licenseKey!)}
                      className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      {copiedLicense ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                  {onActivateKey && (
                    <button
                      type="button"
                      disabled={isActivatingKey}
                      onClick={() => handleActivateDirect(activeOrder.licenseKey!)}
                      className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-black text-amber-300 text-[11px] font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {isActivatingKey ? "Activating..." : "Activate Software Key Now"}
                    </button>
                  )}
                  {activationFeedback && (
                    <div
                      className={`text-[10.5px] font-bold px-2.5 py-1.5 rounded-lg ${
                        activationFeedback.ok
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {activationFeedback.message}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-[10.5px] text-slate-600 leading-snug">
                    {isProcessing
                      ? "Your payment is Processing and visible live in the Admin Panel. As soon as Admin approves it, your Activation Code will appear immediately inside this box."
                      : "Submit your payment details on the left. Once approved by Admin, your Activation Code will appear immediately inside this box."}
                  </p>
                  <div className="flex justify-center pt-0.5">
                    <span className="px-3 py-1 rounded-full bg-amber-100 border border-amber-200 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1.5">
                      {isProcessing && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>
                        {activeOrder
                          ? "Payment Processing — Reviewing in Admin Panel"
                          : "Ready for Payment"}
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="pt-1 text-center space-y-1">
        <div className="text-[10.5px] text-slate-500">
          Powered by <strong className="text-slate-800">Secure Crypto Gateway</strong>
        </div>
        <button
          type="button"
          onClick={onOpenSupport}
          className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
        >
          <Headphones className="w-3.5 h-3.5 text-sky-600" />
          <span>Need Help? Contact Support</span>
        </button>
      </div>
    </div>
  );
}
