"use client";

import { useAccount, useReadContract } from "wagmi";
import {
  CASINO_ADDRESS,
  CHIP_ADDRESS,
  casinoAbi,
  chipAbi,
  contractsConfigured,
} from "@/lib/contracts";
import { useCallback } from "react";

export function useCasinoData() {
  const { address } = useAccount();
  const enabled = Boolean(address) && contractsConfigured;

  const chipBalance = useReadContract({
    address: CHIP_ADDRESS,
    abi: chipAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled, refetchInterval: 8000 },
  });

  const ledgerBalance = useReadContract({
    address: CASINO_ADDRESS,
    abi: casinoAbi,
    functionName: "balances",
    args: address ? [address] : undefined,
    query: { enabled, refetchInterval: 8000 },
  });

  const allowance = useReadContract({
    address: CHIP_ADDRESS,
    abi: chipAbi,
    functionName: "allowance",
    args: address ? [address, CASINO_ADDRESS] : undefined,
    query: { enabled },
  });

  const minBet = useReadContract({
    address: CASINO_ADDRESS,
    abi: casinoAbi,
    functionName: "minBet",
    query: { enabled: contractsConfigured },
  });

  const maxBet = useReadContract({
    address: CASINO_ADDRESS,
    abi: casinoAbi,
    functionName: "maxBet",
    query: { enabled: contractsConfigured },
  });

  const freeBankroll = useReadContract({
    address: CASINO_ADDRESS,
    abi: casinoAbi,
    functionName: "freeBankroll",
    query: { enabled: contractsConfigured, refetchInterval: 10000 },
  });

  const lastFaucetAt = useReadContract({
    address: CHIP_ADDRESS,
    abi: chipAbi,
    functionName: "lastFaucetAt",
    args: address ? [address] : undefined,
    query: { enabled },
  });

  const refetchAll = useCallback(() => {
    chipBalance.refetch();
    ledgerBalance.refetch();
    allowance.refetch();
    freeBankroll.refetch();
    lastFaucetAt.refetch();
  }, [chipBalance, ledgerBalance, allowance, freeBankroll, lastFaucetAt]);

  return {
    chipBalance: chipBalance.data as bigint | undefined,
    ledgerBalance: ledgerBalance.data as bigint | undefined,
    allowance: allowance.data as bigint | undefined,
    minBet: minBet.data as bigint | undefined,
    maxBet: maxBet.data as bigint | undefined,
    freeBankroll: freeBankroll.data as bigint | undefined,
    lastFaucetAt: lastFaucetAt.data as bigint | undefined,
    isLoading: chipBalance.isLoading || ledgerBalance.isLoading,
    refetchAll,
  };
}
