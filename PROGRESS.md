# Progress log — Crypto Casino Challenge

Memory file across sessions. Update at the end of every phase.

## Decisions

- **Chain:** Ethereum Sepolia (best docs/tooling for a 48h build, zero prior web3 experience).
- **Randomness:** **future-blockhash commit-reveal** (pivoted from Chainlink VRF —
  see below). `placeBet` pins `settleBlock = block.number + 1`; `settle` derives
  `keccak256(blockhash(settleBlock), betId, player)`. Fully on-chain & verifiable,
  no external dependency, settles in ~20s. VRF can drop back in behind the same
  interface for mainnet.
- **Game:** Coin Flip, payout 1.96x (2% house edge).
- **Betting token:** ERC-20 "CHIP" with a faucet so reviewers can play without hunting tokens.

## Pivot: Chainlink VRF -> future blockhash

- Built and deployed first on Chainlink VRF v2.5. On Sepolia the DON never
  fulfilled requests: subscription funded (10 LINK), correct coordinator
  (0x9Ddf...) + keyHash (0x787d...), casino registered as consumer, requests
  within coordinator limits (confs 3, gas 250k) — yet `request count` stayed 0
  and `BetSettled` events stayed 0 across multiple bets and >20 min. Confirmed our
  config was correct via on-chain reads, so the bottleneck was the testnet VRF
  service, outside our control. Pivoted to future-blockhash randomness to ship a
  reliable demo. Verified live on Sepolia end-to-end (deposit -> bet -> settle).

## Deployed addresses (Sepolia)

- CHIP: 0x64C2e9B6972e6A9b6b463e8B57AB31a5D91A43f7 (verified)
- Casino: 0x4aA35d53230C5BCdF97734a6E7C28269aE9682aa (verified, SETTLE_DELAY=1)
- Deploy block: 10960187
- RPC: Alchemy key was rejected ("Must be authenticated!"); using public node
  https://ethereum-sepolia-rpc.publicnode.com for deploy + frontend reads
- Live URL: https://web-five-sepia-17.vercel.app (Vercel, prod)

## Status

- [x] Phase 0 — rules, repo skeleton, manual checklist
- [x] Phase 1 — contracts + green unit tests (9/9 passing)
- [x] Phase 2 — deploy + Etherscan verify (both contracts verified)
- [x] Phase 3 — frontend connect/faucet/deposit/withdraw
- [x] Phase 4 — Coin Flip (bet -> settle) + bet history, verified live on Sepolia
- [x] Phase 5 — Vercel deploy (live), env vars set at build time
- [x] Phase 6 — README + Loom script (README.md, docs/loom-script.md)

Frontend = Next.js 16 + wagmi v2 + viem + RainbowKit + Tailwind v4. Production
build passes, lint clean. Components: Header, BalanceCard, Faucet,
DepositWithdraw, CoinFlip (bet -> settle flow), BetHistory, provably-fair explainer,
network guard + "contracts not configured" guard.

## Next step

Phase 5: Vercel deploy (import repo, set NEXT_PUBLIC_* env vars), then final UX
polish pass and fill the live URL in README + record Loom.

## AI usage notes (for the bonus)

- Hardhat init: `@chainlink/contracts` pulls `era-contracts` via an `ssh://`
  git dep that hangs without a GitHub SSH key. Fixed by overriding ssh->https
  via `GIT_CONFIG_*` env vars (no global git config change).
- TypeScript 6.0.3 got hoisted and broke Hardhat's ts tooling (TS5107/5109);
  pinned `typescript@~5.6.3`.
- OZ version clash: Chainlink's `VRFCoordinatorV2_5Mock` needs OZ v4.9.6 while
  our contracts use OZ v5 (worked around with a tiny custom mock while on VRF).
- Sepolia VRF DON did not fulfill requests despite a correct, funded setup;
  diagnosed with on-chain inspect scripts and pivoted to future-blockhash
  randomness (same two-step interface, no external dependency). VRF code/tests
  removed after the pivot.
