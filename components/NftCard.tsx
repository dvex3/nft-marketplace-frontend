"use client";

import type { ReactNode } from "react";
import type { NftMetadata } from "@/lib/nft";

/**
 * Renders the artwork stored on-chain (the base64 SVG served via tokenURI).
 */
export function NftImage({
  metadata,
  className = "",
}: {
  metadata: NftMetadata;
  className?: string;
}) {
  // data: URIs are fine with a plain <img>; next/image does not support them.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={metadata.image} alt={metadata.name} className={className} />;
}

export function NftCard({
  tokenId,
  metadata,
  footer,
  className = "",
}: {
  tokenId: bigint;
  metadata: NftMetadata;
  footer?: ReactNode;
  className?: string;
}) {
  const traits = (metadata.attributes ?? []).filter((a) => a.trait_type !== "Seed");
  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-md border border-line bg-surface transition-shadow hover:shadow-md ${className}`}
    >
      <NftImage metadata={metadata} className="aspect-square w-full object-cover" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-base font-semibold text-foreground">
            {metadata.name}
          </h3>
          <span className="label-caps shrink-0 text-muted">#{tokenId.toString()}</span>
        </div>
        {traits.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {traits.slice(0, 3).map((trait) => (
              <span
                key={trait.trait_type}
                className="label-caps rounded-sm border border-line px-1.5 py-0.5 text-muted"
              >
                {trait.value}
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-auto">{footer}</div>
      </div>
    </article>
  );
}
