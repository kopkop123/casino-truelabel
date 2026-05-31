"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useCallback, useState } from "react";
import { useAccount, useSwitchChain } from "wagmi";
import { Header } from "@/components/Header";
import { BalanceCard } from "@/components/BalanceCard";
import { Faucet } from "@/components/Faucet";
import { DepositWithdraw } from "@/components/DepositWithdraw";
import { CoinFlip } from "@/components/CoinFlip";
import { BetHistory } from "@/components/BetHistory";
import { GameNav, type View } from "@/components/GameNav";
import { useCasinoData } from "@/hooks/useCasinoData";
import { ACTIVE_CHAIN } from "@/lib/wagmi";
import { contractsConfigured } from "@/lib/contracts";

export default function Home() {
  const { isConnected, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const data = useCasinoData();
  const [flipNonce, setFlipNonce] = useState(0);
  const [view, setView] = useState<View>("coinflip");

  const onFlipDone = useCallback(() => {
    data.refetchAll();
    setFlipNonce((n) => n + 1);
  }, [data]);

  const wrongNetwork = isConnected && chainId !== ACTIVE_CHAIN.id;

  return (
    <>
      <Header
        platformBalance={data.ledgerBalance}
        showBalance={isConnected && !wrongNetwork && contractsConfigured}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-8">
        <section className="mb-8 text-center">
          <h1 className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-4xl font-black tracking-tight text-transparent sm:text-5xl">
            Flip a coin you can&apos;t rig
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">
            A provably fair coin flip on Ethereum Sepolia. Each outcome is derived from the
            hash of a future block that doesn&apos;t exist yet when you bet — so neither the
            house nor you can rig it, and anyone can recompute the result on-chain. The house
            edge is a fixed, public 2%.
          </p>
        </section>

        {!isConnected && (
          <div className="card mx-auto max-w-md p-8 text-center">
            <p className="mb-4 text-slate-300">Connect a wallet on Sepolia to start playing.</p>
            <div className="flex justify-center">
              <ConnectButton />
            </div>
          </div>
        )}

        {isConnected && wrongNetwork && (
          <div className="card mx-auto max-w-md border-amber-500/40 bg-amber-500/10 p-6 text-center">
            <p className="mb-3 text-amber-100">You&apos;re on the wrong network.</p>
            <button
              onClick={() => switchChain({ chainId: ACTIVE_CHAIN.id })}
              className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#1a1305] hover:bg-amber-400"
            >
              Switch to Sepolia
            </button>
          </div>
        )}

        {isConnected && !wrongNetwork && !contractsConfigured && (
          <div className="card mx-auto max-w-md border-rose-500/40 bg-rose-500/10 p-6 text-center text-sm text-rose-100">
            Contracts are not configured yet. Set <code>NEXT_PUBLIC_CHIP_ADDRESS</code> and{" "}
            <code>NEXT_PUBLIC_CASINO_ADDRESS</code> in <code>web/.env.local</code> after deploying.
          </div>
        )}

        {isConnected && !wrongNetwork && contractsConfigured && (
          <div className="grid gap-5 lg:grid-cols-[210px_1fr]">
            <GameNav active={view} onSelect={setView} />

            <div className="flex flex-col gap-5">
              {view === "coinflip" ? (
                <>
                  <CoinFlip
                    ledgerBalance={data.ledgerBalance}
                    minBet={data.minBet}
                    maxBet={data.maxBet}
                    freeBankroll={data.freeBankroll}
                    onDone={onFlipDone}
                  />
                  <BetHistory refreshSignal={flipNonce} />
                </>
              ) : (
                <>
                  <BalanceCard
                    chipBalance={data.chipBalance}
                    ledgerBalance={data.ledgerBalance}
                  />
                  <Faucet lastFaucetAt={data.lastFaucetAt} onDone={data.refetchAll} />
                  <DepositWithdraw
                    chipBalance={data.chipBalance}
                    ledgerBalance={data.ledgerBalance}
                    allowance={data.allowance}
                    onDone={data.refetchAll}
                  />
                </>
              )}
            </div>
          </div>
        )}

        <ProvablyFair />
      </main>

      <footer className="border-t border-white/5 py-6 text-center text-xs text-slate-500">
        Testnet only · No real money · Built for the Vibe-Code Challenge
      </footer>
    </>
  );
}

function ProvablyFair() {
  return (
    <section className="card mt-10 p-6">
      <h2 className="text-lg font-bold">Why this is provably fair</h2>
      <ol className="mt-3 grid gap-3 text-sm text-slate-400 sm:grid-cols-3">
        <li className="rounded-lg bg-white/5 p-3">
          <span className="font-semibold text-slate-200">1. Randomness you can&apos;t fake.</span>{" "}
          When you bet, the contract pins the outcome to the hash of a block a few blocks in the
          future. That hash doesn&apos;t exist yet, so neither the house nor you can know or
          influence it in advance.
        </li>
        <li className="rounded-lg bg-white/5 p-3">
          <span className="font-semibold text-slate-200">2. Open, verified code.</span>{" "}
          The casino contract is verified on Sepolia Etherscan. Read the exact payout math
          (1.96× on a win) and the rule: the result is keccak256(blockhash, betId, player) — heads
          if even, tails if odd.
        </li>
        <li className="rounded-lg bg-white/5 p-3">
          <span className="font-semibold text-slate-200">3. Every flip leaves a trail.</span>{" "}
          Each bet emits on-chain events. Click &quot;proof&quot; on any flip to inspect the
          settlement transaction and recompute the result from public data yourself.
        </li>
      </ol>
    </section>
  );
}
