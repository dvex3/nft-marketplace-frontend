"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { BrowserProvider, type Eip1193Provider, type JsonRpcSigner } from "ethers";
import { CHAIN_ID } from "./contracts.generated";
import { useHydrated } from "./useHydrated";

/** The raw injected provider with the EIP-1193 event surface we need. */
interface InjectedProvider extends Eip1193Provider {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    ethereum?: InjectedProvider;
  }
}

export type WalletStatus = "disconnected" | "connecting" | "connected";

export interface Wallet {
  /** true when an injected provider exists (e.g. MetaMask) */
  hasProvider: boolean;
  status: WalletStatus;
  address: string | null;
  chainId: number | null;
  onWrongNetwork: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<boolean>;
  /** An ethers provider built on the injected wallet. */
  getProvider: () => BrowserProvider | null;
  /** A signer for sending transactions; requires a connected wallet. */
  getSigner: () => Promise<JsonRpcSigner>;
}

const WalletContext = createContext<Wallet | null>(null);

const HEX_CHAIN_ID = "0x" + CHAIN_ID.toString(16);

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const ethereumRef = useRef<InjectedProvider | null>(null);
  const providerRef = useRef<BrowserProvider | null>(null);

  const [status, setStatus] = useState<WalletStatus>("disconnected");
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // `window.ethereum` only exists in the browser; gating on hydration keeps
  // the server HTML and the first client render identical.
  const hydrated = useHydrated();
  const hasProvider =
    hydrated && typeof window !== "undefined" && window.ethereum !== undefined;

  const getEthereum = useCallback((): InjectedProvider | null => {
    if (typeof window === "undefined") return null;
    ethereumRef.current ??= window.ethereum ?? null;
    return ethereumRef.current;
  }, []);

  const getProvider = useCallback((): BrowserProvider | null => {
    const ethereum = getEthereum();
    if (!ethereum) return null;
    providerRef.current ??= new BrowserProvider(ethereum);
    return providerRef.current;
  }, [getEthereum]);

  const getSigner = useCallback(async () => {
    const provider = getProvider();
    if (!provider) throw new Error("no injected wallet found");
    return provider.getSigner();
  }, [getProvider]);

  const refreshAccounts = useCallback(async (accounts: string[]) => {
    if (accounts.length === 0) {
      setStatus("disconnected");
      setAddress(null);
      return;
    }
    setStatus("connected");
    setAddress(accounts[0]);
  }, []);

  const connect = useCallback(async () => {
    const provider = getProvider();
    if (!provider) {
      setError("No Ethereum wallet found. Install MetaMask and reload.");
      return;
    }
    try {
      setError(null);
      setStatus("connecting");
      const accounts = (await provider.send("eth_requestAccounts", [])) as string[];
      await refreshAccounts(accounts);
      const hex = (await provider.send("eth_chainId", [])) as string;
      setChainId(parseInt(hex, 16));
    } catch (e) {
      setStatus("disconnected");
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [getProvider, refreshAccounts]);

  const disconnect = useCallback(() => {
    setStatus("disconnected");
    setAddress(null);
    setError(null);
  }, []);

  const switchNetwork = useCallback(async (): Promise<boolean> => {
    const ethereum = getEthereum();
    if (!ethereum) return false;
    try {
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: HEX_CHAIN_ID }],
      });
      return true;
    } catch (switchErr) {
      // 4902: the chain is unknown to the wallet — add it, then switch.
      try {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: HEX_CHAIN_ID,
              chainName: "Hardhat Localhost",
              nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
              rpcUrls: ["http://127.0.0.1:8545"],
            },
          ],
        });
        return true;
      } catch (addErr) {
        const reason =
          addErr instanceof Error
            ? addErr.message
            : switchErr instanceof Error
              ? switchErr.message
              : String(switchErr);
        setError(reason);
        return false;
      }
    }
  }, [getEthereum]);

  // Auto-reconnect (eth_accounts) and subscribe to wallet events.
  useEffect(() => {
    const ethereum = getEthereum();
    if (!ethereum) return;

    void (async () => {
      try {
        const accounts = (await ethereum.request({
          method: "eth_accounts",
        })) as string[];
        if (accounts.length > 0) {
          await refreshAccounts(accounts);
          const hex = (await ethereum.request({ method: "eth_chainId" })) as string;
          setChainId(parseInt(hex, 16));
        }
      } catch {
        // stay disconnected
      }
    })();

    const onAccountsChanged = (...args: unknown[]) => {
      void refreshAccounts((args[0] as string[]) ?? []);
    };
    const onChainChanged = (...args: unknown[]) => {
      const hex = args[0] as string;
      setChainId(parseInt(hex, 16));
      providerRef.current = null; // rebuild the provider for the new network
    };

    ethereum.on?.("accountsChanged", onAccountsChanged);
    ethereum.on?.("chainChanged", onChainChanged);
    return () => {
      ethereum.removeListener?.("accountsChanged", onAccountsChanged);
      ethereum.removeListener?.("chainChanged", onChainChanged);
    };
  }, [getEthereum, refreshAccounts]);

  const value = useMemo<Wallet>(
    () => ({
      hasProvider,
      status,
      address,
      chainId,
      onWrongNetwork: status === "connected" && chainId !== null && chainId !== CHAIN_ID,
      error,
      connect,
      disconnect,
      switchNetwork,
      getProvider,
      getSigner,
    }),
    [
      hasProvider,
      status,
      address,
      chainId,
      error,
      connect,
      disconnect,
      switchNetwork,
      getProvider,
      getSigner,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): Wallet {
  const wallet = useContext(WalletContext);
  if (!wallet) throw new Error("useWallet must be used inside <WalletProvider>");
  return wallet;
}

export { shortAddress };
