"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070912]/70 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-lg font-black text-[#1a1305] shadow-lg shadow-amber-500/20">
            ◎
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide">FlipChain</p>
            <p className="text-[11px] text-slate-400">Provably fair · Sepolia testnet</p>
          </div>
        </div>
        <ConnectButton showBalance={false} accountStatus="address" chainStatus="icon" />
      </div>
    </header>
  );
}
