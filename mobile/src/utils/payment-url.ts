const DUITKU_HOST = "duitku.com";

export function getTrustedDuitkuCheckoutUrl(
  value?: string | null,
): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const isDuitkuHost =
      hostname === DUITKU_HOST || hostname.endsWith(`.${DUITKU_HOST}`);

    if (
      url.protocol !== "https:" ||
      !isDuitkuHost ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      (url.port.length > 0 && url.port !== "443")
    ) {
      return undefined;
    }

    return url.toString();
  } catch {
    return undefined;
  }
}