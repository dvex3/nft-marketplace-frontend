"use client";

import { Contract, JsonRpcProvider, parseEther, type JsonRpcSigner } from "ethers";
import {
  CHAIN_ID,
  GRADIENT_NFT_ABI,
  GRADIENT_NFT_ADDRESS,
  MARKETPLACE_ABI,
  MARKETPLACE_ADDRESS,
} from "./contracts.generated";
import { decodeTokenUri, type NftMetadata } from "./nft";

const RPC_URL = "http://127.0.0.1:8545";

/**
 * Read-only provider that talks to the local Hardhat node directly, so the
 * marketplace can be browsed without connecting a wallet.
 */
export const readProvider = new JsonRpcProvider(RPC_URL, CHAIN_ID, {
  staticNetwork: true,
});

export const nftRead = new Contract(GRADIENT_NFT_ADDRESS, GRADIENT_NFT_ABI, readProvider);
export const marketplaceRead = new Contract(
  MARKETPLACE_ADDRESS,
  MARKETPLACE_ABI,
  readProvider,
);

export function nftWrite(signer: JsonRpcSigner): Contract {
  return new Contract(GRADIENT_NFT_ADDRESS, GRADIENT_NFT_ABI, signer);
}

export function marketplaceWrite(signer: JsonRpcSigner): Contract {
  return new Contract(MARKETPLACE_ADDRESS, MARKETPLACE_ABI, signer);
}

// ---------------------------------------------------------------------------
// View models
// ---------------------------------------------------------------------------

export interface Listing {
  tokenId: bigint;
  seller: string;
  price: bigint;
}

export interface OwnedToken {
  tokenId: bigint;
  metadata: NftMetadata;
  listing: Listing | null;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

// ---------------------------------------------------------------------------
// Read helpers
// ---------------------------------------------------------------------------

export async function fetchTokenMetadata(tokenId: bigint): Promise<NftMetadata> {
  const uri = (await nftRead.tokenURI(tokenId)) as string;
  return decodeTokenUri(uri);
}

export async function fetchListing(tokenId: bigint): Promise<Listing | null> {
  const result = (await marketplaceRead.getListing(tokenId)) as {
    seller: string;
    price: bigint;
  };
  if (result.seller === ZERO_ADDRESS) return null;
  return { tokenId, seller: result.seller, price: result.price };
}

/** All active listings, with the NFT metadata resolved in parallel. */
export async function fetchListings(): Promise<(Listing & { metadata: NftMetadata })[]> {
  const ids = (await marketplaceRead.getListedTokenIds()) as bigint[];
  const listings = await Promise.all(ids.map((id) => fetchListing(id)));
  const active = listings.filter((l): l is Listing => l !== null);
  const withMetadata = await Promise.all(
    active.map(async (listing) => ({
      ...listing,
      metadata: await fetchTokenMetadata(listing.tokenId),
    })),
  );
  return withMetadata;
}

/** The tokens owned by an address (ERC-721 Enumerable) with their metadata. */
export async function fetchOwnedTokens(address: string): Promise<OwnedToken[]> {
  const balance = (await nftRead.balanceOf(address)) as bigint;
  const count = Number(balance);
  const tokenIds = await Promise.all(
    Array.from({ length: count }, (_, i) =>
      nftRead.tokenOfOwnerByIndex(address, BigInt(i)),
    ),
  ) as bigint[];

  const [metadataList, listingList] = await Promise.all([
    Promise.all(tokenIds.map((id) => fetchTokenMetadata(id))),
    Promise.all(tokenIds.map((id) => fetchListing(id))),
  ]);

  return tokenIds.map((tokenId, i) => ({
    tokenId,
    metadata: metadataList[i],
    listing: listingList[i],
  }));
}

export async function fetchEthBalance(address: string): Promise<bigint> {
  return readProvider.getBalance(address);
}

/** Parses an ETH amount typed into a form; throws a friendly error message. */
export function parsePriceInput(value: string): bigint {
  const trimmed = value.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed) || Number(trimmed) <= 0) {
    throw new Error("Enter a positive amount, e.g. 0.1");
  }
  return parseEther(trimmed);
}

export function formatEth(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n).toString().padStart(18, "0").slice(0, 4);
  const trimmed = frac.replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : `${whole}`;
}

export { GRADIENT_NFT_ADDRESS, MARKETPLACE_ADDRESS, CHAIN_ID };
