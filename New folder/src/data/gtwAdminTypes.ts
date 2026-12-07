export const GTW_STORAGE_KEY = "gtw_singlefile_state_v1";
export const GTW_MIN_ORDER_QTY = 5;
export const GTW_MIN_UNIT_RATE = 4.55;

export interface GtwWallet {
  id: string;
  coin: string;
  label: string;
  network: string;
  address: string;
  note: string;
  active: boolean;
}

export interface GtwPackage {
  id: string;
  name: string;
  durationLabel: string;
  durationDays: number;
  price: number;
  badgeText: string;
  highlighted: boolean;
  active: boolean;
  tagline: string;
  features: string[];
}

export interface GtwListing {
  id: string;
  title: string;
  countryCode: string;
  countryName: string;
  ageLabel: string;
  accountType: string;
  features: string[];
  stock: number;
  pricePerAccount: number;
}

export type GtwOrderStatus = "Pending Verification" | "Delivered" | "Declined";
export type GtwSubscriptionStatus = "Pending Verification" | "Active" | "Declined";

export interface GtwOrder {
  id: string;
  userId?: string;
  title: string;
  qty: number;
  total: number;
  method: string;
  txHash: string;
  buyer: string;
  status: GtwOrderStatus | string;
  date: string;
  activationCode?: string;
  deliveredCredentials?: string;
  resolvedAt?: string;
}

export interface GtwSubscription {
  id: string;
  userId?: string;
  packageName: string;
  pricePaid: number;
  method: string;
  txHash: string;
  buyer: string;
  status: GtwSubscriptionStatus | string;
  date: string;
  activationCode?: string;
  resolvedAt?: string;
}

export interface GtwSellSubmission {
  id: string;
  country: string;
  qty: number;
  method: string;
  address: string;
  seller: string;
  date: string;
  status?: "Pending Review" | "Paid" | "Rejected";
}

export interface GtwTicket {
  id: string;
  subject: string;
  msg: string;
  user: string;
  date: string;
  status?: "Open" | "Resolved";
}

export interface GtwState {
  siteSettings: {
    brandTitle: string;
    brandSubtitle: string;
    heroTitle: string;
    heroSubtitle: string;
    packagesSectionTitle: string;
    packagesSectionSubtitle: string;
    refundGuaranteeTitle: string;
    refundGuaranteeHeadline: string;
    refundGuaranteeBody: string;
    telegramHandle: string;
    supportEmail: string;
    escrowEmail: string;
    bulkEmail: string;
    responseSla: string;
  };
  metrics: {
    activeBuyers: number;
    accountsSold: number;
    verifiedSellers: number;
    supportedCountries: number;
  };
  wallets: GtwWallet[];
  packages: GtwPackage[];
  listings: GtwListing[];
  orders: GtwOrder[];
  sellSubmissions: GtwSellSubmission[];
  subscriptions: GtwSubscription[];
  tickets: GtwTicket[];
  dailyTraffic: Record<string, { visitors: string[]; pageViews: number }>;
}

export const DEFAULT_GTW_STATE: GtwState = {
  siteSettings: {
    brandTitle: "GMAIL TRADE WORLD",
    brandSubtitle: "Verified Global Gmail Marketplace",
    heroTitle: "The Trusted Global Gmail Marketplace",
    heroSubtitle:
      "All Gmail Categories: Outlook Recovery, Aged, PVA, 2FA, Workspace & Fresh • Verified Crypto Escrow • Worldwide Sourcing",
    packagesSectionTitle: "UNLIMITED ACCESS PLANS (MONTHLY & ANNUAL)",
    packagesSectionSubtitle:
      "Unlock unlimited access to every Gmail category from any supported country worldwide — zero per-account fees.",
    refundGuaranteeTitle: "100% OTP & Quality Refund Guarantee",
    refundGuaranteeHeadline:
      "If Any Gmail Fails to Receive OTP or Verification Code, You Get an Instant Replacement or 100% Full Crypto Refund — Guaranteed.",
    refundGuaranteeBody:
      "Every subscription and account purchase is shielded by our Zero-Risk Crypto Escrow Protection. If an account ever experiences OTP delivery failure or first-login issues, our verification desk issues a fresh replacement or processes a full crypto refund in USDT, BTC, or SOL.",
    telegramHandle: "https://t.me/GmailGlobal1",
    supportEmail: "support@gmailtradeworld.com",
    escrowEmail: "escrow@gmailtradeworld.com",
    bulkEmail: "bulk@gmailtradeworld.com",
    responseSla: "Under 4 Minutes • 24/7 Global Support",
  },
  metrics: {
    activeBuyers: 12800,
    accountsSold: 485000,
    verifiedSellers: 2450,
    supportedCountries: 60,
  },
  wallets: [
    {
      id: "w-usdt",
      coin: "USDT",
      label: "USDT (TRC20)",
      network: "TRON (TRC20)",
      address: "TJrSWR98GnHV6njpxr71FsxWebtAK1VYJm",
      note: "Send only USDT on TRON (TRC20) network.",
      active: true,
    },
    {
      id: "w-btc",
      coin: "BTC",
      label: "BTC",
      network: "Bitcoin Network",
      address: "1H8V7QPVzzCHkq63rz2LFcSZ3NTvTiCptd",
      note: "Send only Bitcoin (BTC) to this address.",
      active: true,
    },
    {
      id: "w-eth",
      coin: "ETH",
      label: "ETH (ERC20)",
      network: "Ethereum (ERC20)",
      address: "0x00bf1f4d3c7ef51ca5503f1ec44a062ca3b91513",
      note: "Send only ETH/ERC20 via Ethereum network.",
      active: true,
    },
  ],
  packages: [
    {
      id: "pkg-1m",
      name: "1 Month Unlimited Pass",
      durationLabel: "1 Month",
      durationDays: 30,
      price: 49,
      badgeText: "Starter Unlimited",
      highlighted: false,
      active: true,
      tagline:
        "Full 30-day unlimited access to every Gmail category across 60+ supported countries.",
      features: [
        "Unlimited Gmail claims across all countries",
        "Outlook Recovery, PVA, Aged, 2FA & Fresh",
        "Clean residential IP & recovery verified",
        "100% OTP Failure Replacement & Refund",
      ],
    },
    {
      id: "pkg-6m",
      name: "6 Months Pro Unlimited",
      durationLabel: "6 Months",
      durationDays: 180,
      price: 69,
      badgeText: "Most Popular",
      highlighted: true,
      active: true,
      tagline:
        "Save 76% compared to monthly billing with priority access to all categories & bulk pools.",
      features: [
        "Unlimited global Gmail access worldwide",
        "Priority Aged (2020-2021) & Workspace stock",
        "Bulk CSV export & IMAP health check",
        "Zero-Risk OTP Non-Delivery Full Refund",
      ],
    },
    {
      id: "pkg-1y",
      name: "1 Year Enterprise Unlimited",
      durationLabel: "1 Year",
      durationDays: 365,
      price: 95,
      badgeText: "Best Value",
      highlighted: false,
      active: true,
      tagline: "365 days of unrestricted global sourcing across all Gmail categories & regions.",
      features: [
        "365 days unlimited multi-country access",
        "Dedicated VIP stock (Outlook, 2FA, Ads)",
        "Instant 1-click OTP failure replacement",
        "24/7 dedicated desk & crypto escrow",
      ],
    },
  ],
  listings: [
    {
      id: "usa-aged",
      title: "USA Aged Gmail (2020-2021)",
      countryCode: "US",
      countryName: "United States",
      ageLabel: "2020-2021",
      accountType: "Aged",
      features: ["USA IP", "2FA Enabled", "Recovery Added"],
      stock: 420,
      pricePerAccount: 5.4,
    },
    {
      id: "uk-pva",
      title: "UK Phone Verified Accounts",
      countryCode: "GB",
      countryName: "United Kingdom",
      ageLabel: "1 Year+",
      accountType: "PVA",
      features: ["UK IP", "1 Year Old", "Clean History"],
      stock: 185,
      pricePerAccount: 5.1,
    },
    {
      id: "ca-aged",
      title: "Canada Aged PVA Accounts",
      countryCode: "CA",
      countryName: "Canada",
      ageLabel: "2+ Years",
      accountType: "Aged",
      features: ["Canada IP", "2+ Years Aged", "Active"],
      stock: 90,
      pricePerAccount: 5.75,
    },
    {
      id: "de-fresh",
      title: "Germany Fresh PVA Accounts",
      countryCode: "DE",
      countryName: "Germany",
      ageLabel: "Fresh",
      accountType: "Fresh",
      features: ["Germany IP", "Newly Created", "High Quality"],
      stock: 310,
      pricePerAccount: 4.55,
    },
    {
      id: "au-pva",
      title: "Australia Bulk Gmail Pack",
      countryCode: "AU",
      countryName: "Australia",
      ageLabel: "6 Months+",
      accountType: "PVA",
      features: ["Australia IP", "6 Months Aged", "High Trust"],
      stock: 150,
      pricePerAccount: 4.85,
    },
    {
      id: "usa-outlook",
      title: "USA Outlook-Recovery Gmail Pack",
      countryCode: "US",
      countryName: "United States",
      ageLabel: "1 Year+",
      accountType: "Outlook Recovery",
      features: ["Outlook Mail Recovery", "USA IP", "Clean History"],
      stock: 260,
      pricePerAccount: 4.75,
    },
    {
      id: "uk-2fa",
      title: "UK 2FA-Protected Aged Gmail",
      countryCode: "GB",
      countryName: "United Kingdom",
      ageLabel: "2+ Years",
      accountType: "2FA Enabled",
      features: ["2FA Secret Key", "UK IP", "Recovery Added"],
      stock: 115,
      pricePerAccount: 5.6,
    },
    {
      id: "usa-ws",
      title: "USA Google Workspace / Business Gmail",
      countryCode: "US",
      countryName: "United States",
      ageLabel: "1 Year+",
      accountType: "Workspace",
      features: ["Workspace Ready", "IMAP/SMTP Open", "High Trust"],
      stock: 75,
      pricePerAccount: 6.25,
    },
    {
      id: "de-ads",
      title: "Germany Ads & Marketing Ready Gmail",
      countryCode: "DE",
      countryName: "Germany",
      ageLabel: "2020-2021",
      accountType: "Business / Ads",
      features: ["Warmed Activity", "Ad-Ready History", "EU Residential IP"],
      stock: 82,
      pricePerAccount: 5.95,
    },
    {
      id: "fr-nonpva",
      title: "France Non-PVA Clean Bulk Gmail",
      countryCode: "FR",
      countryName: "France",
      ageLabel: "Fresh",
      accountType: "Non-PVA",
      features: ["France IP", "Outlook Recovery", "Bulk Ready"],
      stock: 540,
      pricePerAccount: 4.55,
    },
  ],
  orders: [],
  sellSubmissions: [],
  subscriptions: [],
  tickets: [],
  dailyTraffic: {},
};

export function loadInitialGtwState(): GtwState {
  try {
    const saved = localStorage.getItem(GTW_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<GtwState>;
      return {
        ...DEFAULT_GTW_STATE,
        ...parsed,
        siteSettings: { ...DEFAULT_GTW_STATE.siteSettings, ...(parsed.siteSettings || {}) },
        metrics: { ...DEFAULT_GTW_STATE.metrics, ...(parsed.metrics || {}) },
        wallets: Array.isArray(parsed.wallets) ? parsed.wallets : DEFAULT_GTW_STATE.wallets,
        packages: Array.isArray(parsed.packages) ? parsed.packages : DEFAULT_GTW_STATE.packages,
        listings: Array.isArray(parsed.listings) ? parsed.listings : DEFAULT_GTW_STATE.listings,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        sellSubmissions: Array.isArray(parsed.sellSubmissions) ? parsed.sellSubmissions : [],
        subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
        dailyTraffic: parsed.dailyTraffic || {},
      };
    }
  } catch {
    // ignore storage read error
  }
  return JSON.parse(JSON.stringify(DEFAULT_GTW_STATE)) as GtwState;
}

const FIRST_NAMES = [
  "alex",
  "jordan",
  "mason",
  "olivia",
  "ethan",
  "noah",
  "claire",
  "lucas",
  "sophia",
  "daniel",
  "harper",
  "ryan"
];
const LAST_NAMES = [
  "mercer",
  "carter",
  "bennett",
  "hayes",
  "brooks",
  "reynolds",
  "morgan",
  "walker",
  "miller",
  "taylor"
];

export function generateDeliveredGmailCredentials(title: string, qty: number): string {
  const safeQty = Math.min(25, Math.max(1, Math.round(qty) || 5));
  const prefixTag = title
    .toLowerCase()
    .replace(/[^a-z]+/g, "")
    .slice(0, 3) || "gtw";
  const lines: string[] = [];
  for (let i = 0; i < safeQty; i++) {
    const fn = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const ln = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
    const num = Math.floor(100 + Math.random() * 899);
    const email = `${fn}.${ln}.${prefixTag}${num}@gmail.com`;
    const pass = `Gtw#${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}!`;
    const recovery = `${fn}${num}.rec@outlook.com`;
    lines.push(`${email} | ${pass} | ${recovery}`);
  }
  return lines.join("\n");
}

export function generateGtwActivationCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const seg = (len: number) =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `GTW-${seg(5)}-${seg(5)}`;
}
