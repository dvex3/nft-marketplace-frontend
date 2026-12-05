"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { formatEther } from "ethers";
import { Button, Label } from "@/components/ui";
import { shortAddress, useWallet } from "@/lib/wallet";
import { fetchEthBalance, readProvider } from "@/lib/contracts";

const NAV = [
  { href: "/", label: "Market" },
  { href: "/my", label: "My NFTs" },
];

export function Header() {
  const wallet = useWallet();
  const pathname = usePathname();
  const [balance, setBalance] = useState<bigint | null>(null);

  useEffect(() => {
    const address = wallet.address;
    if (!address) return;
    let cancelled = false;
    const refresh = () => {
      fetchEthBalance(address)
        .then((b) => {
          if (!cancelled) setBalance(b);
        })
        .catch(() => {});
    };
    refresh();
    // balances lag behind mined transactions on EDR; refresh on new blocks
    readProvider.on("block", refresh);
    return () => {
      cancelled = true;
      readProvider.off("block", refresh);
    };
  }, [wallet.address]);

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="h-6 w-6 rounded-sm"
              style={{
                background: "linear-gradient(135deg, #111827, #d97706)",
              }}
            />
            <span className="text-lg font-semibold tracking-tight">Gradients</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
                  pathname === item.href
                    ? "bg-black/[0.05] font-medium text-foreground dark:bg-white/[0.08]"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {wallet.address && balance !== null ? (            <Label className="hidden sm:inline">
              {Number(formatEther(balance)).toFixed(2)} ETH
            </Label>
          ) : null}
          <ConnectButton />
        </div>
      </div>
    </header>
  );
}

function ConnectButton() {
  const wallet = useWallet();

  if (!wallet.hasProvider) {
    return (
      <Button variant="outline" disabled>
        Install MetaMask
      </Button>
    );
  }

  if (wallet.status !== "connected" || !wallet.address) {
    return (
      <Button onClick={() => void wallet.connect()} loading={wallet.status === "connecting"}>
        Connect wallet
      </Button>
    );
  }

  if (wallet.onWrongNetwork) {
    return (
      <Button variant="outline" onClick={() => void wallet.switchNetwork()}>
        Wrong network — switch
      </Button>
    );
  }

  return (
    <Button variant="outline" onClick={wallet.disconnect} title={wallet.address}>
      {shortAddress(wallet.address)}
    </Button>
  );
}
