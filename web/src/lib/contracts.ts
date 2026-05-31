import type { Address } from "viem";

export const CHIP_ADDRESS = (process.env.NEXT_PUBLIC_CHIP_ADDRESS ??
  "0x0000000000000000000000000000000000000000") as Address;

export const CASINO_ADDRESS = (process.env.NEXT_PUBLIC_CASINO_ADDRESS ??
  "0x0000000000000000000000000000000000000000") as Address;

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export const contractsConfigured =
  CHIP_ADDRESS !== ZERO_ADDRESS && CASINO_ADDRESS !== ZERO_ADDRESS;

/** Optional block to start scanning bet history from (set after deploy). */
export const DEPLOY_BLOCK = process.env.NEXT_PUBLIC_DEPLOY_BLOCK
  ? BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK)
  : undefined;

export const chipAbi = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "faucet", stateMutability: "nonpayable", inputs: [], outputs: [] },
  { type: "function", name: "lastFaucetAt", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "FAUCET_AMOUNT", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "FAUCET_COOLDOWN", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "event", name: "FaucetClaimed", inputs: [{ name: "to", type: "address", indexed: true }, { name: "amount", type: "uint256", indexed: false }] },
] as const;

export const casinoAbi = [
  { type: "function", name: "balances", stateMutability: "view", inputs: [{ name: "", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "deposit", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "placeBet", stateMutability: "nonpayable", inputs: [{ name: "amount", type: "uint256" }, { name: "choice", type: "bool" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "settle", stateMutability: "nonpayable", inputs: [{ name: "betId", type: "uint256" }], outputs: [] },
  { type: "function", name: "bets", stateMutability: "view", inputs: [{ name: "", type: "uint256" }], outputs: [{ name: "player", type: "address" }, { name: "amount", type: "uint256" }, { name: "choice", type: "bool" }, { name: "settleBlock", type: "uint64" }, { name: "settled", type: "bool" }, { name: "won", type: "bool" }] },
  { type: "function", name: "minBet", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "maxBet", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "freeBankroll", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "SETTLE_DELAY", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "PAYOUT_BPS", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "BPS", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "event", name: "Deposited", inputs: [{ name: "player", type: "address", indexed: true }, { name: "amount", type: "uint256", indexed: false }, { name: "newBalance", type: "uint256", indexed: false }] },
  { type: "event", name: "Withdrawn", inputs: [{ name: "player", type: "address", indexed: true }, { name: "amount", type: "uint256", indexed: false }, { name: "newBalance", type: "uint256", indexed: false }] },
  { type: "event", name: "BetPlaced", inputs: [{ name: "betId", type: "uint256", indexed: true }, { name: "player", type: "address", indexed: true }, { name: "amount", type: "uint256", indexed: false }, { name: "choice", type: "bool", indexed: false }, { name: "settleBlock", type: "uint256", indexed: false }] },
  { type: "event", name: "BetSettled", inputs: [{ name: "betId", type: "uint256", indexed: true }, { name: "player", type: "address", indexed: true }, { name: "won", type: "bool", indexed: false }, { name: "payout", type: "uint256", indexed: false }, { name: "randomSeed", type: "uint256", indexed: false }] },
  { type: "event", name: "BetVoided", inputs: [{ name: "betId", type: "uint256", indexed: true }, { name: "player", type: "address", indexed: true }, { name: "refunded", type: "uint256", indexed: false }] },
] as const;
