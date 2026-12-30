import { isAddress } from "viem";

// An address in one case carries no checksum, so it is stored lowercase. Mixed case is kept, since it catches typos.
export function normalizeAddress(text: string): string {
  const trimmed = text.trim();
  const [, hex] = /^0x([0-9a-f]{40})$/i.exec(trimmed) ?? [];
  return hex && hex === hex.toUpperCase() ? `0x${hex.toLowerCase()}` : trimmed;
}

export function addressError(address: string): string | undefined {
  if (!address || isAddress(address)) return undefined;
  return isAddress(address, { strict: false })
    ? "This address has a typo. Paste it again."
    : "Enter a full 0x address.";
}
