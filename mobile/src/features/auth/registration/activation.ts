// Core issues a single-use 32-byte hexadecimal token. Never navigate to pasted URLs.
export function activationToken(link: string, webBase: string) {
  const prefix = webBase + "/activate?token=";
  const value = link.trim();
  if (!value.startsWith(prefix)) return;
  const token = value.slice(prefix.length);
  return /^[a-f0-9]{64}$/.test(token) ? token : undefined;
}
