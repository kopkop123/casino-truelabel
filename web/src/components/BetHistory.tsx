"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import type { PublicClient } from "viem";
import { CASINO_ADDRESS, DEPLOY_BLOCK, casinoAbi, contractsConfigured } from "@/lib/contracts";
import { fmtChip, txUrl } from "@/lib/format";

type Placed = { amount: bigint; choice: boolean };

type Entry = {
  betId: bigint;
  won: boolean;
  payout: bigint;
  randomSeed: bigint;
  amount?: bigint;
  choice?: boolean;
  txHash: string;
};

// Public RPCs cap eth_getLogs to a bounded range, so scan in windows.
const MAX_RANGE = 9000n;
const POLL_INTERVAL = 6000;
const PAYOUT_BPS = 19_600n;
const BPS = 10_000n;

// Scans a [fromBlock, toBlock] range in windows, joining each settled bet with
// its stake/choice from the matching BetPlaced event (kept in `placed` across
// scans, since a bet and its settlement can land in different windows).
async function scanRange(
  client: PublicClient,
  player: `0x${string}`,
  fromBlock: bigint,
  toBlock: bigint,
  placed: Map<string, Placed>
): Promise<Entry[]> {
  const out: Entry[] = [];
  for (let start = fromBlock; start <= toBlock; start += MAX_RANGE + 1n) {
    const end = start + MAX_RANGE > toBlock ? toBlock : start + MAX_RANGE;
    const [placedLogs, settledLogs] = await Promise.all([
      client.getContractEvents({
        address: CASINO_ADDRESS,
        abi: casinoAbi,
        eventName: "BetPlaced",
        args: { player },
        fromBlock: start,
        toBlock: end,
      }),
      client.getContractEvents({
        address: CASINO_ADDRESS,
        abi: casinoAbi,
        eventName: "BetSettled",
        args: { player },
        fromBlock: start,
        toBlock: end,
      }),
    ]);

    for (const l of placedLogs) {
      const a = l.args as { betId: bigint; amount: bigint; choice: boolean };
      placed.set(a.betId.toString(), { amount: a.amount, choice: a.choice });
    }

    for (const l of settledLogs) {
      const a = l.args as { betId: bigint; won: boolean; payout: bigint; randomSeed: bigint };
      const p = placed.get(a.betId.toString());
      // Fallback for wins if the BetPlaced event is outside the scanned range.
      const amount = p?.amount ?? (a.won ? (a.payout * BPS) / PAYOUT_BPS : undefined);
      out.push({
        betId: a.betId,
        won: a.won,
        payout: a.payout,
        randomSeed: a.randomSeed,
        amount,
        choice: p?.choice,
        txHash: l.transactionHash,
      });
    }
  }
  return out;
}

export function BetHistory({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const scannedToRef = useRef<bigint | null>(null);
  const cancelledRef = useRef(false);
  const placedRef = useRef<Map<string, Placed>>(new Map());

  const merge = useCallback((incoming: Entry[]) => {
    if (incoming.length === 0) return;
    setEntries((prev) => {
      const map = new Map<string, Entry>();
      [...incoming, ...prev].forEach((e) => map.set(e.betId.toString(), e));
      return Array.from(map.values()).sort((a, b) => (b.betId > a.betId ? 1 : -1)).slice(0, 25);
    });
  }, []);

  const tick = useCallback(async () => {
    if (!publicClient || !address || !contractsConfigured) return;
    try {
      const latest = await publicClient.getBlockNumber();
      const from =
        scannedToRef.current !== null
          ? scannedToRef.current + 1n
          : (DEPLOY_BLOCK ?? (latest > 90000n ? latest - 90000n : 0n));
      if (from > latest) return;
      const found = await scanRange(publicClient, address, from, latest, placedRef.current);
      if (cancelledRef.current) return;
      scannedToRef.current = latest;
      merge(found);
    } catch {
      /* transient RPC error — next poll retries */
    }
  }, [publicClient, address, merge]);

  useEffect(() => {
    if (!publicClient || !address || !contractsConfigured) return;
    cancelledRef.current = false;
    scannedToRef.current = null;
    placedRef.current = new Map();
    setEntries([]);

    setLoading(true);
    tick().finally(() => {
      if (!cancelledRef.current) setLoading(false);
    });
    const id = setInterval(tick, POLL_INTERVAL);
    return () => {
      cancelledRef.current = true;
      clearInterval(id);
    };
  }, [publicClient, address, tick]);

  // Instant refresh right after a flip settles, instead of waiting for the poll.
  useEffect(() => {
    if (refreshSignal > 0) tick();
  }, [refreshSignal, tick]);

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-300">Your last flips</h2>
        {loading && <span className="text-xs text-slate-500">loading…</span>}
      </div>

      {entries.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">
          No flips yet. Your settled bets and their on-chain proof appear here.
        </p>
      ) : (
        <ul className="divide-y divide-white/5">
          {entries.map((e) => {
            const landedHeads = e.randomSeed % 2n === 0n;
            return (
              <li key={e.betId.toString()} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                      e.won ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/20 text-slate-300"
                    }`}
                  >
                    {landedHeads ? "H" : "T"}
                  </span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate text-slate-300">
                      Bet {fmtChip(e.amount)} CHIP on {e.choice === undefined ? (landedHeads ? "Heads" : "Tails") : e.choice ? "Heads" : "Tails"}
                    </span>
                    <span className={`font-semibold ${e.won ? "text-emerald-300" : "text-rose-300"}`}>
                      {e.won
                        ? `Won +${fmtChip(e.payout)} CHIP`
                        : `Lost ${e.amount !== undefined ? `−${fmtChip(e.amount)} CHIP` : ""}`.trim()}
                    </span>
                  </span>
                </span>
                <a
                  href={txUrl(e.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-xs text-slate-500 underline hover:text-slate-300"
                >
                  proof ↗
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
