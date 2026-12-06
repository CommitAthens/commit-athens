import type { Currency } from "./types";

const SYMBOL: Record<Currency, string> = { EUR: "€", TRY: "₺", TWD: "NT$" };
const SPOKEN: Record<Currency, [string, string]> = { EUR: ["euro", "euros"], TRY: ["lira", "lira"], TWD: ["dollar", "dollars"] };

export function fmt(amount: number, currency: Currency): string {
  const n = Number.isInteger(amount) ? amount.toLocaleString("en-US") : amount.toFixed(2);
  return `${SYMBOL[currency]}${n}`;
}

export function spoken(amount: number, currency: Currency): string {
  const n = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return `${n} ${amount === 1 ? SPOKEN[currency][0] : SPOKEN[currency][1]}`;
}

export function pct(n: number): string {
  return `${Math.round(n)}%`;
}

/** Terminal style: euros with cents, lira and Taiwan dollars as whole amounts. */
export function price(amount: number, currency: Currency): string {
  const n = currency === "EUR" ? amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(amount).toLocaleString("en-US");
  return `${SYMBOL[currency]}${n}`;
}

export function pct1(n: number): string {
  return `${n.toFixed(1)}%`;
}
