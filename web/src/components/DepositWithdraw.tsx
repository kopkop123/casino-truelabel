"use client";

import { useState } from "react";
import { usePublicClient, useWriteContract } from "wagmi";
import { maxUint256 } from "viem";
import { CASINO_ADDRESS, CHIP_ADDRESS, casinoAbi, chipAbi } from "@/lib/contracts";
import { fmtChip, toChipUnits, toInputValue, txUrl } from "@/lib/format";
import { useToast } from "@/components/Toast";
import { friendlyError } from "@/components/Faucet";

type Tab = "deposit" | "withdraw";

export function DepositWithdraw({
  chipBalance,
  ledgerBalance,
  allowance,
  onDone,
}: {
  chipBalance?: bigint;
  ledgerBalance?: bigint;
  allowance?: bigint;
  onDone: () => void;
}) {
  const [tab, setTab] = useState<Tab>("deposit");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const { toast } = useToast();

  const units = toChipUnits(amount);
  const max = tab === "deposit" ? chipBalance : ledgerBalance;
  const exceedsMax = max !== undefined && units > max;
  const needsApproval = tab === "deposit" && (allowance ?? 0n) < units;
  const invalid = units <= 0n || exceedsMax;

  async function run() {
    if (!publicClient || invalid) return;
    setBusy(true);
    try {
      if (tab === "deposit") {
        if (needsApproval) {
          // One-time max approval so future deposits are a single confirmation.
          const approveHash = await writeContractAsync({
            address: CHIP_ADDRESS,
            abi: chipAbi,
            functionName: "approve",
            args: [CASINO_ADDRESS, maxUint256],
          });
          toast({ kind: "info", message: "Approving CHIP (one-time)…", href: txUrl(approveHash) });
          const ar = await publicClient.waitForTransactionReceipt({ hash: approveHash });
          if (ar.status !== "success") throw new Error("Approval reverted on-chain.");
        }
        const hash = await writeContractAsync({
          address: CASINO_ADDRESS,
          abi: casinoAbi,
          functionName: "deposit",
          args: [units],
        });
        toast({ kind: "info", message: "Depositing…", href: txUrl(hash) });
        const r = await publicClient.waitForTransactionReceipt({ hash });
        if (r.status !== "success") throw new Error("Deposit reverted on-chain.");
        toast({ kind: "success", message: `Deposited ${fmtChip(units)} CHIP.` });
      } else {
        const hash = await writeContractAsync({
          address: CASINO_ADDRESS,
          abi: casinoAbi,
          functionName: "withdraw",
          args: [units],
        });
        toast({ kind: "info", message: "Withdrawing…", href: txUrl(hash) });
        const r = await publicClient.waitForTransactionReceipt({ hash });
        if (r.status !== "success") throw new Error("Withdrawal reverted on-chain.");
        toast({ kind: "success", message: `Withdrew ${fmtChip(units)} CHIP to your wallet.` });
      }
      setAmount("");
      onDone();
    } catch (e) {
      toast({ kind: "error", message: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="mb-4 flex rounded-lg bg-white/5 p-1 text-sm">
        {(["deposit", "withdraw"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setAmount("");
            }}
            className={`flex-1 rounded-md py-1.5 font-medium capitalize transition ${
              tab === t ? "bg-amber-500 text-[#1a1305]" : "text-slate-300 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="relative">
        <input
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 pr-16 text-lg tabular-nums outline-none focus:border-amber-500/60"
        />
        <button
          onClick={() => max !== undefined && setAmount(toInputValue(max))}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-white/10 px-2 py-1 text-xs font-medium hover:bg-white/20"
        >
          MAX
        </button>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        Available: {fmtChip(max)} CHIP
        {tab === "deposit" ? " (wallet)" : " (casino)"}
      </p>
      {exceedsMax && <p className="mt-1 text-xs text-rose-300">Amount exceeds available balance.</p>}

      <button
        onClick={run}
        disabled={busy || invalid}
        className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#1a1305] transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy
          ? "Working…"
          : needsApproval
            ? "Approve & Deposit"
              : tab === "deposit"
              ? "Deposit"
              : "Withdraw"}
      </button>

      {tab === "deposit" && needsApproval && units > 0n && (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          First deposit approves CHIP once — after that, deposits are a single confirmation.
        </p>
      )}
    </div>
  );
}
