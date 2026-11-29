import { secureStorage } from "./storage";

const DISPLAY_NAME_KEY_PREFIX = "seraphany_display_name_";
const memoryCache = new Map<string, string>();

// Expo SecureStore permits only alphanumeric, '.', '-', and '_' characters in keys.
function makeKey(email: string): string {
  const safe = email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  return `${DISPLAY_NAME_KEY_PREFIX}${safe}`;
}

/** Cache the registered display name keyed by email until Patient profile exists. */
export async function savePendingDisplayName(
  email: string,
  fullName: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = fullName.trim();
  if (!normalizedEmail || !normalizedName) return;
  const key = makeKey(normalizedEmail);
  memoryCache.set(key, normalizedName);
  try {
    await secureStorage.setItem(key, normalizedName);
  } catch {
    // Non-critical durability failure; in-memory cache still preserves name for session
  }
}

export async function getPendingDisplayName(
  email?: string | null,
): Promise<string | null> {
  if (!email?.trim()) return null;
  const key = makeKey(email);
  const cached = memoryCache.get(key);
  if (cached) return cached;
  try {
    const val = await secureStorage.getItem(key);
    if (val && val.trim().length > 0) {
      const trimmed = val.trim();
      memoryCache.set(key, trimmed);
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}
