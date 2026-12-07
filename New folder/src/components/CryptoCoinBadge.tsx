import { CryptoCurrencyId } from "../data/cryptoWallets";

interface CryptoCoinBadgeProps {
  currencyId: CryptoCurrencyId;
  size?: "sm" | "md" | "lg";
}

export default function CryptoCoinBadge({
  currencyId,
  size = "md"
}: CryptoCoinBadgeProps) {
  const dimClass =
    size === "sm"
      ? "w-5 h-5"
      : size === "lg"
        ? "w-9 h-9"
        : "w-7 h-7";

  if (currencyId === "btc") {
    return (
      <svg viewBox="0 0 36 36" className={`${dimClass} shrink-0`} fill="none">
        <circle cx="18" cy="18" r="18" fill="#F7931A" />
        <path
          d="M22.9 15.8c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.6-.4-.7 2.6c-.4-.1-.9-.2-1.3-.3l.7-2.6-1.6-.4-.7 2.7c-.4-.1-.7-.2-1-.2l-2.3-.6-.4 1.7s1.2.3 1.2.3c.7.2.8.6.8 1l-.8 3.2c0 0 .1 0 .2.1h-.2l-1.1 4.5c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.9 2.2.5c.4.1.8.2 1.2.3l-.7 2.7 1.6.4.7-2.7c.4.1.9.2 1.3.3l-.7 2.7 1.6.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.1-3.2-1.5-4 1.1-.2 1.9-1 2.1-2.5zm-3.8 5.2c-.5 2-3.9.9-5 .7l.9-3.6c1.1.3 4.6.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.3c.9.2 3.9.7 3.4 2.6z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (currencyId === "sol") {
    return (
      <svg viewBox="0 0 36 36" className={`${dimClass} shrink-0`} fill="none">
        <defs>
          <linearGradient id="solGrad" x1="6" y1="28" x2="30" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9945FF" />
            <stop offset="50%" stopColor="#19FB9B" />
            <stop offset="100%" stopColor="#00FFA3" />
          </linearGradient>
        </defs>
        <circle cx="18" cy="18" r="18" fill="#0F172A" />
        <path
          d="M11.2 22.8c.2-.2.5-.3.8-.3h14.4c.5 0 .7.6.4.9l-2.8 2.8c-.2.2-.5.3-.8.3H8.8c-.5 0-.7-.6-.4-.9l2.8-2.8zm0-12.6c.2-.2.5-.3.8-.3h14.4c.5 0 .7.6.4.9L24 13.6c-.2.2-.5.3-.8.3H8.8c-.5 0-.7-.6-.4-.9l2.8-2.8zm13.6 6.3c-.2-.2-.5-.3-.8-.3H9.6c-.5 0-.7.6-.4.9l2.8 2.8c.2.2.5.3.8.3h14.4c.5 0 .7-.6.4-.9l-2.8-2.8z"
          fill="url(#solGrad)"
        />
      </svg>
    );
  }

  if (currencyId === "usdc-sol") {
    return (
      <svg viewBox="0 0 36 36" className={`${dimClass} shrink-0`} fill="none">
        <circle cx="18" cy="18" r="18" fill="#2775CA" />
        <path
          d="M14.2 10.1a8.5 8.5 0 0 0 0 15.8M21.8 10.1a8.5 8.5 0 0 1 0 15.8"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M18 11.2v13.6M20.3 15.1c0-1.1-1-1.8-2.3-1.8s-2.3.7-2.3 1.7c0 1.1.9 1.5 2.4 1.8 1.6.3 2.5.8 2.5 2 0 1.2-1 2-2.6 2s-2.6-.7-2.7-1.9"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // USDT (ERC20 or TRC20)
  return (
    <svg viewBox="0 0 36 36" className={`${dimClass} shrink-0`} fill="none">
      <circle cx="18" cy="18" r="18" fill="#26A17B" />
      <path
        d="M10.5 11.2h15v3.1h-5.6v2.1c3.5.2 6.1.9 6.1 1.8s-2.6 1.6-6.1 1.8v6.2h-3.8v-6.2c-3.5-.2-6.1-.9-6.1-1.8s2.6-1.6 6.1-1.8v-2.1h-5.6v-3.1zm7.5 6.4c-3.1 0-5.4.4-5.4.9s2.3.9 5.4.9 5.4-.4 5.4-.9-2.3-.9-5.4-.9z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
