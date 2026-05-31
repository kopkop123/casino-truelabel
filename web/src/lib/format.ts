import { formatUnits, parseUnits } from "viem";

export const CHIP_DECIMALS = 18;

export function fmtChip(value?: bigint, maxFractionDigits = 2): string {
  if (value === undefined) return "—";
  const n = Number(formatUnits(value, CHIP_DECIMALS));
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

export function toChipUnits(input: string): bigint {
  // en-US style: strip spaces and thousands separators, keep dot as decimal.
  const cleaned = input.trim().replace(/\s/g, "").replace(/,/g, "");
  if (!cleaned || isNaN(Number(cleaned))) return 0n;
  try {
    return parseUnits(cleaned, CHIP_DECIMALS);
  } catch {
    return 0n;
  }
}

/** Plain, ungrouped string suitable for an input field (e.g. MAX button). */
export function toInputValue(value?: bigint): string {
  if (value === undefined) return "";
  return formatUnits(value, CHIP_DECIMALS);
}

export function shortAddr(addr?: string): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export const SEPOLIA_EXPLORER = "https://sepolia.etherscan.io";

export function txUrl(hash: string): string {
  return `${SEPOLIA_EXPLORER}/tx/${hash}`;
}

export function addressUrl(addr: string): string {
  return `${SEPOLIA_EXPLORER}/address/${addr}`;
}
