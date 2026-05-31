"use client";

import { fmtChip, addressUrl } from "@/lib/format";
import { CASINO_ADDRESS, CHIP_ADDRESS } from "@/lib/contracts";

export function BalanceCard({
  chipBalance,
  ledgerBalance,
  freeBankroll,
}: {
  chipBalance?: bigint;
  ledgerBalance?: bigint;
  freeBankroll?: bigint;
}) {
  return (
    <div className="card p-5">
      <div className="grid grid-cols-2 gap-4">
        <Stat label="In your wallet" value={`${fmtChip(chipBalance)} CHIP`} accent="text-slate-100" />
        <Stat label="In the casino" value={`${fmtChip(ledgerBalance)} CHIP`} accent="text-amber-300" />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-xs text-slate-400">
        <span>House bankroll: {fmtChip(freeBankroll)} CHIP</span>
        <span className="flex gap-3">
          <a className="underline hover:text-slate-200" href={addressUrl(CHIP_ADDRESS)} target="_blank" rel="noreferrer">
            CHIP ↗
          </a>
          <a className="underline hover:text-slate-200" href={addressUrl(CASINO_ADDRESS)} target="_blank" rel="noreferrer">
            Casino ↗
          </a>
        </span>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}
