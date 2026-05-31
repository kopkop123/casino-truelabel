"use client";

import { useState } from "react";
import { usePublicClient, useWriteContract } from "wagmi";
import { CHIP_ADDRESS, chipAbi } from "@/lib/contracts";
import { txUrl } from "@/lib/format";
import { useToast } from "@/components/Toast";

export function Faucet({
  lastFaucetAt,
  onDone,
}: {
  lastFaucetAt?: bigint;
  onDone: () => void;
}) {
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const cooldownLeft =
    lastFaucetAt && lastFaucetAt > 0n
      ? Number(lastFaucetAt) + 3600 - Math.floor(Date.now() / 1000)
      : 0;
  const onCooldown = cooldownLeft > 0;

  async function claim() {
    if (!publicClient) return;
    setBusy(true);
    try {
      const hash = await writeContractAsync({
        address: CHIP_ADDRESS,
        abi: chipAbi,
        functionName: "faucet",
      });
      toast({ kind: "info", message: "Claiming 1,000 CHIP…", href: txUrl(hash) });
      const r = await publicClient.waitForTransactionReceipt({ hash });
      if (r.status !== "success") throw new Error("Faucet claim reverted on-chain.");
      toast({ kind: "success", message: "1,000 CHIP added to your wallet." });
      onDone();
    } catch (e) {
      toast({ kind: "error", message: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={claim}
      disabled={busy || onCooldown}
      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {busy
        ? "Claiming…"
        : onCooldown
          ? `Faucet ready in ${Math.ceil(cooldownLeft / 60)} min`
          : "Get 1,000 test CHIP (faucet)"}
    </button>
  );
}

export function friendlyError(e: unknown): string {
  const msg = (e as { shortMessage?: string; message?: string })?.shortMessage ??
    (e as Error)?.message ??
    "Transaction failed";
  if (/User rejected|denied/i.test(msg)) return "You rejected the transaction.";
  if (/insufficient funds/i.test(msg)) return "Not enough Sepolia ETH for gas.";
  if (/FaucetCooldown/i.test(msg)) return "Faucet is on cooldown, try later.";
  if (/BankrollTooLow/i.test(msg)) return "House bankroll can't cover this bet right now.";
  if (/BetOutOfRange/i.test(msg)) return "Bet is outside the allowed range.";
  if (/InsufficientBalance/i.test(msg)) return "Not enough balance.";
  return msg.length > 120 ? msg.slice(0, 117) + "…" : msg;
}
