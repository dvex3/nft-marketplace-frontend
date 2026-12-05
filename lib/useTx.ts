"use client";

import { useCallback, useState } from "react";
import type { ContractTransactionResponse } from "ethers";
import type { TxState } from "@/components/ui";

export interface TxStep {
  label: string;
  fn: () => Promise<ContractTransactionResponse>;
}

function friendlyError(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  if (/user rejected|rejected the request/i.test(message)) {
    return "Rejected in wallet";
  }
  return message.length > 160 ? `${message.slice(0, 160)}…` : message;
}

/**
 * Runs a sequence of transactions, tracking progress for inline status UI.
 */
export function useTx() {
  const [state, setState] = useState<TxState>({ status: "idle" });

  const run = useCallback(async (steps: TxStep[], onSuccess?: () => void | Promise<void>) => {
    try {
      for (const step of steps) {
        setState({ status: "pending", message: `${step.label} — confirm in wallet…` });
        const tx = await step.fn();
        setState({ status: "pending", message: `${step.label} — waiting for block…` });
        await tx.wait();
      }
      setState({ status: "success", message: "Confirmed" });
      await onSuccess?.();
      setTimeout(() => {
        setState((s) => (s.status === "success" ? { status: "idle" } : s));
      }, 4000);
    } catch (e) {
      setState({ status: "error", message: friendlyError(e) });
    }
  }, []);

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, run, reset };
}
