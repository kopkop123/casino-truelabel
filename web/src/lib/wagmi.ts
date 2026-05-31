"use client";

import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia } from "wagmi/chains";
import { http } from "wagmi";

const projectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "00000000000000000000000000000000";

const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || undefined;

export const config = getDefaultConfig({
  appName: "Provably Fair Casino",
  projectId,
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(rpcUrl),
  },
  ssr: true,
});

export const ACTIVE_CHAIN = sepolia;
