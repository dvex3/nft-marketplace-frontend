"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  MARKETPLACE_ADDRESS,
  fetchOwnedTokens,
  formatEth,
  marketplaceWrite,
  nftRead,
  nftWrite,
  parsePriceInput,
  readProvider,
  type OwnedToken,
} from "@/lib/contracts";
import { NftCard } from "@/components/NftCard";
import { Button, Card, Input, Label, TxStatus } from "@/components/ui";
import { useTx, type TxStep } from "@/lib/useTx";
import { shortAddress, useWallet } from "@/lib/wallet";

const PRICE_PATTERN = /^\d+(\.\d+)?$/;

function validPrice(value: string): boolean {
  return PRICE_PATTERN.test(value.trim()) && Number(value) > 0;
}

export default function MyNftsPage() {
  const wallet = useWallet();

  if (!wallet.hasProvider) {
    return (
      <CenteredCard
        title="No wallet detected"
        body="Install the MetaMask browser extension and reload this page to mint and trade gradients."
      />
    );
  }

  if (wallet.status !== "connected" || !wallet.address) {
    return (
      <CenteredCard
        title="Connect your wallet"
        body="Connect to the Hardhat local network to mint free gradient NFTs and manage your listings."
        action={<Button onClick={() => void wallet.connect()}>Connect wallet</Button>}
        status={wallet.error}
      />
    );
  }

  if (wallet.onWrongNetwork) {
    return (
      <CenteredCard
        title="Wrong network"
        body="This app runs against the local Hardhat node (chain 31337). Switch your wallet to continue."
        action={<Button onClick={() => void wallet.switchNetwork()}>Switch network</Button>}
      />
    );
  }

  return <Collection key={wallet.address} address={wallet.address} />;
}

function Collection({ address }: { address: string }) {
  const [tokens, setTokens] = useState<OwnedToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastLoadRef = useRef(0);

  const reload = useCallback(() => {
    lastLoadRef.current = Date.now();
    fetchOwnedTokens(address)
      .then((result) => {
        setTokens(result);
        setError(null);
      })
      .catch((e: unknown) => {
        setError(
          `Cannot reach the Hardhat node at 127.0.0.1:8545 — is it running? (${e instanceof Error ? e.message : String(e)})`,
        );
      })
      .finally(() => setLoading(false));
  }, [address]);

  useEffect(() => {
    reload();
  }, [reload, reloadKey]);

  // live refresh on new blocks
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

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <MintSection onMinted={() => setReloadKey((k) => k + 1)} />

      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 pt-12">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Your collection</h2>
          <p className="mt-1 text-sm text-muted">
            {tokens.length} token{tokens.length === 1 ? "" : "s"} · list, reprice or
            cancel below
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
        <p className="label-caps text-muted">Loading your tokens…</p>
      ) : tokens.length === 0 ? (
        <div className="rounded-md border border-dashed border-line py-16 text-center">
          <p className="text-lg font-medium">No gradients yet</p>
          <p className="mt-1 text-sm text-muted">
            Mint your first one above — every seed is unique.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {tokens.map((token) => (
            <NftCard
              key={token.tokenId.toString()}
              tokenId={token.tokenId}
              metadata={token.metadata}
              footer={
                <TokenActions token={token} onChanged={() => setReloadKey((k) => k + 1)} />
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------

function MintSection({ onMinted }: { onMinted: () => void }) {
  const wallet = useWallet();
  const { state, run } = useTx();

  const mint = async () => {
    const signer = await wallet.getSigner();
    await run(
      [{ label: "Minting", fn: () => nftWrite(signer).mint() }],
      onMinted,
    );
  };

  return (
    <Card className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
      <div
        aria-hidden
        className="flex h-28 w-full shrink-0 items-center justify-center rounded-md border border-line text-4xl font-light text-white sm:h-24 sm:w-40"
        style={{
          background:
            "linear-gradient(135deg, #111827 0%, #374151 45%, #d1d5db 100%)",
        }}
      >
        ?
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <h2 className="text-xl font-semibold">Mint a random gradient</h2>
        <p className="text-sm text-muted">
          Free public mint. The seed is drawn from on-chain entropy, so the art is
          a surprise — and stays the same forever after.
        </p>
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <Button
            onClick={() => void mint()}
            loading={state.status === "pending"}
            disabled={state.status === "pending"}
          >
            Mint
          </Button>
          <TxStatus state={state} />
        </div>
      </div>
    </Card>
  );
}

// -----------------------------------------------------------------------------

function TokenActions({
  token,
  onChanged,
}: {
  token: OwnedToken;
  onChanged: () => void;
}) {
  const wallet = useWallet();
  const { state, run, reset } = useTx();
  const [price, setPrice] = useState("");
  const [price2, setPrice2] = useState("");

  const isListed = token.listing !== null;
  const priceValid = validPrice(price);
  const newPriceValid = validPrice(price2);

  const listForSale = async () => {
    const signer = await wallet.getSigner();
    const value = parsePriceInput(price);
    const steps: TxStep[] = [];
    const approved = (await nftRead.isApprovedForAll(
      wallet.address,
      MARKETPLACE_ADDRESS,
    )) as boolean;
    if (!approved) {
      steps.push({
        label: "Approving marketplace",
        fn: () => nftWrite(signer).setApprovalForAll(MARKETPLACE_ADDRESS, true),
      });
    }
    steps.push({
      label: `Listing #${token.tokenId.toString()}`,
      fn: () => marketplaceWrite(signer).list(token.tokenId, value),
    });
    await run(steps, onChanged);
  };

  const updatePrice = async () => {
    const signer = await wallet.getSigner();
    const value = parsePriceInput(price2);
    await run(
      [
        {
          label: `Updating price of #${token.tokenId.toString()}`,
          fn: () => marketplaceWrite(signer).updatePrice(token.tokenId, value),
        },
      ],
      onChanged,
    );
  };

  const cancelListing = async () => {
    const signer = await wallet.getSigner();
    await run(
      [
        {
          label: `Cancelling #${token.tokenId.toString()}`,
          fn: () => marketplaceWrite(signer).cancel(token.tokenId),
        },
      ],
      onChanged,
    );
  };

  if (isListed && token.listing) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-semibold text-foreground">
            {formatEth(token.listing.price)} ETH
          </span>
          <Label>listed · {shortAddress(token.listing.seller)}</Label>
        </div>
        <div className="flex items-center gap-2">
          <Input
            inputMode="decimal"
            placeholder="New price (ETH)"
            value={price2}
            onChange={(e) => {
              setPrice2(e.target.value);
              reset();
            }}
            aria-label={`New price for token ${token.tokenId.toString()}`}
          />
          <Button
            variant="outline"
            className="shrink-0"
            disabled={!newPriceValid}
            loading={state.status === "pending"}
            onClick={() => void updatePrice()}
          >
            Update
          </Button>
        </div>
        <Button
          variant="danger"
          loading={state.status === "pending"}
          onClick={() => void cancelListing()}
        >
          Cancel listing
        </Button>
        <TxStatus state={state} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <Label>not listed</Label>
      <div className="flex items-center gap-2">
        <Input
          inputMode="decimal"
          placeholder="Price (ETH)"
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            reset();
          }}
          aria-label={`Price for token ${token.tokenId.toString()}`}
        />
        <Button
          className="shrink-0"
          disabled={!priceValid}
          loading={state.status === "pending"}
          onClick={() => void listForSale()}
        >
          List
        </Button>
      </div>
      <TxStatus state={state} />
    </div>
  );
}

// -----------------------------------------------------------------------------

function CenteredCard({
  title,
  body,
  action,
  status,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  status?: string | null;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted">{body}</p>
      {action}
      {status ? <TxStatus state={{ status: "error", message: status }} /> : null}
    </div>
  );
}
