# Gradients — on-chain NFT marketplace frontend

Next.js frontend for the Gradient NFT marketplace (see `../nft-marketplace-backend`).

- `/` — active listings, buy with ETH
- `/my` — mint a random gradient, list it for sale, update the price, cancel

Artwork is fully on-chain: each card decodes the token's `tokenURI`, unwraps the
base64 JSON and renders the embedded SVG. The chain is the single source of
truth — there is no off-chain metadata or art code.

Reads go directly to the local Hardhat node (no wallet needed to browse);
writes are signed by your browser wallet (MetaMask) on chain 31337.

## Prerequisites

1. Start the Hardhat node and deploy (from `../nft-marketplace-backend`):

   ```bash
   pnpm hardhat node
   pnpm hardhat ignition deploy ignition/modules/NftMarketplace.ts --network localhost
   pnpm hardhat run scripts/export-contracts.ts        # regenerates lib/contracts.generated.ts
   pnpm hardhat run scripts/seed.ts --network localhost  # optional demo listings
   ```

2. Connect MetaMask to `http://127.0.0.1:8545` (chain 31337) and import one of
   the dev accounts printed by `pnpm hardhat node` (the private keys are listed
   at startup).

## Development

```bash
pnpm dev    # http://localhost:3000
pnpm build  # production build (also typechecks)
pnpm lint
```

## Structure

```
app/page.tsx                  marketplace grid (active listings, buy)
app/my/page.tsx               mint + your listings (update/cancel) + held tokens (list)
components/                   Header, NftCard, ui primitives
lib/contracts.generated.ts    AUTO-GENERATED addresses + ABIs (from nft-marketplace-backend)
lib/contracts.ts              ethers contract bindings + read helpers
lib/wallet.tsx                WalletProvider + useWallet (window.ethereum)
lib/useTx.ts                  transaction-flow hook with inline status
lib/nft.ts                    tokenURI → metadata decoding
```

Design tokens follow `DESIGN.md` (minimal monochrome, Geist + Fira Code,
Tailwind v4 theme in `app/globals.css`).
