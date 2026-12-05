export interface NftAttribute {
  trait_type: string;
  value: string;
}

export interface NftMetadata {
  name: string;
  description: string;
  image: string;
  attributes: NftAttribute[];
}

const JSON_PREFIX = "data:application/json;base64,";

/** Decodes the on-chain base64 JSON metadata served by GradientNFT.tokenURI. */
export function decodeTokenUri(uri: string): NftMetadata {
  if (!uri.startsWith(JSON_PREFIX)) {
    throw new Error(`unexpected token URI format: ${uri.slice(0, 60)}`);
  }
  const json = atob(uri.slice(JSON_PREFIX.length));
  const metadata = JSON.parse(json) as NftMetadata;
  if (typeof metadata.name !== "string" || typeof metadata.image !== "string") {
    throw new Error("malformed NFT metadata");
  }
  return metadata;
}
