"use client";

import Image from "next/image";
import { useState } from "react";
import { usePublicClient, useWriteContract } from "wagmi";
import { decodeEventLog, type PublicClient } from "viem";
import { CASINO_ADDRESS, casinoAbi } from "@/lib/contracts";
import { fmtChip, toChipUnits, txUrl } from "@/lib/format";
import { useToast } from "@/components/Toast";
import { friendlyError } from "@/components/Faucet";

type Phase = "idle" | "sending" | "waiting" | "settling" | "result";
type Result = { kind: "won" | "lost" | "void"; choice: boolean; payout: bigint };

async function waitForBlock(client: PublicClient, target: bigint) {
  // Settlement needs block.number > settleBlock so blockhash(settleBlock) exists.
  for (let i = 0; i < 40; i++) {
    const current = await client.getBlockNumber();
    if (current > target) return;
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error("Timed out waiting for the settle block.");
}

export function CoinFlip({
  ledgerBalance,
  minBet,
  maxBet,
  freeBankroll,
  onDone,
}: {
  ledgerBalance?: bigint;
  minBet?: bigint;
  maxBet?: bigint;
  freeBankroll?: bigint;
  onDone: () => void;
}) {
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { toast } = useToast();

  const [choice, setChoice] = useState(true); // true = heads
  const [amount, setAmount] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<Result | null>(null);

  const units = toChipUnits(amount);
  const potentialWin = (units * 19600n) / 10000n;

  const belowMin = minBet !== undefined && units > 0n && units < minBet;
  const aboveMax = maxBet !== undefined && units > maxBet;
  const overBalance = ledgerBalance !== undefined && units > ledgerBalance;
  const bankrollShort = freeBankroll !== undefined && potentialWin > freeBankroll;
  const invalid = units <= 0n || belowMin || aboveMax || overBalance || bankrollShort;

  async function flip() {
    if (!publicClient || invalid) return;
    setResult(null);
    setPhase("sending");
    try {
      const betChoice = choice;
      const betHash = await writeContractAsync({
        address: CASINO_ADDRESS,
        abi: casinoAbi,
        functionName: "placeBet",
        args: [units, betChoice],
      });
      toast({ kind: "info", message: "Bet placed — locking in a future block…", href: txUrl(betHash) });
      const betReceipt = await publicClient.waitForTransactionReceipt({ hash: betHash });
      if (betReceipt.status !== "success") {
        toast({ kind: "error", message: "Bet transaction reverted on-chain." });
        setPhase("idle");
        return;
      }

      let betId: bigint | null = null;
      let settleBlock: bigint | null = null;
      for (const log of betReceipt.logs) {
        if (log.address.toLowerCase() !== CASINO_ADDRESS.toLowerCase()) continue;
        try {
          const parsed = decodeEventLog({ abi: casinoAbi, data: log.data, topics: log.topics });
          if (parsed.eventName === "BetPlaced") {
            const a = parsed.args as { betId: bigint; settleBlock: bigint };
            betId = a.betId;
            settleBlock = a.settleBlock;
            break;
          }
        } catch {
          /* not our event */
        }
      }
      if (betId === null || settleBlock === null) {
        toast({ kind: "error", message: "Could not read the bet id." });
        setPhase("idle");
        return;
      }

      setPhase("waiting");
      await waitForBlock(publicClient, settleBlock);

      setPhase("settling");
      const settleHash = await writeContractAsync({
        address: CASINO_ADDRESS,
        abi: casinoAbi,
        functionName: "settle",
        args: [betId],
      });
      toast({ kind: "info", message: "Revealing the result on-chain…", href: txUrl(settleHash) });
      const settleReceipt = await publicClient.waitForTransactionReceipt({ hash: settleHash });
      if (settleReceipt.status !== "success") {
        toast({ kind: "error", message: "Settlement reverted on-chain." });
        setPhase("idle");
        return;
      }

      let res: Result | null = null;
      for (const log of settleReceipt.logs) {
        if (log.address.toLowerCase() !== CASINO_ADDRESS.toLowerCase()) continue;
        try {
          const parsed = decodeEventLog({ abi: casinoAbi, data: log.data, topics: log.topics });
          if (parsed.eventName === "BetSettled") {
            const a = parsed.args as { won: boolean; payout: bigint };
            res = { kind: a.won ? "won" : "lost", choice: betChoice, payout: a.payout };
          } else if (parsed.eventName === "BetVoided") {
            const a = parsed.args as { refunded: bigint };
            res = { kind: "void", choice: betChoice, payout: a.refunded };
          }
        } catch {
          /* not our event */
        }
      }

      setResult(res);
      setPhase("result");
      if (res?.kind === "won") toast({ kind: "success", message: `You won ${fmtChip(res.payout)} CHIP!` });
      else if (res?.kind === "lost") toast({ kind: "error", message: "Tough luck — you lost this flip." });
      else toast({ kind: "info", message: "Bet voided — your stake was refunded." });
      onDone();
    } catch (e) {
      toast({ kind: "error", message: friendlyError(e) });
      setPhase("idle");
    }
  }

  const busy = phase === "sending" || phase === "waiting" || phase === "settling";
  const landed = result ? (result.kind === "won" ? result.choice : !result.choice) : choice;

  return (
    <div className="card relative isolate overflow-hidden p-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src="/bg-game.png"
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-[#0b0f1d]/10" />
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Coin Flip</h2>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-slate-400">
          Win pays 1.96× · 2% house edge
        </span>
      </div>

      <div className="mt-5 grid gap-6 sm:grid-cols-2 sm:items-center">
        <div className="order-2 flex flex-col sm:order-1">
          <div className="mb-4 grid grid-cols-2 gap-2">
            {[
              { v: true, label: "Heads", img: "/coin-heads.png" },
              { v: false, label: "Tails", img: "/coin-tails.png" },
            ].map((o) => (
              <button
                key={o.label}
                disabled={busy}
                onClick={() => setChoice(o.v)}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                  choice === o.v
                    ? "border-amber-500 bg-amber-500/15 text-amber-200"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                <Image
                  src={o.img}
                  alt=""
                  width={24}
                  height={24}
                  className={`h-6 w-6 rounded-full object-cover transition ${
                    choice === o.v ? "" : "opacity-70 grayscale"
                  }`}
                />
                {o.label}
              </button>
            ))}
          </div>

          <input
            inputMode="decimal"
            value={amount}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Stake (CHIP)"
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-lg tabular-nums outline-none focus:border-amber-500/60 disabled:opacity-50"
          />

          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>
              Limits: {fmtChip(minBet)}–{fmtChip(maxBet)} CHIP
            </span>
            {units > 0n && <span>Potential win: {fmtChip(potentialWin)} CHIP</span>}
          </div>

          {belowMin && <p className="mt-1 text-xs text-rose-300">Below minimum bet.</p>}
          {aboveMax && <p className="mt-1 text-xs text-rose-300">Above maximum bet.</p>}
          {overBalance && <p className="mt-1 text-xs text-rose-300">Not enough balance in the casino — deposit first.</p>}
          {bankrollShort && <p className="mt-1 text-xs text-rose-300">House bankroll can&apos;t cover this payout right now.</p>}

          <button
            onClick={flip}
            disabled={busy || invalid}
            className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 px-4 py-3.5 text-base font-extrabold text-[#1a1305] shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Flipping…" : "Flip the coin"}
          </button>

          <p className="mt-3 text-center text-[11px] text-slate-500">
            Two quick confirmations: place the bet, then reveal the result from the locked block&apos;s hash.
          </p>
        </div>

        <div className="order-1 flex flex-col items-center justify-center sm:order-2">
          <div
            className={`relative grid h-32 w-32 place-items-center rounded-full transition-shadow ${
              result && phase === "result"
                ? result.kind === "won"
                  ? "ring-4 ring-emerald-400/60 shadow-[0_0_30px_rgba(52,211,153,0.45)]"
                  : result.kind === "void"
                    ? "ring-4 ring-sky-400/60 shadow-[0_0_30px_rgba(56,189,248,0.4)]"
                    : "ring-4 ring-slate-500/40"
                : ""
            } ${busy ? "coin-flipping" : phase === "result" ? "pop-in" : ""}`}
            style={{ transformStyle: "preserve-3d" }}
          >
            <Image
              src={landed ? "/coin-heads.png" : "/coin-tails.png"}
              alt={landed ? "Heads" : "Tails"}
              width={128}
              height={128}
              priority
              className="h-32 w-32 select-none rounded-full object-cover drop-shadow-xl"
            />
          </div>
          <p className="mt-4 h-5 text-center text-sm text-slate-300">
            {phase === "sending" && "Confirm the bet in your wallet…"}
            {phase === "waiting" && "Locking in a future block (~20s)…"}
            {phase === "settling" && "Confirm settlement to reveal the result…"}
            {phase === "result" && result && (result.kind === "won" ? "You won! 🎉" : result.kind === "void" ? "Voided — refunded." : "You lost.")}
            {phase === "idle" && "Pick a side and your stake."}
          </p>
        </div>
      </div>
    </div>
  );
}
