"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient, useWatchContractEvent } from "wagmi";
import { CASINO_ADDRESS, DEPLOY_BLOCK, casinoAbi, contractsConfigured } from "@/lib/contracts";
import { fmtChip, txUrl } from "@/lib/format";

type Entry = {
  betId: bigint;
  won: boolean;
  payout: bigint;
  randomSeed: bigint;
  txHash: string;
};

export function BetHistory() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);

  const merge = useCallback((incoming: Entry[]) => {
    setEntries((prev) => {
      const map = new Map<string, Entry>();
      [...incoming, ...prev].forEach((e) => map.set(e.betId.toString(), e));
      return Array.from(map.values()).sort((a, b) => (b.betId > a.betId ? 1 : -1)).slice(0, 25);
    });
  }, []);

  useEffect(() => {
    if (!publicClient || !address || !contractsConfigured) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const latest = await publicClient.getBlockNumber();
        const fromBlock = DEPLOY_BLOCK ?? (latest > 90000n ? latest - 90000n : 0n);
        const logs = await publicClient.getContractEvents({
          address: CASINO_ADDRESS,
          abi: casinoAbi,
          eventName: "BetSettled",
          args: { player: address },
          fromBlock,
          toBlock: "latest",
        });
        if (cancelled) return;
        merge(
          logs.map((l) => {
            const a = l.args as { betId: bigint; won: boolean; payout: bigint; randomSeed: bigint };
            return {
              betId: a.betId,
              won: a.won,
              payout: a.payout,
              randomSeed: a.randomSeed,
              txHash: l.transactionHash,
            };
          })
        );
      } catch {
        /* RPC range limits — live watching still works */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [publicClient, address, merge]);

  useWatchContractEvent({
    address: CASINO_ADDRESS,
    abi: casinoAbi,
    eventName: "BetSettled",
    args: address ? { player: address } : undefined,
    enabled: Boolean(address) && contractsConfigured,
    onLogs(logs) {
      merge(
        logs.map((l) => {
          const a = l.args as { betId: bigint; won: boolean; payout: bigint; randomSeed: bigint };
          return {
            betId: a.betId,
            won: a.won,
            payout: a.payout,
            randomSeed: a.randomSeed,
            txHash: l.transactionHash,
          };
        })
      );
    },
  });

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
          {entries.map((e) => (
            <li key={e.betId.toString()} className="flex items-center justify-between py-2.5 text-sm">
              <span className="flex items-center gap-2">
                <span
                  className={`inline-grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${
                    e.won ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-500/20 text-slate-300"
                  }`}
                >
                  {e.randomSeed % 2n === 0n ? "H" : "T"}
                </span>
                <span className={e.won ? "text-emerald-300" : "text-slate-400"}>
                  {e.won ? `Won +${fmtChip(e.payout)}` : "Lost"}
                </span>
              </span>
              <a
                href={txUrl(e.txHash)}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-slate-500 underline hover:text-slate-300"
              >
                proof ↗
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
