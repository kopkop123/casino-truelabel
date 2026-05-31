"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { fmtChip } from "@/lib/format";

export function Header({
  platformBalance,
  showBalance = false,
}: {
  platformBalance?: bigint;
  showBalance?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070912]/70 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-lg font-black text-[#1a1305] shadow-lg shadow-amber-500/20">
            ◎
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide">FlipChain</p>
            <p className="text-[11px] text-slate-400">Provably fair · Sepolia testnet</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {showBalance && (
            <div
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5"
              title="Your balance on the platform"
            >
              <span className="grid h-5 w-5 place-items-center rounded-md bg-amber-500/20 text-[10px] font-black text-amber-300">
                ₵
              </span>
              <span className="text-sm font-bold tabular-nums text-amber-200">
                {fmtChip(platformBalance)}
              </span>
              <span className="hidden text-[11px] text-slate-400 sm:inline">CHIP</span>
            </div>
          )}
          <ConnectButton showBalance={false} accountStatus="address" chainStatus="icon" />
        </div>
      </div>
    </header>
  );
}
