export type CryptoCurrencyId = "sol" | "usdc-sol" | "btc" | "usdt-erc20" | "usdt-trc20";

export interface CryptoWalletOption {
  id: CryptoCurrencyId;
  symbol: string;
  shortLabel: string;
  coinName: string;
  depositTitle: string;
  network: string;
  address: string;
  onlySendCoin: string;
  qrImageUrl?: string;
}

export interface CryptoWalletsOverridePayload {
  addresses?: Partial<Record<CryptoCurrencyId, string>>;
  qrImages?: Partial<Record<CryptoCurrencyId, string>>;
  btc?: string;
  "usdt-erc20"?: string;
  "usdt-trc20"?: string;
  sol?: string;
  "usdc-sol"?: string;
}

export interface SubscriptionPlanOption {
  id: "pro" | "advanced" | "ultimate";
  badge: string;
  name: string;
  summaryTitle: string;
  price: number;
  priceDisplay: string;
  periodLabel: string;
  ctaLabel: string;
  isPopular?: boolean;
  features: string[];
}

export const ORDER_WAIT_MS = 3 * 60 * 1000;

export interface CryptoOrderRecord {
  id: string;
  userId: string;
  planId: SubscriptionPlanOption["id"];
  planName: string;
  amountUsd: number;
  currencyId: CryptoCurrencyId;
  currencyLabel: string;
  walletAddress: string;
  txid: string;
  deliveryContact: string;
  status: "placed" | "submitted" | "verifying" | "approved" | "completed" | "declined";
  approvedAt?: string;
  licenseKey?: string;
  screenshotPreview?: string;
  createdAt: string;
  timeLabel: string;
}

export const CRYPTO_WALLETS: CryptoWalletOption[] = [
  {
    id: "btc",
    symbol: "BTC",
    shortLabel: "BTC",
    coinName: "Bitcoin",
    depositTitle: "BTC-Deposit",
    network: "BTC",
    address: "1H8V7QPVzzCHkq63rz2LFcSZ3NTvTiCptd",
    onlySendCoin: "BTC"
  },
  {
    id: "usdt-erc20",
    symbol: "USDT",
    shortLabel: "USDT-ERC20",
    coinName: "Tether (ERC20)",
    depositTitle: "USDT-Deposit",
    network: "Ethereum (ERC20)",
    address: "0x00bf1f4d3c7ef51ca5503f1ec44a062ca3b91513",
    onlySendCoin: "USDT"
  },
  {
    id: "usdt-trc20",
    symbol: "USDT",
    shortLabel: "USDT-TRC20",
    coinName: "Tether (TRC20)",
    depositTitle: "USDT-Deposit",
    network: "TRON (TRC20)",
    address: "TJrSWR98GnHV6njpxr71FsxWebtAK1VYJm",
    onlySendCoin: "USDT"
  },
  {
    id: "sol",
    symbol: "SOL",
    shortLabel: "SOL",
    coinName: "Solana",
    depositTitle: "SOL-Deposit",
    network: "SOL",
    address: "8oViNr2HXumSVbS2prjGGf3wNUeNc9C6hn8QMxQNbiVk",
    onlySendCoin: "SOL"
  },
  {
    id: "usdc-sol",
    symbol: "USDC",
    shortLabel: "USDC-SOL",
    coinName: "USD Coin (SOL)",
    depositTitle: "USDC-Deposit",
    network: "SOL",
    address: "8oViNr2HXumSVbS2prjGGf3wNUeNc9C6hn8QMxQNbiVk",
    onlySendCoin: "USDC"
  }
];

export function mergeCryptoWallets(
  overrides?: CryptoWalletsOverridePayload | Partial<Record<CryptoCurrencyId, string>> | null
): CryptoWalletOption[] {
  if (!overrides || typeof overrides !== "object") {
    return CRYPTO_WALLETS.map((w) => ({ ...w }));
  }
  const structured = overrides as CryptoWalletsOverridePayload;
  const addressMap: Partial<Record<CryptoCurrencyId, string>> =
    structured.addresses && typeof structured.addresses === "object"
      ? structured.addresses
      : (overrides as Partial<Record<CryptoCurrencyId, string>>);
  const qrMap: Partial<Record<CryptoCurrencyId, string>> =
    structured.qrImages && typeof structured.qrImages === "object"
      ? structured.qrImages
      : {};

  return CRYPTO_WALLETS.map((wallet) => {
    const customAddr = addressMap[wallet.id];
    const cleanAddr = typeof customAddr === "string" ? customAddr.trim().slice(0, 160) : "";
    const customQr = qrMap[wallet.id];
    const cleanQr =
      typeof customQr === "string" && customQr.startsWith("data:image/")
        ? customQr.slice(0, 40000)
        : "";
    return {
      ...wallet,
      address: cleanAddr || wallet.address,
      qrImageUrl: cleanQr || undefined
    };
  });
}

export function compressWalletQrImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read QR image file."));
    reader.onload = () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl) {
        reject(new Error("Invalid QR image file."));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
        const width = Math.max(64, Math.round((img.width || maxSide) * scale));
        const height = Math.max(64, Math.round((img.height || maxSide) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl.slice(0, 40000));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const tryFormats = [
          canvas.toDataURL("image/webp", 0.86),
          canvas.toDataURL("image/jpeg", 0.84),
          canvas.toDataURL("image/jpeg", 0.65)
        ];
        const fit = tryFormats.find((d) => d.length <= 39000) || tryFormats[tryFormats.length - 1];
        resolve(fit.slice(0, 40000));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const SUBSCRIPTION_PLANS: SubscriptionPlanOption[] = [
  {
    id: "pro",
    badge: "6 Months Plan",
    name: "PRO PLAN",
    summaryTitle: "PRO PLAN (6 Months)",
    price: 70,
    priceDisplay: "$70",
    periodLabel: "/ 6 Months",
    ctaLabel: "Subscribe Now",
    isPopular: true,
    features: [
      "Full Access Granted",
      "Unlimited KYC Verification",
      "Unlimited Secure Server",
      "Advanced Features Included",
      "Premium Gateway Access",
      "Premium API Access",
      "Dedicated Priority Support",
      "99.9% Server Uptime"
    ]
  },
  {
    id: "advanced",
    badge: "1 Year Plan",
    name: "ADVANCED PLAN",
    summaryTitle: "ADVANCED PLAN (1 Year)",
    price: 78,
    priceDisplay: "$78",
    periodLabel: "/ 1 Year",
    ctaLabel: "Subscribe Now",
    features: [
      "Full Access & Upgrades",
      "Unlimited KYC Verification",
      "Unlimited Secure Server",
      "Advanced Features",
      "Premium Gateway Access",
      "Premium API Access",
      "Dedicated Support Team",
      "Advanced Analytics",
      "Multi-Device Support"
    ]
  },
  {
    id: "ultimate",
    badge: "Lifetime Plan",
    name: "LIFETIME MEMBERSHIP ACCESS",
    summaryTitle: "LIFETIME MEMBERSHIP ACCESS",
    price: 245,
    priceDisplay: "$245",
    periodLabel: "/ Lifetime",
    ctaLabel: "Subscribe Now",
    features: [
      "Lifetime Unlimited Access",
      "Unlimited KYC Verification",
      "Unlimited Secure Server",
      "Full Access Always",
      "Advanced Features",
      "Premium Gateway Access",
      "Premium API Access",
      "VIP Dedicated Support",
      "Custom Integrations",
      "No Recurring Fees"
    ]
  }
];

export async function copyTextSafely(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export type LicenseDurationId =
  | "3_days"
  | "7_days"
  | "1_month"
  | "3_months"
  | "6_months"
  | "1_year"
  | "lifetime";

export interface LicenseDurationOption {
  id: LicenseDurationId;
  selectLabel: string;
  badgeLabel: string;
  days: number | null;
}

export const LICENSE_DURATIONS: LicenseDurationOption[] = [
  { id: "3_days", selectLabel: "3 Days Timer", badgeLabel: "3 Days", days: 3 },
  { id: "7_days", selectLabel: "7 Days Timer", badgeLabel: "7 Days", days: 7 },
  { id: "1_month", selectLabel: "1 Month Timer", badgeLabel: "1 Month", days: 30 },
  { id: "3_months", selectLabel: "3 Months Timer", badgeLabel: "3 Months", days: 90 },
  { id: "6_months", selectLabel: "6 Months Timer", badgeLabel: "6 Months", days: 180 },
  { id: "1_year", selectLabel: "1 Year Timer", badgeLabel: "1 Year", days: 365 },
  { id: "lifetime", selectLabel: "Lifetime Timer", badgeLabel: "Lifetime", days: null }
];

export interface LicenseKeyRecord {
  id: string;
  keyString: string;
  durationId: LicenseDurationId;
  durationLabel: string;
  status: "active" | "expired" | "revoked";
  createdAt: string;
  expiresAt: string;
  activatedByUserId?: string;
}

export function generateLicenseKeyCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const segment = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `KDC-${segment(5)}-${segment(5)}`;
}

export function sanitizeLicenseDocId(keyString: string): string {
  return keyString
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export function formatLicenseRemaining(
  expiresAt: string,
  nowMs: number
): { text: string; expired: boolean } {
  if (!expiresAt) {
    return { text: "Lifetime / No Limit", expired: false };
  }
  const target = Date.parse(expiresAt);
  if (!Number.isFinite(target)) {
    return { text: "Lifetime / No Limit", expired: false };
  }
  const diffMs = target - nowMs;
  if (diffMs <= 0) {
    return { text: "Expired", expired: true };
  }
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  if (days > 0) {
    return { text: `${days}d ${hours}h remaining`, expired: false };
  }
  return { text: `${hours}h ${mins}m remaining`, expired: false };
}

