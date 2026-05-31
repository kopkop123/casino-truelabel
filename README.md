# FlipChain — a provably fair on-chain coin flip casino

A crypto casino on **Ethereum Sepolia** where you connect a wallet, claim test
chips, deposit, flip a coin, and withdraw your balance — and every outcome is
derived from the hash of a **future block**, so a paranoid player can verify on a
block explorer that the house can't rig it.

> Built for the Vibe-Code Challenge (48h). Testnet only — no real money.

- **Live demo:** `<LIVE_URL>` _(filled after Vercel deploy)_
- **Casino contract (verified):** [`0x4aA35d53230C5BCdF97734a6E7C28269aE9682aa`](https://sepolia.etherscan.io/address/0x4aA35d53230C5BCdF97734a6E7C28269aE9682aa#code)
- **CHIP token (verified):** [`0x64C2e9B6972e6A9b6b463e8B57AB31a5D91A43f7`](https://sepolia.etherscan.io/address/0x64C2e9B6972e6A9b6b463e8B57AB31a5D91A43f7#code)

---

## The user flow

1. **Connect** MetaMask (or any wallet) on Sepolia.
2. **Get chips** — a faucet mints 1,000 test `CHIP` (ERC-20), once per hour.
3. **Deposit** chips into the casino ledger (approve + deposit).
4. **Flip** — pick heads/tails and a stake. Placing the bet pins the outcome to the
   next block; once that block exists you settle the bet (one more click) and the
   result is revealed from its hash. ~20s end to end.
5. **Withdraw** your ledger balance back to your wallet at any time.

---

## What works

- Wallet connect + network guard (prompts to switch to Sepolia).
- ERC-20 faucet with on-chain cooldown.
- Deposit / withdraw with auto-approval, MAX helper, and live balances.
- Coin Flip end-to-end with a two-step commit-reveal: `placeBet` pins a future
  block, `settle` reveals the result from that block's hash.
- House edge baked in: **winning bets pay 1.96× (a fixed, public 2% edge)**.
- Bankroll solvency checks: a bet is rejected if the house can't cover the payout;
  the owner can never withdraw player funds or reserved payouts.
- Bet history read from on-chain `BetSettled` events, each linking to its proof tx.
- Full UX states: pending tx, waiting-for-settle-block, wrong network, rejected tx,
  insufficient balance / out-of-range bet, empty history — all with toasts.
- 9 passing contract unit tests (settle win/lose, reserve accounting, too-early
  guard, void+refund after 256 blocks, double-settle guard, limits, fund safety, faucet).

## What doesn't / known limitations

- Settlement is two transactions (bet, then settle) — inherent to future-blockhash
  randomness, since the deciding block doesn't exist when you bet. The UI automates
  the wait and prompts the settle.
- Future-blockhash randomness is excellent for a testnet game but is theoretically
  influenceable by a block proposer who is willing to forfeit a block; for mainnet
  stakes I'd switch the same interface back to Chainlink VRF (see notes below).
- Bet history backfill uses an RPC `getLogs` range; on a rate-limited public RPC
  the historical scan may be partial, but live settlements always stream in.
- Single game (Coin Flip) and a single bankroll token. No multi-game lobby yet.

---

## Why Ethereum (Sepolia), not Solana

With ~48h and no prior smart-contract experience, **tooling maturity and the
verifiability story won**:

- **Verified source on Etherscan** lets anyone read the payout math and the exact
  outcome rule directly. One-click contract verification is first-class on ETH.
- **Provable fairness on-chain.** Whether via Chainlink VRF or a future block hash,
  Ethereum makes it straightforward to anchor randomness to data nobody can predict
  or change — exactly the "convince a paranoid player" bar the challenge sets.
- **Documentation and AI support** for Solidity + Hardhat + wagmi are far deeper,
  which de-risks an unfamiliar stack on a tight clock.

Solana (devnet + Anchor) is faster and cheaper, but its tooling is more niche —
more unknowns per hour, which is the wrong trade-off here.

---

## Provably fair: how to verify it yourself

A skeptical player can confirm the casino isn't a scam without trusting us:

1. **Read the verified contract** on Sepolia Etherscan
   (`0x4aA35d53230C5BCdF97734a6E7C28269aE9682aa`).
   - `PAYOUT_BPS = 19600`, `BPS = 10000` → a win pays `stake * 1.96`.
   - The outcome is `seed = keccak256(blockhash(settleBlock), betId, player)`,
     and the coin is **heads if `seed` is even, tails if odd**. No house input.
2. **The deciding block is in the future at bet time.** `placeBet` records
   `settleBlock = block.number + 1`. That block hasn't been mined yet, so neither
   the house nor the player can know or influence its hash when the bet is made.
3. **Recompute any flip yourself.** Each bet emits `BetPlaced(betId, …, settleBlock)`
   and later `BetSettled(betId, won, payout, randomSeed)`. Click **"proof"** on a
   flip to open the settlement tx; take `blockhash(settleBlock)` from the explorer
   and recompute the `keccak256` — it matches the `randomSeed` and outcome on-chain.
4. **Solvency is enforced.** `withdrawBankroll` can only touch *free* bankroll —
   never `totalPlayerBalance` or `lockedLiability` reserved for pending bets.

---

## Architecture

```
contracts/                Hardhat + Solidity 0.8.24
  contracts/Chip.sol        ERC-20 test chip with a cooldown faucet
  contracts/Casino.sol      ledger, Coin Flip, future-blockhash settle, bankroll, edge
  test/Casino.test.ts       9 unit tests (settle/void/limits/safety/faucet)
  scripts/deploy.ts         deploy + Etherscan verify + bankroll seed

web/                      Next.js 16 (App Router, TS)
  src/lib/                  wagmi config, contract ABIs/addresses, formatting
  src/hooks/                useCasinoData (reads + refetch)
  src/components/           Header, BalanceCard, Faucet, DepositWithdraw,
                            CoinFlip (bet → settle flow), BetHistory, Toast
  src/app/                  providers + page + theme
```

**Stack:** Solidity, Hardhat, OpenZeppelin · Next.js, React 19,
wagmi v2, viem, RainbowKit, TanStack Query, Tailwind v4.

---

## Run locally

### Contracts

```bash
cd contracts
npm install
npx hardhat test          # 9 passing
```

To deploy to Sepolia, copy `../.env.example` → `contracts/.env` and fill:
`SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `ETHERSCAN_API_KEY`.
No Chainlink subscription is needed — randomness is on-chain.

```bash
npx hardhat run scripts/deploy.ts --network sepolia
```

### Frontend

```bash
cd web
npm install
# copy ../.env.example values into web/.env.local (CHIP/CASINO addresses, etc.)
npm run dev               # http://localhost:3000
```

---

## Hardest unknown I figured out

**Asynchronous on-chain randomness — and not trusting one provider blindly.** I
first built this on **Chainlink VRF v2.5**: `placeBet` requests randomness and a
coordinator callback settles the bet a few blocks later. That two-step design was
the real lesson — store a pending bet, reserve the payout, settle only on the
callback, and keep the bankroll solvent in between.

In testing on Sepolia, the VRF DON simply **stopped fulfilling requests** (a funded
subscription with the correct coordinator/keyHash, casino registered as consumer —
yet `request count` stayed 0). Rather than ship a demo that hangs, I kept the exact
same two-step model but swapped the randomness source to a **future block hash**:
`placeBet` pins `settleBlock = block.number + 1`, and `settle` derives the result
from `keccak256(blockhash(settleBlock), betId, player)`. It's self-contained, settles
in ~20s, and is still fully verifiable on-chain. The interface is identical, so
swapping VRF back in for mainnet is a localized change. Knowing *when to pivot* off
a flaky dependency under a deadline was the hardest call.

## What I'd build next

- Swap Chainlink VRF back in behind the same `placeBet`/`settle` interface for
  mainnet-grade randomness (blockhash is fine for a testnet game, weaker vs. a
  malicious proposer at real stakes).
- More games sharing one bankroll (dice with adjustable odds, roulette).
- A one-click "verify this flip" modal that recomputes the seed from the block hash.
- A subgraph/indexer for fast, complete global and per-player history + leaderboards.
- A small E2E test against a public testnet in CI.

## How I used AI (bonus)

See `PROGRESS.md` for a running log. Highlights:

- **Worked well:** scaffolding the contract + ledger accounting, the two-step
  bet/settle flow, and the whole wagmi/RainbowKit frontend; fast iteration on UX
  states; using scripts to inspect on-chain state to diagnose the VRF stall.
- **Bit me / fixed:** an `ssh://` git dependency in `@chainlink/contracts` hung
  install (forced ssh→https via `GIT_CONFIG_*`); a hoisted TypeScript 6 broke
  Hardhat (pinned 5.6); an OpenZeppelin v4/v5 clash with Chainlink's mock; an empty
  env string slipping past a `??` fallback broke the WalletConnect projectId at
  build time (switched to `||`); and finally Sepolia VRF not fulfilling at all,
  which drove the pivot to future-blockhash randomness.
```
