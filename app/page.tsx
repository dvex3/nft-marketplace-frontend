"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatEth,
  fetchListings,
  marketplaceWrite,
  readProvider,
  type Listing,
} from "@/lib/contracts";
import type { NftMetadata } from "@/lib/nft";
import { NftCard } from "@/components/NftCard";
import { Button, Label, TxStatus } from "@/components/ui";
import { useTx } from "@/lib/useTx";
import { shortAddress, useWallet } from "@/lib/wallet";

interface ListingView extends Listing {
  metadata: NftMetadata;
}

export default function MarketplacePage() {
  const wallet = useWallet();
  const [listings, setListings] = useState<ListingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastLoadRef = useRef(0);

  const reload = useCallback(() => {
    lastLoadRef.current = Date.now();
    fetchListings()
      .then((result) => {
        setListings(result);
        setError(null);
      })
      .catch((e: unknown) => {
        setError(
          `Cannot reach the Hardhat node at 127.0.0.1:8545 — is it running? (${e instanceof Error ? e.message : String(e)})`,
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload, reloadKey]);

  // live refresh when new blocks arrive (i.e. whenever someone transacts)
  useEffect(() => {
    const listener = () => {
      if (Date.now() - lastLoadRef.current < 1_000) return;
      reload();
    };
    readProvider.on("block", listener);
    return () => {
      readProvider.off("block", listener);
    };
  }, [reload]);

  useEffect(() => {
    const address = wallet.address;
    if (!address) return;
    let cancelled = false;
    readProvider
      .getBalance(address)
      .then((b) => {
        if (!cancelled) setBalance(b);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [wallet.address, reloadKey]);

  const canBuy = wallet.status === "connected" && !wallet.onWrongNetwork;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Active listings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Fixed-price sales in ETH · escrowed by the marketplace contract
          </p>
        </div>
        <Button variant="ghost" onClick={() => setReloadKey((k) => k + 1)}>
          Refresh
        </Button>
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-md border border-danger/30 bg-danger/5 p-6">
          <p className="text-sm text-danger">{error}</p>
          <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </Button>
        </div>
      ) : loading ? (
        <ListingGridSkeleton />
      ) : listings.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-md border border-dashed border-line py-20 text-center">
          <p className="text-lg font-medium">No listings yet</p>
          <p className="max-w-sm text-sm text-muted">
            Mint a gradient on the My NFTs page and list it for sale to seed the
            market.
          </p>
          <Link href="/my">
            <Button>Mint an NFT</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <ListingCard
              key={listing.tokenId.toString()}
              listing={listing}
              canBuy={canBuy}
              buyerBalance={balance}
              onSold={() => setReloadKey((k) => k + 1)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ListingCard({
  listing,
  canBuy,
  buyerBalance,
  onSold,
}: {
  listing: ListingView;
  canBuy: boolean;
  buyerBalance: bigint | null;
  onSold: () => void;
}) {
  const wallet = useWallet();
  const { state, run } = useTx();
  const isOwnListing = wallet.address !== null && wallet.address === listing.seller;
  const insufficient =
    buyerBalance !== null && buyerBalance < listing.price && !isOwnListing;

  const buy = async () => {
    const signer = await wallet.getSigner();
    await run(
      [
        {
          label: `Buying #${listing.tokenId.toString()}`,
          fn: () =>
            marketplaceWrite(signer).buy(listing.tokenId, { value: listing.price }),
        },
      ],
      onSold,
    );
  };

  return (
    <NftCard
      tokenId={listing.tokenId}
      metadata={listing.metadata}
      footer={
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-lg font-semibold text-foreground">
              {formatEth(listing.price)} ETH
            </span>
            <Label>seller {shortAddress(listing.seller)}</Label>
          </div>
          {isOwnListing ? (
            <Link href="/my">
              <Button variant="outline" className="w-full">
                Manage listing
              </Button>
            </Link>
          ) : !canBuy ? (
            <Button className="w-full" disabled>
              Connect wallet to buy
            </Button>
          ) : (
            <Button
              className="w-full"
              loading={state.status === "pending"}
              disabled={insufficient}
              onClick={() => void buy()}
            >
              {insufficient ? "Insufficient balance" : "Buy"}
            </Button>
          )}
          <TxStatus state={state} />
        </div>
      }
    />
  );
}

function ListingGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className="flex animate-pulse flex-col overflow-hidden rounded-md border border-line"
        >
          <div className="aspect-square w-full bg-black/[0.04] dark:bg-white/[0.06]" />
          <div className="flex flex-col gap-3 p-4">
            <div className="h-5 w-2/3 rounded bg-black/[0.06] dark:bg-white/[0.08]" />
            <div className="h-9 w-full rounded bg-black/[0.06] dark:bg-white/[0.08]" />
          </div>
        </div>
      ))}
    </div>
  );
}
