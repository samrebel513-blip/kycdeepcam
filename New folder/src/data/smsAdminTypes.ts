export type PoolQuality = "high" | "balanced" | "budget";
export type RentalMode = "all-services" | "dedicated";

export interface SmsServiceOption {
  id: string;
  name: string;
  price: number;
  stock: number;
  successRate: number;
  tag: string;
  category?: "popular" | "dating" | "banking";
}

export interface SmsCountryOption {
  code: string;
  name: string;
  dial: string;
  flag: string;
  multiplier: number;
}

export interface ActiveSmsOrder {
  id: string;
  serviceId: string;
  serviceName: string;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  phoneNumber: string;
  price: number;
  pool: PoolQuality;
  status: "waiting" | "received" | "completed" | "cancelled";
  otpCode?: string;
  smsBody?: string;
  smsCount: number;
  grantedByAdmin?: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface RentalPackage {
  id: string;
  label: string;
  days: number;
  price: number;
  badge: string;
}

export interface RentalSmsItem {
  id: string;
  sender: string;
  text: string;
  otp: string;
  receivedAt: number;
}

export interface ActiveRental {
  id: string;
  countryCode: string;
  countryFlag: string;
  countryName: string;
  serviceId?: string;
  serviceName?: string;
  phoneNumber: string;
  mode: RentalMode;
  days: number;
  price: number;
  grantedByAdmin?: boolean;
  createdAt: number;
  expiresAt: number;
  messages: RentalSmsItem[];
}

export interface DepositRecord {
  id: string;
  amount: number;
  method: string;
  txRef: string;
  createdAt: number;
}

export interface SupportTicketRecord {
  id: string;
  topic: string;
  message: string;
  status: "open" | "resolved";
  createdAt: number;
}

export interface SmsAdminConfig {
  smsHubLocked: boolean;
  buyNumberLocked: boolean;
  rentNumberLocked: boolean;
  rechargeEnabled: boolean;
  lockedServiceIds: string[];
  updatedAt: string;
}

export interface SmsRechargeRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amountUsd: number;
  method: string;
  txid: string;
  deliveryContact?: string;
  screenshotPreview?: string;
  status: "pending" | "approved" | "declined";
  createdAt: string;
  resolvedAt?: string;
  adminNote?: string;
  activationCode?: string;
}

export interface SmsNumberOrder {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  serviceId: string;
  serviceName: string;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  pool: PoolQuality;
  price: number;
  status: "pending" | "approved" | "declined" | "completed" | "cancelled";
  phoneNumber?: string;
  otpCode?: string;
  smsBody?: string;
  hiddenByUser?: boolean;
  createdAt: string;
  resolvedAt?: string;
  adminNote?: string;
}

export interface SmsTopUpPlan {
  id: string;
  name: string;
  badge: string;
  amountUsd: number;
  summaryTitle: string;
  subtitle: string;
  isPopular?: boolean;
}

export const SMS_MIN_RECHARGE_USD = 45;
export const SMS_MAX_RECHARGE_USD = 100;

export const SMS_TOPUP_PLANS: SmsTopUpPlan[] = [
  {
    id: "starter-45",
    name: "STARTER TOP-UP",
    badge: "Min $45.00",
    amountUsd: 45,
    summaryTitle: "SMS Starter Top-Up ($45.00)",
    subtitle: "Min Deposit • 8+ Numbers"
  },
  {
    id: "pro-60",
    name: "PRO TOP-UP",
    badge: "Most Popular",
    amountUsd: 60,
    summaryTitle: "SMS Pro Top-Up ($60.00)",
    subtitle: "11+ Numbers • Priority SIM Pool",
    isPopular: true
  },
  {
    id: "agency-80",
    name: "AGENCY PACK",
    badge: "Multi-OTP",
    amountUsd: 80,
    summaryTitle: "SMS Agency Pack ($80.00)",
    subtitle: "15+ Numbers • SIM Rentals Ready"
  },
  {
    id: "vip-100",
    name: "VIP VOLUME",
    badge: "Max $100.00",
    amountUsd: 100,
    summaryTitle: "SMS VIP Volume ($100.00)",
    subtitle: "Max Deposit • Full 30d Rentals"
  }
];

export interface PersistedSmsState {
  userId: string;
  displayName: string;
  balance: number;
  deposited: number;
  ordersCount: number;
  isLocked: boolean;
  handle: string;
  apiKey: string;
  autoCopyOtp: boolean;
  waitingOrders: ActiveSmsOrder[];
  historyOrders: ActiveSmsOrder[];
  rentals: ActiveRental[];
  deposits: DepositRecord[];
  tickets: SupportTicketRecord[];
  updatedAt: string;
}

export const DEFAULT_SMS_ADMIN_CONFIG: SmsAdminConfig = {
  smsHubLocked: false,
  buyNumberLocked: false,
  rentNumberLocked: false,
  rechargeEnabled: true,
  lockedServiceIds: [],
  updatedAt: new Date(0).toISOString()
};

export const SMS_SERVICES_CATALOG: SmsServiceOption[] = [
  // Popular Core Services (15)
  { id: "google", name: "Google / Gmail", price: 5.75, stock: 8420, successRate: 99, tag: "POPULAR", category: "popular" },
  { id: "whatsapp", name: "WhatsApp", price: 6.00, stock: 3190, successRate: 97, tag: "HIGH RATE", category: "popular" },
  { id: "telegram", name: "Telegram", price: 5.75, stock: 5410, successRate: 98, tag: "FAST", category: "popular" },
  { id: "facebook", name: "Facebook", price: 5.25, stock: 9120, successRate: 99, tag: "LOW COST", category: "popular" },
  { id: "instagram", name: "Instagram", price: 5.45, stock: 7340, successRate: 98, tag: "VERIFIED", category: "popular" },
  { id: "openai", name: "OpenAI / ChatGPT", price: 5.65, stock: 4880, successRate: 99, tag: "INSTANT", category: "popular" },
  { id: "twitter", name: "X / Twitter", price: 5.50, stock: 6180, successRate: 97, tag: "CLEAN", category: "popular" },
  { id: "discord", name: "Discord", price: 5.25, stock: 7900, successRate: 99, tag: "INSTANT", category: "popular" },
  { id: "tiktok", name: "TikTok", price: 5.50, stock: 6810, successRate: 96, tag: "TRENDING", category: "popular" },
  { id: "microsoft", name: "Microsoft / Outlook", price: 5.35, stock: 8150, successRate: 99, tag: "RELIABLE", category: "popular" },
  { id: "paypal", name: "PayPal", price: 6.45, stock: 1940, successRate: 95, tag: "FINANCE", category: "popular" },
  { id: "apple", name: "Apple ID", price: 5.95, stock: 2640, successRate: 96, tag: "PRIVATE", category: "popular" },
  { id: "amazon", name: "Amazon", price: 5.50, stock: 5230, successRate: 98, tag: "SHOP", category: "popular" },
  { id: "binance", name: "Binance", price: 6.25, stock: 2850, successRate: 97, tag: "CRYPTO", category: "popular" },
  { id: "coinbase", name: "Coinbase", price: 6.50, stock: 1790, successRate: 95, tag: "CRYPTO", category: "popular" },

  // 100 Dating Apps
  { id: "tinder", name: "Tinder", price: 6.75, stock: 2140, successRate: 96, tag: "DATING", category: "dating" },
  { id: "bumble", name: "Bumble", price: 6.50, stock: 2480, successRate: 97, tag: "DATING", category: "dating" },
  { id: "badoo", name: "Badoo", price: 5.95, stock: 3120, successRate: 98, tag: "DATING", category: "dating" },
  { id: "hinge", name: "Hinge", price: 6.85, stock: 1860, successRate: 95, tag: "DATING", category: "dating" },
  { id: "okcupid", name: "OkCupid", price: 6.25, stock: 2740, successRate: 97, tag: "DATING", category: "dating" },
  { id: "pof", name: "Plenty of Fish (POF)", price: 6.40, stock: 2050, successRate: 96, tag: "DATING", category: "dating" },
  { id: "match", name: "Match.com", price: 6.60, stock: 1740, successRate: 95, tag: "DATING", category: "dating" },
  { id: "grindr", name: "Grindr", price: 6.15, stock: 2910, successRate: 97, tag: "DATING", category: "dating" },
  { id: "cmb", name: "Coffee Meets Bagel", price: 6.35, stock: 1920, successRate: 96, tag: "DATING", category: "dating" },
  { id: "eharmony", name: "eharmony", price: 6.70, stock: 1580, successRate: 95, tag: "DATING", category: "dating" },
  { id: "zoosk", name: "Zoosk", price: 6.10, stock: 2290, successRate: 96, tag: "DATING", category: "dating" },
  { id: "happn", name: "Happn", price: 5.85, stock: 3340, successRate: 98, tag: "DATING", category: "dating" },
  { id: "feeld", name: "Feeld", price: 6.45, stock: 1620, successRate: 96, tag: "DATING", category: "dating" },
  { id: "her-dating", name: "Her", price: 6.10, stock: 2150, successRate: 97, tag: "DATING", category: "dating" },
  { id: "raya", name: "Raya", price: 7.50, stock: 640, successRate: 94, tag: "DATING", category: "dating" },
  { id: "the-league", name: "The League", price: 6.95, stock: 1120, successRate: 95, tag: "DATING", category: "dating" },
  { id: "chispa", name: "Chispa", price: 6.20, stock: 2410, successRate: 97, tag: "DATING", category: "dating" },
  { id: "blk", name: "BLK", price: 6.20, stock: 2370, successRate: 97, tag: "DATING", category: "dating" },
  { id: "salams", name: "Salams", price: 6.15, stock: 1980, successRate: 97, tag: "DATING", category: "dating" },
  { id: "muzz", name: "Muzz", price: 6.25, stock: 2190, successRate: 97, tag: "DATING", category: "dating" },
  { id: "shaadi", name: "Shaadi", price: 5.95, stock: 3420, successRate: 98, tag: "DATING", category: "dating" },
  { id: "dil-mil", name: "Dil Mil", price: 6.10, stock: 1840, successRate: 96, tag: "DATING", category: "dating" },
  { id: "jswipe", name: "JSwipe", price: 6.15, stock: 1470, successRate: 96, tag: "DATING", category: "dating" },
  { id: "christian-mingle", name: "Christian Mingle", price: 6.30, stock: 1680, successRate: 96, tag: "DATING", category: "dating" },
  { id: "silver-singles", name: "SilverSingles", price: 6.40, stock: 1420, successRate: 95, tag: "DATING", category: "dating" },
  { id: "ourtime", name: "OurTime", price: 6.35, stock: 1510, successRate: 96, tag: "DATING", category: "dating" },
  { id: "seeking", name: "Seeking", price: 7.20, stock: 1290, successRate: 94, tag: "DATING", category: "dating" },
  { id: "sugardaddymeet", name: "SugarDaddyMeet", price: 6.90, stock: 1380, successRate: 95, tag: "DATING", category: "dating" },
  { id: "ashley-madison", name: "Ashley Madison", price: 6.80, stock: 1650, successRate: 95, tag: "DATING", category: "dating" },
  { id: "adultfriendfinder", name: "AdultFriendFinder", price: 6.50, stock: 1990, successRate: 96, tag: "DATING", category: "dating" },
  { id: "fetlife", name: "FetLife", price: 6.25, stock: 2110, successRate: 96, tag: "DATING", category: "dating" },
  { id: "pure-dating", name: "Pure", price: 6.45, stock: 1730, successRate: 96, tag: "DATING", category: "dating" },
  { id: "3fun", name: "3Fun", price: 6.30, stock: 1860, successRate: 96, tag: "DATING", category: "dating" },
  { id: "down-app", name: "Down App", price: 6.10, stock: 2240, successRate: 97, tag: "DATING", category: "dating" },
  { id: "hud-app", name: "Hud", price: 5.95, stock: 2630, successRate: 97, tag: "DATING", category: "dating" },
  { id: "jaumo", name: "Jaumo", price: 5.75, stock: 3780, successRate: 98, tag: "DATING", category: "dating" },
  { id: "lovoo", name: "Lovoo", price: 5.90, stock: 3450, successRate: 98, tag: "DATING", category: "dating" },
  { id: "tagged", name: "Tagged", price: 5.65, stock: 4120, successRate: 98, tag: "DATING", category: "dating" },
  { id: "meetme", name: "MeetMe", price: 5.70, stock: 3980, successRate: 98, tag: "DATING", category: "dating" },
  { id: "skout", name: "Skout", price: 5.65, stock: 3820, successRate: 98, tag: "DATING", category: "dating" },
  { id: "mamba", name: "Mamba", price: 5.80, stock: 3560, successRate: 98, tag: "DATING", category: "dating" },
  { id: "loveplanet", name: "LovePlanet", price: 5.75, stock: 2940, successRate: 97, tag: "DATING", category: "dating" },
  { id: "tandem", name: "Tandem", price: 5.60, stock: 4210, successRate: 98, tag: "DATING", category: "dating" },
  { id: "hellotalk", name: "HelloTalk", price: 5.65, stock: 4050, successRate: 98, tag: "DATING", category: "dating" },
  { id: "boo-dating", name: "Boo", price: 5.95, stock: 2870, successRate: 97, tag: "DATING", category: "dating" },
  { id: "fruzo", name: "Fruzo", price: 5.75, stock: 2540, successRate: 97, tag: "DATING", category: "dating" },
  { id: "clover-dating", name: "Clover", price: 6.05, stock: 2320, successRate: 97, tag: "DATING", category: "dating" },
  { id: "once-dating", name: "Once", price: 5.95, stock: 2180, successRate: 97, tag: "DATING", category: "dating" },
  { id: "thursday", name: "Thursday", price: 6.20, stock: 1640, successRate: 96, tag: "DATING", category: "dating" },
  { id: "breeze-dating", name: "Breeze", price: 6.15, stock: 1590, successRate: 96, tag: "DATING", category: "dating" },
  { id: "inner-circle", name: "Inner Circle", price: 6.50, stock: 1480, successRate: 95, tag: "DATING", category: "dating" },
  { id: "hily", name: "Hily", price: 6.10, stock: 2960, successRate: 97, tag: "DATING", category: "dating" },
  { id: "wizz", name: "Wizz", price: 5.85, stock: 3390, successRate: 98, tag: "DATING", category: "dating" },
  { id: "yubo", name: "Yubo", price: 5.80, stock: 3620, successRate: 98, tag: "DATING", category: "dating" },
  { id: "wink-app", name: "Wink", price: 5.75, stock: 3480, successRate: 98, tag: "DATING", category: "dating" },
  { id: "hoop-app", name: "Hoop", price: 5.75, stock: 3170, successRate: 98, tag: "DATING", category: "dating" },
  { id: "swipr", name: "Swipr", price: 5.80, stock: 2890, successRate: 97, tag: "DATING", category: "dating" },
  { id: "lmk-chat", name: "LMK", price: 5.70, stock: 2710, successRate: 97, tag: "DATING", category: "dating" },
  { id: "sayhi", name: "SayHi", price: 5.65, stock: 3250, successRate: 98, tag: "DATING", category: "dating" },
  { id: "mico-chat", name: "Mico", price: 5.75, stock: 3100, successRate: 98, tag: "DATING", category: "dating" },
  { id: "azar", name: "Azar", price: 6.00, stock: 2840, successRate: 97, tag: "DATING", category: "dating" },
  { id: "bermudas", name: "Bermudas", price: 5.85, stock: 2430, successRate: 97, tag: "DATING", category: "dating" },
  { id: "livu", name: "LivU", price: 5.95, stock: 2670, successRate: 97, tag: "DATING", category: "dating" },
  { id: "holla", name: "Holla", price: 5.85, stock: 2910, successRate: 97, tag: "DATING", category: "dating" },
  { id: "monkey-app", name: "Monkey", price: 5.90, stock: 2790, successRate: 97, tag: "DATING", category: "dating" },
  { id: "ometv", name: "OmeTV", price: 5.85, stock: 3040, successRate: 98, tag: "DATING", category: "dating" },
  { id: "chamet", name: "Chamet", price: 5.90, stock: 3180, successRate: 98, tag: "DATING", category: "dating" },
  { id: "tango-live", name: "Tango", price: 5.95, stock: 2950, successRate: 97, tag: "DATING", category: "dating" },
  { id: "bigo-live", name: "Bigo Live", price: 5.85, stock: 3520, successRate: 98, tag: "DATING", category: "dating" },
  { id: "poppo-live", name: "Poppo Live", price: 5.75, stock: 3190, successRate: 98, tag: "DATING", category: "dating" },
  { id: "sugo-chat", name: "Sugo", price: 5.80, stock: 2680, successRate: 97, tag: "DATING", category: "dating" },
  { id: "lamour", name: "Lamour", price: 5.85, stock: 2490, successRate: 97, tag: "DATING", category: "dating" },
  { id: "livmet", name: "Livmet", price: 5.80, stock: 2370, successRate: 97, tag: "DATING", category: "dating" },
  { id: "cherry-live", name: "Cherry Live", price: 5.85, stock: 2140, successRate: 97, tag: "DATING", category: "dating" },
  { id: "tumile", name: "Tumile", price: 5.90, stock: 2290, successRate: 97, tag: "DATING", category: "dating" },
  { id: "joi-live", name: "Joi", price: 5.95, stock: 2110, successRate: 96, tag: "DATING", category: "dating" },
  { id: "coomeet", name: "CooMeet", price: 6.15, stock: 1930, successRate: 96, tag: "DATING", category: "dating" },
  { id: "luckycrush", name: "LuckyCrush", price: 6.10, stock: 1880, successRate: 96, tag: "DATING", category: "dating" },
  { id: "flirtu", name: "Flirtu", price: 5.85, stock: 2210, successRate: 97, tag: "DATING", category: "dating" },
  { id: "loveru", name: "Love.ru", price: 5.80, stock: 2390, successRate: 97, tag: "DATING", category: "dating" },
  { id: "fotostrana", name: "FotoStrana", price: 5.75, stock: 2560, successRate: 97, tag: "DATING", category: "dating" },
  { id: "tabor", name: "Tabor", price: 5.70, stock: 2480, successRate: 97, tag: "DATING", category: "dating" },
  { id: "edarling", name: "eDarling", price: 6.20, stock: 1790, successRate: 96, tag: "DATING", category: "dating" },
  { id: "parship", name: "Parship", price: 6.35, stock: 1620, successRate: 96, tag: "DATING", category: "dating" },
  { id: "elitepartner", name: "ElitePartner", price: 6.45, stock: 1410, successRate: 95, tag: "DATING", category: "dating" },
  { id: "meetic", name: "Meetic", price: 6.25, stock: 1940, successRate: 96, tag: "DATING", category: "dating" },
  { id: "adopteunmec", name: "AdopteUnMec", price: 6.15, stock: 1760, successRate: 96, tag: "DATING", category: "dating" },
  { id: "gleeden", name: "Gleeden", price: 6.40, stock: 1530, successRate: 95, tag: "DATING", category: "dating" },
  { id: "joyclub", name: "Joyclub", price: 6.30, stock: 1680, successRate: 96, tag: "DATING", category: "dating" },
  { id: "finya", name: "Finya", price: 5.85, stock: 2150, successRate: 97, tag: "DATING", category: "dating" },
  { id: "knuddels", name: "Knuddels", price: 5.75, stock: 2340, successRate: 97, tag: "DATING", category: "dating" },
  { id: "c-date", name: "C-Date", price: 6.35, stock: 1690, successRate: 96, tag: "DATING", category: "dating" },
  { id: "victoria-milan", name: "Victoria Milan", price: 6.45, stock: 1520, successRate: 95, tag: "DATING", category: "dating" },
  { id: "casualx", name: "CasualX", price: 6.20, stock: 1810, successRate: 96, tag: "DATING", category: "dating" },
  { id: "stir-dating", name: "Stir", price: 6.25, stock: 1720, successRate: 96, tag: "DATING", category: "dating" },
  { id: "kippo", name: "Kippo", price: 5.95, stock: 2040, successRate: 97, tag: "DATING", category: "dating" },
  { id: "snack-dating", name: "Snack", price: 5.90, stock: 1960, successRate: 97, tag: "DATING", category: "dating" },
  { id: "lolly-dating", name: "Lolly", price: 5.85, stock: 1890, successRate: 97, tag: "DATING", category: "dating" },
  { id: "taimi", name: "Taimi", price: 6.10, stock: 2430, successRate: 97, tag: "DATING", category: "dating" },
  { id: "lex-dating", name: "Lex", price: 6.00, stock: 1910, successRate: 97, tag: "DATING", category: "dating" },

  // 50 US Banking & Financial Apps
  { id: "us-bank", name: "US Bank", price: 7.50, stock: 1480, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "cash-app", name: "Cash App", price: 7.25, stock: 2150, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "chase-bank", name: "Chase Bank", price: 7.75, stock: 1620, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "bank-of-america", name: "Bank of America", price: 7.65, stock: 1540, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "wells-fargo", name: "Wells Fargo", price: 7.60, stock: 1490, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "citibank", name: "Citibank / Citi Mobile", price: 7.55, stock: 1380, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "capital-one", name: "Capital One", price: 7.45, stock: 1710, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "td-bank", name: "TD Bank", price: 7.35, stock: 1390, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "pnc-bank", name: "PNC Bank", price: 7.35, stock: 1260, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "truist-bank", name: "Truist Bank", price: 7.30, stock: 1180, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "fifth-third", name: "Fifth Third Bank", price: 7.25, stock: 1090, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "regions-bank", name: "Regions Bank", price: 7.20, stock: 1120, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "huntington-bank", name: "Huntington Bank", price: 7.20, stock: 1050, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "keybank", name: "KeyBank", price: 7.15, stock: 980, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "mt-bank", name: "M&T Bank", price: 7.25, stock: 1020, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "citizens-bank", name: "Citizens Bank", price: 7.20, stock: 1140, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "bmo-us", name: "BMO US", price: 7.30, stock: 940, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "ally-bank", name: "Ally Bank", price: 7.15, stock: 1310, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "sofi-bank", name: "SoFi Bank", price: 7.10, stock: 1690, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "chime", name: "Chime", price: 7.00, stock: 2040, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "venmo", name: "Venmo", price: 6.95, stock: 2290, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "zelle", name: "Zelle", price: 7.25, stock: 1870, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "discover-bank", name: "Discover Bank", price: 7.20, stock: 1410, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "amex", name: "American Express", price: 7.50, stock: 1360, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "charles-schwab", name: "Charles Schwab", price: 7.55, stock: 1220, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "fidelity", name: "Fidelity Investments", price: 7.45, stock: 1340, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "vanguard", name: "Vanguard", price: 7.40, stock: 1190, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "etrade", name: "E*TRADE", price: 7.35, stock: 1110, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "robinhood", name: "Robinhood", price: 6.95, stock: 1950, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "navy-federal", name: "Navy Federal Credit Union", price: 7.80, stock: 960, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "usaa", name: "USAA", price: 7.75, stock: 910, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "penfed", name: "PenFed Credit Union", price: 7.35, stock: 890, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "first-citizens", name: "First Citizens Bank", price: 7.30, stock: 870, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "comerica", name: "Comerica Bank", price: 7.25, stock: 840, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "zions-bank", name: "Zions Bank", price: 7.20, stock: 820, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "webster-bank", name: "Webster Bank", price: 7.20, stock: 860, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "valley-national", name: "Valley National Bank", price: 7.15, stock: 830, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "synchrony-bank", name: "Synchrony Bank", price: 7.15, stock: 1160, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "marcus-goldman", name: "Marcus by Goldman Sachs", price: 7.40, stock: 1080, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "barclays-us", name: "Barclays US", price: 7.35, stock: 970, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "hsbc-us", name: "HSBC US", price: 7.45, stock: 950, successRate: 95, tag: "US BANK", category: "banking" },
  { id: "varo-bank", name: "Varo Bank", price: 6.95, stock: 1520, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "current-bank", name: "Current", price: 6.90, stock: 1640, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "dave-bank", name: "Dave Banking", price: 6.85, stock: 1710, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "moneylion", name: "MoneyLion", price: 6.90, stock: 1590, successRate: 97, tag: "US BANK", category: "banking" },
  { id: "albert-bank", name: "Albert", price: 6.85, stock: 1470, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "rocket-money", name: "Rocket Money", price: 6.90, stock: 1430, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "mercury-bank", name: "Mercury Bank", price: 7.60, stock: 1120, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "brex", name: "Brex", price: 7.65, stock: 990, successRate: 96, tag: "US BANK", category: "banking" },
  { id: "acorns", name: "Acorns", price: 6.85, stock: 1680, successRate: 97, tag: "US BANK", category: "banking" }
];

export const SMS_COUNTRIES_CATALOG: SmsCountryOption[] = [
  { code: "US", name: "United States", dial: "+1", flag: "🇺🇸", multiplier: 1.0 },
  { code: "GB", name: "United Kingdom", dial: "+44", flag: "🇬🇧", multiplier: 0.95 },
  { code: "CA", name: "Canada", dial: "+1", flag: "🇨🇦", multiplier: 1.05 },
  { code: "DE", name: "Germany", dial: "+49", flag: "🇩🇪", multiplier: 1.15 },
  { code: "NL", name: "Netherlands", dial: "+31", flag: "🇳🇱", multiplier: 1.1 },
  { code: "FR", name: "France", dial: "+33", flag: "🇫🇷", multiplier: 1.05 },
  { code: "AU", name: "Australia", dial: "+61", flag: "🇦🇺", multiplier: 1.2 },
  { code: "SG", name: "Singapore", dial: "+65", flag: "🇸🇬", multiplier: 1.15 },
  { code: "ES", name: "Spain", dial: "+34", flag: "🇪🇸", multiplier: 1.0 },
  { code: "IT", name: "Italy", dial: "+39", flag: "🇮🇹", multiplier: 1.05 },
  { code: "IN", name: "India", dial: "+91", flag: "🇮🇳", multiplier: 0.65 },
  { code: "PH", name: "Philippines", dial: "+63", flag: "🇵🇭", multiplier: 0.6 },
  { code: "ID", name: "Indonesia", dial: "+62", flag: "🇮🇩", multiplier: 0.55 },
  { code: "BR", name: "Brazil", dial: "+55", flag: "🇧🇷", multiplier: 0.8 },
  { code: "AF", name: "Afghanistan", dial: "+93", flag: "🇦🇫", multiplier: 0.75 },
  { code: "AL", name: "Albania", dial: "+355", flag: "🇦🇱", multiplier: 0.85 },
  { code: "DZ", name: "Algeria", dial: "+213", flag: "🇩🇿", multiplier: 0.75 },
  { code: "AD", name: "Andorra", dial: "+376", flag: "🇦🇩", multiplier: 1.1 },
  { code: "AO", name: "Angola", dial: "+244", flag: "🇦🇴", multiplier: 0.8 },
  { code: "AG", name: "Antigua and Barbuda", dial: "+1268", flag: "🇦🇬", multiplier: 0.95 },
  { code: "AR", name: "Argentina", dial: "+54", flag: "🇦🇷", multiplier: 0.85 },
  { code: "AM", name: "Armenia", dial: "+374", flag: "🇦🇲", multiplier: 0.8 },
  { code: "AT", name: "Austria", dial: "+43", flag: "🇦🇹", multiplier: 1.15 },
  { code: "AZ", name: "Azerbaijan", dial: "+994", flag: "🇦🇿", multiplier: 0.8 },
  { code: "BS", name: "Bahamas", dial: "+1242", flag: "🇧🇸", multiplier: 1.0 },
  { code: "BH", name: "Bahrain", dial: "+973", flag: "🇧🇭", multiplier: 1.05 },
  { code: "BD", name: "Bangladesh", dial: "+880", flag: "🇧🇩", multiplier: 0.65 },
  { code: "BB", name: "Barbados", dial: "+1246", flag: "🇧🇧", multiplier: 0.95 },
  { code: "BY", name: "Belarus", dial: "+375", flag: "🇧🇾", multiplier: 0.85 },
  { code: "BE", name: "Belgium", dial: "+32", flag: "🇧🇪", multiplier: 1.1 },
  { code: "BZ", name: "Belize", dial: "+501", flag: "🇧🇿", multiplier: 0.9 },
  { code: "BJ", name: "Benin", dial: "+229", flag: "🇧🇯", multiplier: 0.75 },
  { code: "BT", name: "Bhutan", dial: "+975", flag: "🇧🇹", multiplier: 0.8 },
  { code: "BO", name: "Bolivia", dial: "+591", flag: "🇧🇴", multiplier: 0.8 },
  { code: "BA", name: "Bosnia and Herzegovina", dial: "+387", flag: "🇧🇦", multiplier: 0.85 },
  { code: "BW", name: "Botswana", dial: "+267", flag: "🇧🇼", multiplier: 0.8 },
  { code: "BN", name: "Brunei", dial: "+673", flag: "🇧🇳", multiplier: 0.95 },
  { code: "BG", name: "Bulgaria", dial: "+359", flag: "🇧🇬", multiplier: 0.9 },
  { code: "BF", name: "Burkina Faso", dial: "+226", flag: "🇧🇫", multiplier: 0.75 },
  { code: "BI", name: "Burundi", dial: "+257", flag: "🇧🇮", multiplier: 0.75 },
  { code: "CV", name: "Cabo Verde", dial: "+238", flag: "🇨🇻", multiplier: 0.85 },
  { code: "KH", name: "Cambodia", dial: "+855", flag: "🇰🇭", multiplier: 0.7 },
  { code: "CM", name: "Cameroon", dial: "+237", flag: "🇨🇲", multiplier: 0.75 },
  { code: "CF", name: "Central African Republic", dial: "+236", flag: "🇨🇫", multiplier: 0.75 },
  { code: "TD", name: "Chad", dial: "+235", flag: "🇹🇩", multiplier: 0.75 },
  { code: "CL", name: "Chile", dial: "+56", flag: "🇨🇱", multiplier: 0.9 },
  { code: "CN", name: "China", dial: "+86", flag: "🇨🇳", multiplier: 0.95 },
  { code: "CO", name: "Colombia", dial: "+57", flag: "🇨🇴", multiplier: 0.8 },
  { code: "KM", name: "Comoros", dial: "+269", flag: "🇰🇲", multiplier: 0.8 },
  { code: "CG", name: "Congo", dial: "+242", flag: "🇨🇬", multiplier: 0.8 },
  { code: "CD", name: "Congo (DRC)", dial: "+243", flag: "🇨🇩", multiplier: 0.8 },
  { code: "CR", name: "Costa Rica", dial: "+506", flag: "🇨🇷", multiplier: 0.9 },
  { code: "CI", name: "Cote d'Ivoire", dial: "+225", flag: "🇨🇮", multiplier: 0.75 },
  { code: "HR", name: "Croatia", dial: "+385", flag: "🇭🇷", multiplier: 0.95 },
  { code: "CU", name: "Cuba", dial: "+53", flag: "🇨🇺", multiplier: 0.85 },
  { code: "CY", name: "Cyprus", dial: "+357", flag: "🇨🇾", multiplier: 1.0 },
  { code: "CZ", name: "Czechia", dial: "+420", flag: "🇨🇿", multiplier: 1.0 },
  { code: "DK", name: "Denmark", dial: "+45", flag: "🇩🇰", multiplier: 1.2 },
  { code: "DJ", name: "Djibouti", dial: "+253", flag: "🇩🇯", multiplier: 0.8 },
  { code: "DM", name: "Dominica", dial: "+1767", flag: "🇩🇲", multiplier: 0.9 },
  { code: "DO", name: "Dominican Republic", dial: "+1809", flag: "🇩🇴", multiplier: 0.85 },
  { code: "EC", name: "Ecuador", dial: "+593", flag: "🇪🇨", multiplier: 0.85 },
  { code: "EG", name: "Egypt", dial: "+20", flag: "🇪🇬", multiplier: 0.7 },
  { code: "SV", name: "El Salvador", dial: "+503", flag: "🇸🇻", multiplier: 0.85 },
  { code: "GQ", name: "Equatorial Guinea", dial: "+240", flag: "🇬🇶", multiplier: 0.8 },
  { code: "ER", name: "Eritrea", dial: "+291", flag: "🇪🇷", multiplier: 0.8 },
  { code: "EE", name: "Estonia", dial: "+372", flag: "🇪🇪", multiplier: 1.0 },
  { code: "SZ", name: "Eswatini", dial: "+268", flag: "🇸🇿", multiplier: 0.8 },
  { code: "ET", name: "Ethiopia", dial: "+251", flag: "🇪🇹", multiplier: 0.75 },
  { code: "FJ", name: "Fiji", dial: "+679", flag: "🇫🇯", multiplier: 0.9 },
  { code: "FI", name: "Finland", dial: "+358", flag: "🇫🇮", multiplier: 1.15 },
  { code: "GA", name: "Gabon", dial: "+241", flag: "🇬🇦", multiplier: 0.8 },
  { code: "GM", name: "Gambia", dial: "+220", flag: "🇬🇲", multiplier: 0.75 },
  { code: "GE", name: "Georgia", dial: "+995", flag: "🇬🇪", multiplier: 0.85 },
  { code: "GH", name: "Ghana", dial: "+233", flag: "🇬🇭", multiplier: 0.7 },
  { code: "GR", name: "Greece", dial: "+30", flag: "🇬🇷", multiplier: 1.0 },
  { code: "GD", name: "Grenada", dial: "+1473", flag: "🇬🇩", multiplier: 0.95 },
  { code: "GT", name: "Guatemala", dial: "+502", flag: "🇬🇹", multiplier: 0.85 },
  { code: "GN", name: "Guinea", dial: "+224", flag: "🇬🇳", multiplier: 0.75 },
  { code: "GW", name: "Guinea-Bissau", dial: "+245", flag: "🇬🇼", multiplier: 0.75 },
  { code: "GY", name: "Guyana", dial: "+592", flag: "🇬🇾", multiplier: 0.85 },
  { code: "HT", name: "Haiti", dial: "+509", flag: "🇭🇹", multiplier: 0.8 },
  { code: "HN", name: "Honduras", dial: "+504", flag: "🇭🇳", multiplier: 0.85 },
  { code: "HK", name: "Hong Kong", dial: "+852", flag: "🇭🇰", multiplier: 1.1 },
  { code: "HU", name: "Hungary", dial: "+36", flag: "🇭🇺", multiplier: 0.95 },
  { code: "IS", name: "Iceland", dial: "+354", flag: "🇮🇸", multiplier: 1.15 },
  { code: "IR", name: "Iran", dial: "+98", flag: "🇮🇷", multiplier: 0.8 },
  { code: "IQ", name: "Iraq", dial: "+964", flag: "🇮🇶", multiplier: 0.8 },
  { code: "IE", name: "Ireland", dial: "+353", flag: "🇮🇪", multiplier: 1.15 },
  { code: "IL", name: "Israel", dial: "+972", flag: "🇮🇱", multiplier: 1.15 },
  { code: "JM", name: "Jamaica", dial: "+1876", flag: "🇯🇲", multiplier: 0.9 },
  { code: "JP", name: "Japan", dial: "+81", flag: "🇯🇵", multiplier: 1.25 },
  { code: "JO", name: "Jordan", dial: "+962", flag: "🇯🇴", multiplier: 0.9 },
  { code: "KZ", name: "Kazakhstan", dial: "+7", flag: "🇰🇿", multiplier: 0.8 },
  { code: "KE", name: "Kenya", dial: "+254", flag: "🇰🇪", multiplier: 0.7 },
  { code: "KI", name: "Kiribati", dial: "+686", flag: "🇰🇮", multiplier: 0.9 },
  { code: "XK", name: "Kosovo", dial: "+383", flag: "🇽🇰", multiplier: 0.85 },
  { code: "KW", name: "Kuwait", dial: "+965", flag: "🇰🇼", multiplier: 1.1 },
  { code: "KG", name: "Kyrgyzstan", dial: "+996", flag: "🇰🇬", multiplier: 0.75 },
  { code: "LA", name: "Laos", dial: "+856", flag: "🇱🇦", multiplier: 0.75 },
  { code: "LV", name: "Latvia", dial: "+371", flag: "🇱🇻", multiplier: 0.95 },
  { code: "LB", name: "Lebanon", dial: "+961", flag: "🇱🇧", multiplier: 0.85 },
  { code: "LS", name: "Lesotho", dial: "+266", flag: "🇱🇸", multiplier: 0.8 },
  { code: "LR", name: "Liberia", dial: "+231", flag: "🇱🇷", multiplier: 0.75 },
  { code: "LY", name: "Libya", dial: "+218", flag: "🇱🇾", multiplier: 0.8 },
  { code: "LI", name: "Liechtenstein", dial: "+423", flag: "🇱🇮", multiplier: 1.2 },
  { code: "LT", name: "Lithuania", dial: "+370", flag: "🇱🇹", multiplier: 0.95 },
  { code: "LU", name: "Luxembourg", dial: "+352", flag: "🇱🇺", multiplier: 1.2 },
  { code: "MO", name: "Macau", dial: "+853", flag: "🇲🇴", multiplier: 1.05 },
  { code: "MG", name: "Madagascar", dial: "+261", flag: "🇲🇬", multiplier: 0.75 },
  { code: "MW", name: "Malawi", dial: "+265", flag: "🇲🇼", multiplier: 0.75 },
  { code: "MY", name: "Malaysia", dial: "+60", flag: "🇲🇾", multiplier: 0.75 },
  { code: "MV", name: "Maldives", dial: "+960", flag: "🇲🇻", multiplier: 0.9 },
  { code: "ML", name: "Mali", dial: "+223", flag: "🇲🇱", multiplier: 0.75 },
  { code: "MT", name: "Malta", dial: "+356", flag: "🇲🇹", multiplier: 1.05 },
  { code: "MH", name: "Marshall Islands", dial: "+692", flag: "🇲🇭", multiplier: 0.95 },
  { code: "MR", name: "Mauritania", dial: "+222", flag: "🇲🇷", multiplier: 0.75 },
  { code: "MU", name: "Mauritius", dial: "+230", flag: "🇲🇺", multiplier: 0.85 },
  { code: "MX", name: "Mexico", dial: "+52", flag: "🇲🇽", multiplier: 0.85 },
  { code: "FM", name: "Micronesia", dial: "+691", flag: "🇫🇲", multiplier: 0.95 },
  { code: "MD", name: "Moldova", dial: "+373", flag: "🇲🇩", multiplier: 0.8 },
  { code: "MC", name: "Monaco", dial: "+377", flag: "🇲🇨", multiplier: 1.25 },
  { code: "MN", name: "Mongolia", dial: "+976", flag: "🇲🇳", multiplier: 0.8 },
  { code: "ME", name: "Montenegro", dial: "+382", flag: "🇲🇪", multiplier: 0.9 },
  { code: "MA", name: "Morocco", dial: "+212", flag: "🇲🇦", multiplier: 0.75 },
  { code: "MZ", name: "Mozambique", dial: "+258", flag: "🇲🇿", multiplier: 0.75 },
  { code: "MM", name: "Myanmar", dial: "+95", flag: "🇲🇲", multiplier: 0.7 },
  { code: "NA", name: "Namibia", dial: "+264", flag: "🇳🇦", multiplier: 0.8 },
  { code: "NR", name: "Nauru", dial: "+674", flag: "🇳🇷", multiplier: 0.95 },
  { code: "NP", name: "Nepal", dial: "+977", flag: "🇳🇵", multiplier: 0.7 },
  { code: "NZ", name: "New Zealand", dial: "+64", flag: "🇳🇿", multiplier: 1.2 },
  { code: "NI", name: "Nicaragua", dial: "+505", flag: "🇳🇮", multiplier: 0.8 },
  { code: "NE", name: "Niger", dial: "+227", flag: "🇳🇪", multiplier: 0.75 },
  { code: "NG", name: "Nigeria", dial: "+234", flag: "🇳🇬", multiplier: 0.65 },
  { code: "KP", name: "North Korea", dial: "+850", flag: "🇰🇵", multiplier: 1.0 },
  { code: "MK", name: "North Macedonia", dial: "+389", flag: "🇲🇰", multiplier: 0.85 },
  { code: "NO", name: "Norway", dial: "+47", flag: "🇳🇴", multiplier: 1.2 },
  { code: "OM", name: "Oman", dial: "+968", flag: "🇴🇲", multiplier: 1.0 },
  { code: "PK", name: "Pakistan", dial: "+92", flag: "🇵🇰", multiplier: 0.65 },
  { code: "PW", name: "Palau", dial: "+680", flag: "🇵🇼", multiplier: 0.95 },
  { code: "PS", name: "Palestine", dial: "+970", flag: "🇵🇸", multiplier: 0.85 },
  { code: "PA", name: "Panama", dial: "+507", flag: "🇵🇦", multiplier: 0.9 },
  { code: "PG", name: "Papua New Guinea", dial: "+675", flag: "🇵🇬", multiplier: 0.85 },
  { code: "PY", name: "Paraguay", dial: "+595", flag: "🇵🇾", multiplier: 0.8 },
  { code: "PE", name: "Peru", dial: "+51", flag: "🇵🇪", multiplier: 0.85 },
  { code: "PL", name: "Poland", dial: "+48", flag: "🇵🇱", multiplier: 0.95 },
  { code: "PT", name: "Portugal", dial: "+351", flag: "🇵🇹", multiplier: 1.0 },
  { code: "PR", name: "Puerto Rico", dial: "+1787", flag: "🇵🇷", multiplier: 1.0 },
  { code: "QA", name: "Qatar", dial: "+974", flag: "🇶🇦", multiplier: 1.1 },
  { code: "RO", name: "Romania", dial: "+40", flag: "🇷🇴", multiplier: 0.9 },
  { code: "RU", name: "Russia", dial: "+7", flag: "🇷🇺", multiplier: 0.8 },
  { code: "RW", name: "Rwanda", dial: "+250", flag: "🇷🇼", multiplier: 0.75 },
  { code: "KN", name: "Saint Kitts and Nevis", dial: "+1869", flag: "🇰🇳", multiplier: 0.95 },
  { code: "LC", name: "Saint Lucia", dial: "+1758", flag: "🇱🇨", multiplier: 0.95 },
  { code: "VC", name: "Saint Vincent", dial: "+1784", flag: "🇻🇨", multiplier: 0.95 },
  { code: "WS", name: "Samoa", dial: "+685", flag: "🇼🇸", multiplier: 0.9 },
  { code: "SM", name: "San Marino", dial: "+378", flag: "🇸🇲", multiplier: 1.1 },
  { code: "ST", name: "Sao Tome and Principe", dial: "+239", flag: "🇸🇹", multiplier: 0.85 },
  { code: "SA", name: "Saudi Arabia", dial: "+966", flag: "🇸🇦", multiplier: 1.05 },
  { code: "SN", name: "Senegal", dial: "+221", flag: "🇸🇳", multiplier: 0.75 },
  { code: "RS", name: "Serbia", dial: "+381", flag: "🇷🇸", multiplier: 0.85 },
  { code: "SC", name: "Seychelles", dial: "+248", flag: "🇸🇨", multiplier: 0.95 },
  { code: "SL", name: "Sierra Leone", dial: "+232", flag: "🇸🇱", multiplier: 0.75 },
  { code: "SK", name: "Slovakia", dial: "+421", flag: "🇸🇰", multiplier: 0.95 },
  { code: "SI", name: "Slovenia", dial: "+386", flag: "🇸🇮", multiplier: 1.0 },
  { code: "SB", name: "Solomon Islands", dial: "+677", flag: "🇸🇧", multiplier: 0.9 },
  { code: "SO", name: "Somalia", dial: "+252", flag: "🇸🇴", multiplier: 0.75 },
  { code: "ZA", name: "South Africa", dial: "+27", flag: "🇿🇦", multiplier: 0.8 },
  { code: "KR", name: "South Korea", dial: "+82", flag: "🇰🇷", multiplier: 1.2 },
  { code: "SS", name: "South Sudan", dial: "+211", flag: "🇸🇸", multiplier: 0.75 },
  { code: "LK", name: "Sri Lanka", dial: "+94", flag: "🇱🇰", multiplier: 0.7 },
  { code: "SD", name: "Sudan", dial: "+249", flag: "🇸🇩", multiplier: 0.75 },
  { code: "SR", name: "Suriname", dial: "+597", flag: "🇸🇷", multiplier: 0.85 },
  { code: "SE", name: "Sweden", dial: "+46", flag: "🇸🇪", multiplier: 1.15 },
  { code: "CH", name: "Switzerland", dial: "+41", flag: "🇨🇭", multiplier: 1.25 },
  { code: "SY", name: "Syria", dial: "+963", flag: "🇸🇾", multiplier: 0.8 },
  { code: "TW", name: "Taiwan", dial: "+886", flag: "🇹🇼", multiplier: 1.05 },
  { code: "TJ", name: "Tajikistan", dial: "+992", flag: "🇹🇯", multiplier: 0.75 },
  { code: "TZ", name: "Tanzania", dial: "+255", flag: "🇹🇿", multiplier: 0.75 },
  { code: "TH", name: "Thailand", dial: "+66", flag: "🇹🇭", multiplier: 0.75 },
  { code: "TL", name: "Timor-Leste", dial: "+670", flag: "🇹🇱", multiplier: 0.8 },
  { code: "TG", name: "Togo", dial: "+228", flag: "🇹🇬", multiplier: 0.75 },
  { code: "TO", name: "Tonga", dial: "+676", flag: "🇹🇴", multiplier: 0.9 },
  { code: "TT", name: "Trinidad and Tobago", dial: "+1868", flag: "🇹🇹", multiplier: 0.9 },
  { code: "TN", name: "Tunisia", dial: "+216", flag: "🇹🇳", multiplier: 0.8 },
  { code: "TR", name: "Turkey", dial: "+90", flag: "🇹🇷", multiplier: 0.85 },
  { code: "TM", name: "Turkmenistan", dial: "+993", flag: "🇹🇲", multiplier: 0.8 },
  { code: "TV", name: "Tuvalu", dial: "+688", flag: "🇹🇻", multiplier: 0.95 },
  { code: "UG", name: "Uganda", dial: "+256", flag: "🇺🇬", multiplier: 0.75 },
  { code: "UA", name: "Ukraine", dial: "+380", flag: "🇺🇦", multiplier: 0.8 },
  { code: "AE", name: "United Arab Emirates", dial: "+971", flag: "🇦🇪", multiplier: 1.15 },
  { code: "UY", name: "Uruguay", dial: "+598", flag: "🇺🇾", multiplier: 0.9 },
  { code: "UZ", name: "Uzbekistan", dial: "+998", flag: "🇺🇿", multiplier: 0.75 },
  { code: "VU", name: "Vanuatu", dial: "+678", flag: "🇻🇺", multiplier: 0.9 },
  { code: "VA", name: "Vatican City", dial: "+379", flag: "🇻🇦", multiplier: 1.2 },
  { code: "VE", name: "Venezuela", dial: "+58", flag: "🇻🇪", multiplier: 0.8 },
  { code: "VN", name: "Vietnam", dial: "+84", flag: "🇻🇳", multiplier: 0.65 },
  { code: "YE", name: "Yemen", dial: "+967", flag: "🇾🇪", multiplier: 0.8 },
  { code: "ZM", name: "Zambia", dial: "+260", flag: "🇿🇲", multiplier: 0.75 },
  { code: "ZW", name: "Zimbabwe", dial: "+263", flag: "🇿🇼", multiplier: 0.75 }
];

export const SMS_RENTAL_PACKAGES: RentalPackage[] = [
  { id: "1d", label: "1 Day Express SIM", days: 1, price: 7.5, badge: "TRIAL" },
  { id: "3d", label: "3 Days Private SIM", days: 3, price: 14.0, badge: "SHORT" },
  { id: "7d", label: "7 Days Dedicated SIM", days: 7, price: 24.0, badge: "POPULAR" },
  { id: "30d", label: "30 Days Full Unlimited", days: 30, price: 59.0, badge: "BEST VALUE" }
];

export const SMS_NEWS_ARTICLES = [
  {
    id: "ext-release",
    date: "18 Nov 2026",
    tag: "Release Notes",
    title: "SMSPool extension now available on Chrome and Firefox",
    summary:
      "Our browser extension lets you buy a number, receive your code and fill it into a sign-up form without leaving the page you're on.",
    bullets: [
      "One-click OTP auto-paste for Chrome & Firefox",
      "Instant refund when no SMS arrives before timeout",
      "Dedicated US, UK, CA & EU private SIM pools"
    ]
  },
  {
    id: "eu-sim-pool",
    date: "12 Nov 2026",
    tag: "Network Upgrade",
    title: "New Non-VoIP UK, Germany & Netherlands SIM racks live",
    summary:
      "Added 14,000+ physical SIM slots across London, Frankfurt, and Amsterdam to boost high-trust KYC & Gmail verification success rates above 98%.",
    bullets: [
      "Carrier-verified non-VoIP mobile prefixes",
      "Supports multi-OTP re-verification on same line",
      "Lower latency (<3s) for Banking & Social apps"
    ]
  },
  {
    id: "auto-refund",
    date: "04 Nov 2026",
    tag: "Platform Feature",
    title: "Zero-fee instant balance refunds & multi-SMS mode",
    summary:
      "Need two codes on the same number or timed out? Balance returns automatically to your wallet with zero fee.",
    bullets: [
      "Request second SMS on active numbers free of charge",
      "Auto-credit timeout protection at 15 minutes",
      "Real-time Crypto & Admin Balance top-up"
    ]
  }
];

export function generateSmsApiKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let token = "smsp_live_";
  for (let i = 0; i < 24; i += 1) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

export function generateSmsVirtualNumber(dial: string): string {
  const block1 = Math.floor(200 + Math.random() * 799);
  const block2 = Math.floor(100 + Math.random() * 899);
  const block3 = Math.floor(1000 + Math.random() * 8999);
  return `${dial} ${block1} ${block2} ${block3}`;
}

export function generateSmsOtpCode(): string {
  return String(Math.floor(100000 + Math.random() * 899999));
}

export function formatServiceSmsText(serviceName: string, otp: string): string {
  const lower = serviceName.toLowerCase();
  if (lower.includes("google") || lower.includes("gmail")) {
    return `G-${otp} is your Google verification code. Don't share it with anyone.`;
  }
  if (lower.includes("telegram")) {
    return `Telegram code: ${otp}. Do not give this code to anyone.`;
  }
  if (lower.includes("whatsapp")) {
    return `Your WhatsApp code: ${otp.slice(0, 3)}-${otp.slice(3)}. Never share this code.`;
  }
  if (lower.includes("openai")) {
    return `Your OpenAI API verification code is: ${otp}. Valid for 10 minutes.`;
  }
  if (lower.includes("cash app")) {
    return `Cash App: Your one-time sign-in code is ${otp}. Do not share this code with anyone.`;
  }
  if (
    lower.includes("bank") ||
    lower.includes("chase") ||
    lower.includes("wells") ||
    lower.includes("citi") ||
    lower.includes("chime") ||
    lower.includes("venmo") ||
    lower.includes("zelle") ||
    lower.includes("sofi") ||
    lower.includes("capital one") ||
    lower.includes("usaa")
  ) {
    return `${serviceName} Security Alert: Your one-time passcode is ${otp}. Never share this code; staff will never ask for it.`;
  }
  if (lower.includes("tinder") || lower.includes("bumble") || lower.includes("badoo") || lower.includes("hinge")) {
    return `Your ${serviceName} code is ${otp}. Do not share it with anyone.`;
  }
  return `${serviceName} verification code: ${otp}. Please enter it to confirm your account.`;
}

export function createDefaultSmsState(
  userId = "default_operator",
  displayName = "Operator"
): PersistedSmsState {
  const cleanHandle =
    displayName && displayName !== "System Operator" ? displayName : "Operator";
  return {
    userId,
    displayName: displayName || "System Operator",
    balance: 0,
    deposited: 0,
    ordersCount: 0,
    isLocked: false,
    handle: cleanHandle,
    apiKey: "smsp_live_98f2a41c7d0e3b6284a91f0c",
    autoCopyOtp: true,
    waitingOrders: [],
    historyOrders: [],
    rentals: [],
    deposits: [],
    tickets: [],
    updatedAt: new Date().toISOString()
  };
}
