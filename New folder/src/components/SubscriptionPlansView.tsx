import { useState } from "react";
import { Check, Lock, Headphones, ArrowRight, QrCode, ShieldCheck, KeyRound, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  SUBSCRIPTION_PLANS,
  CRYPTO_WALLETS,
  CryptoWalletOption,
  SubscriptionPlanOption,
  CryptoCurrencyId,
  copyTextSafely
} from "../data/cryptoWallets";
import CryptoCoinBadge from "./CryptoCoinBadge";

interface SubscriptionPlansViewProps {
  selectedPlanId: SubscriptionPlanOption["id"];
  selectedCurrencyId: CryptoCurrencyId;
  wallets?: CryptoWalletOption[];
  onSelectPlanAndProceed: (
    planId: SubscriptionPlanOption["id"],
    currencyId?: CryptoCurrencyId
  ) => void;
  onSelectCurrency: (currencyId: CryptoCurrencyId) => void;
  onOpenSupport: () => void;
  onOpenLicenseModal?: () => void;
  isMobileMode?: boolean;
}

export default function SubscriptionPlansView({
  selectedPlanId,
  selectedCurrencyId,
  wallets = CRYPTO_WALLETS,
  onSelectPlanAndProceed,
  onSelectCurrency,
  onOpenSupport,
  onOpenLicenseModal,
  isMobileMode = false
}: SubscriptionPlansViewProps) {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [mobileFocusPlanId, setMobileFocusPlanId] = useState<SubscriptionPlanOption["id"]>(
    selectedPlanId || "6m"
  );
  const activeWallet =
    wallets.find((w) => w.id === selectedCurrencyId) || wallets[2] || CRYPTO_WALLETS[2];

  if (isMobileMode) {
    const activePlan =
      SUBSCRIPTION_PLANS.find((p) => p.id === mobileFocusPlanId) || SUBSCRIPTION_PLANS[1];
    const isPro = Boolean(activePlan.isPopular);
    return (
      <div className="space-y-2 select-none">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[16px] font-black text-slate-900 tracking-tight leading-none">
            Subscription Plans
          </h1>
          {onOpenLicenseModal && (
            <button
              type="button"
              onClick={onOpenLicenseModal}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-amber-300 border border-amber-400/40 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <KeyRound className="w-3 h-3" />
              <span>Activate Key</span>
            </button>
          )}
        </div>

        {/* Compact Note */}
        <div className="rounded-lg bg-[#0e3946] border border-[#2a6b7c] px-2.5 py-1.5 text-[9.5px] leading-snug text-slate-100 font-medium text-center">
          Crypto-only instant plans · More Features · Higher Limits · Priority Support
        </div>

        {/* Plan Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const active = plan.id === activePlan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setMobileFocusPlanId(plan.id)}
                className={`py-1.5 px-1 rounded-lg text-center transition-all cursor-pointer ${
                  active
                    ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                    : "text-slate-500"
                }`}
              >
                <div className="text-[10px] font-extrabold leading-tight truncate">
                  {plan.name}
                </div>
                <div className="text-[11px] font-black text-blue-600 leading-tight">
                  {plan.priceDisplay}
                </div>
              </button>
            );
          })}
        </div>

        {/* Focused Selected Plan Card */}
        <div
          className={`bg-white rounded-xl p-2.5 border ${
            isPro ? "border-[#c99b42] shadow-sm" : "border-blue-500 shadow-2xs"
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div>
              <div className="text-[12px] font-black text-slate-900 uppercase leading-tight">
                {activePlan.name}
              </div>
              <span className="text-[9.5px] font-bold text-sky-700">{activePlan.badge}</span>
            </div>
            <div className="text-right">
              <span className="text-[20px] font-black text-slate-900 leading-none">
                {activePlan.priceDisplay}
              </span>
              <span className="text-[9.5px] font-semibold text-slate-500 ml-0.5">
                {activePlan.periodLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-slate-100 pt-1.5 mb-2">
            {activePlan.features.map((feat, idx) => (
              <div
                key={idx}
                className="flex items-start gap-1 text-[9px] text-slate-700 font-medium leading-tight"
              >
                <span className="w-3 h-3 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-2 h-2 stroke-[3]" />
                </span>
                <span className="truncate">{feat}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onSelectPlanAndProceed(activePlan.id, selectedCurrencyId)}
            className="w-full py-2 rounded-lg bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white text-[11px] font-extrabold shadow-xs cursor-pointer"
          >
            {activePlan.ctaLabel} &rarr;
          </button>
        </div>

        {/* Compact Dark Crypto Payment Selector */}
        <div
          className="rounded-xl p-2.5 text-white border border-sky-400/25 shadow-md space-y-2"
          style={{
            background: "linear-gradient(135deg, #07192c 0%, #0b2340 60%, #08182e 100%)"
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-sky-400" />
              <span>Crypto Payment</span>
            </span>
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex items-center gap-1 text-[9.5px] text-sky-300 font-bold cursor-pointer"
            >
              <Headphones className="w-3 h-3" />
              <span>Support</span>
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {wallets.map((wallet) => {
              const active = selectedCurrencyId === wallet.id;
              return (
                <button
                  key={wallet.id}
                  type="button"
                  onClick={() => onSelectCurrency(wallet.id)}
                  className={`rounded-lg py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 border transition-all cursor-pointer ${
                    active
                      ? "bg-sky-500/25 border-sky-400"
                      : "bg-white/5 border-white/10"
                  }`}
                >
                  <CryptoCoinBadge currencyId={wallet.id} size="sm" />
                  <span className="text-[8px] font-bold text-white leading-tight truncate max-w-full">
                    {wallet.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-white/10 border border-white/15 px-2 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[8.5px] font-bold text-sky-300 uppercase truncate">
                {activeWallet.coinName} ({activeWallet.network})
              </div>
              <div className="text-[10px] font-mono text-white font-semibold truncate">
                {activeWallet.address}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextSafely(activeWallet.address);
                if (ok) {
                  setCopiedAddr(true);
                  setTimeout(() => setCopiedAddr(false), 1800);
                }
              }}
              className="px-2 py-1 rounded bg-white/15 text-[9.5px] font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copiedAddr ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedAddr ? "Copied" : "Copy"}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSelectPlanAndProceed(activePlan.id, selectedCurrencyId)}
            className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-[#0284c7] to-[#2563eb] text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Pay with Crypto ({activePlan.priceDisplay})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 select-none">
      {/* Header Title & Highlights */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[22px] font-black text-slate-900 tracking-tight leading-none">
            Subscription Plans
          </h1>
          {onOpenLicenseModal && (
            <button
              type="button"
              onClick={onOpenLicenseModal}
              className="px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/40 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Activate License Key</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-teal-500 text-white flex items-center justify-center">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
            More Features
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-teal-500 text-white flex items-center justify-center">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
            Higher Limits
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-teal-500 text-white flex items-center justify-center">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </span>
            Priority Support
          </span>
        </div>
      </div>

      {/* Framed Notice Banner */}
      <div className="rounded-xl bg-[#0e3946] border-2 border-[#2a6b7c] px-4 py-3 text-center shadow-sm">
        <p className="text-[11px] leading-relaxed text-slate-100 font-medium">
          Note: To maintain our high-performance infrastructure and ensure top-tier security, we do
          not offer free trials. Choose a premium plan below to unlock the full potential of KYC
          Deep Cam. We exclusively accept secure cryptocurrency payments.
        </p>
      </div>

      {/* 3 Plan Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 items-stretch">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isPro = Boolean(plan.isPopular);
          const isSelected = selectedPlanId === plan.id;
          return (
            <div
              key={plan.id}
              className={`relative bg-white rounded-2xl p-3 flex flex-col justify-between transition-all ${
                isPro
                  ? "border-2 border-[#c99b42] shadow-[0_10px_28px_rgba(37,99,235,0.14)]"
                  : isSelected
                    ? "border-2 border-blue-500 shadow-sm"
                    : "border border-slate-200/90 shadow-2xs"
              }`}
            >
              {isPro && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-t-lg rounded-b-sm bg-gradient-to-r from-[#d4a246] via-[#f1ca78] to-[#c48d2d] text-[#2b1f08] text-[9.5px] font-extrabold tracking-wide shadow-xs whitespace-nowrap">
                  Most Popular
                </div>
              )}

              <div>
                <div className="text-center mt-1 mb-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-slate-800 text-[9.5px] font-bold">
                    {plan.badge}
                  </span>
                </div>

                <div className="text-center">
                  <div className="text-[12.5px] font-black text-slate-900 tracking-wide uppercase">
                    {plan.name}
                  </div>
                  <div className="mt-1 flex items-baseline justify-center gap-0.5">
                    <span className="text-[22px] font-black text-slate-900 leading-none">
                      {plan.priceDisplay}
                    </span>
                    <span className="text-[10.5px] font-semibold text-slate-500">
                      {plan.periodLabel}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                  {plan.features.map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-1.5 text-[9.5px] text-slate-700 font-medium leading-tight">
                      <span className="w-3.5 h-3.5 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2 h-2 stroke-[3]" />
                      </span>
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectPlanAndProceed(plan.id, selectedCurrencyId)}
                className={`mt-3.5 w-full py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  isPro
                    ? "bg-gradient-to-r from-[#2563eb] to-[#3b82f6] hover:brightness-110 text-white shadow-sm"
                    : "bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-900"
                }`}
              >
                {plan.ctaLabel}
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Dark Crypto Payment Banner */}
      <div
        className="rounded-2xl p-4 text-white border border-sky-400/25 shadow-lg relative overflow-hidden"
        style={{
          background:
            "radial-gradient(circle at 86% 45%, rgba(56, 189, 248, 0.24) 0%, rgba(15, 23, 42, 0) 52%), linear-gradient(135deg, #07192c 0%, #0b2340 60%, #08182e 100%)"
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
            <Lock className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-extrabold tracking-tight">
              Secure Crypto <span className="text-sky-400">Payment Only</span>
            </div>
            <p className="text-[10.5px] text-slate-300 mt-0.5">
              We accept payments exclusively through cryptocurrency. Choose your preferred crypto:
            </p>
          </div>
        </div>

        {/* 5 Real Crypto Wallets Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-3">
          {wallets.map((wallet) => {
            const active = selectedCurrencyId === wallet.id;
            return (
              <button
                key={wallet.id}
                type="button"
                onClick={() => onSelectCurrency(wallet.id)}
                className={`rounded-xl p-2.5 flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer text-center ${
                  active
                    ? "bg-sky-500/20 border-sky-400 ring-1 ring-sky-400/40"
                    : "bg-white/5 border-white/10 hover:bg-white/10"
                }`}
              >
                <CryptoCoinBadge currencyId={wallet.id} size="md" />
                <div className="text-[10.5px] font-bold text-white leading-tight mt-0.5">
                  {wallet.coinName}
                </div>
                <div className="text-[9px] font-semibold text-sky-300">({wallet.shortLabel})</div>
              </button>
            );
          })}
        </div>

        {/* Selected Wallet Specific Scanner & Address Preview */}
        <div className="mt-3 rounded-xl bg-white/10 border border-white/15 px-3 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-white p-1 flex items-center justify-center shrink-0">
              {activeWallet.qrImageUrl ? (
                <img
                  src={activeWallet.qrImageUrl}
                  alt={`${activeWallet.shortLabel} QR`}
                  className="w-full h-full object-contain rounded-xs"
                />
              ) : (
                <QRCodeSVG
                  value={activeWallet.address}
                  size={36}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                  includeMargin={false}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-sky-300 uppercase tracking-wider">
                {activeWallet.coinName} ({activeWallet.network}) Scanner Ready
              </div>
              <div className="text-[11px] font-mono text-white font-semibold truncate">
                {activeWallet.address}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyTextSafely(activeWallet.address);
              if (ok) {
                setCopiedAddr(true);
                setTimeout(() => setCopiedAddr(false), 1800);
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            {copiedAddr ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% Secure &amp; Encrypted
            </span>
            <span className="text-slate-500">|</span>
            <span>Instant QR &amp; Wallet Copy</span>
          </div>
        </div>

        <div className="mt-3 flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectPlanAndProceed(selectedPlanId, selectedCurrencyId)}
            className="w-full max-w-[340px] py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#2563eb] to-[#3b82f6] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Pay with Crypto</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSupport}
            className="inline-flex items-center gap-1.5 text-[10px] text-slate-300 hover:text-white transition-colors cursor-pointer pt-0.5"
          >
            <Headphones className="w-3 h-3 text-sky-400" />
            <span>Need Help? Contact Support</span>
          </button>
        </div>
      </div>
    </div>
  );
}
