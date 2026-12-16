import { secureStorage } from "../../utils/storage";
import { assertApiUrl, resolveApiUrl } from "./url";

const TOKEN_KEY = "seraphany_access_token";
const REFRESH_TOKEN_KEY = "seraphany_refresh_token";
let currentAccessToken: string | null = null;
let currentRefreshToken: string | null = null;
let tokenEpoch = 0;
let authContextEpoch = 0;
let tokenStorageQueue: Promise<void> = Promise.resolve();
let sessionExpiredHandler: (() => void) | null = null;

export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

function notifySessionExpired(): void {
  sessionExpiredHandler?.();
}

const enqueueTokenStorage = (operation: () => Promise<void>) => {
  const next = tokenStorageQueue.then(operation, operation);
  tokenStorageQueue = next.catch(() => {
    if (__DEV__) console.warn("Penyimpanan sesi gagal.");
  });
};

const hydrateAccessToken = async () => {
  const readEpoch = tokenEpoch;
  const [token, refresh] = await Promise.all([
    secureStorage.getItem(TOKEN_KEY).catch(() => null),
    secureStorage.getItem(REFRESH_TOKEN_KEY).catch(() => null),
  ]);
  if (readEpoch !== tokenEpoch) {
    return;
  }
  if (token) {
    currentAccessToken = token;
  }
  if (refresh) {
    currentRefreshToken = refresh;
  }
};

void hydrateAccessToken().catch(() => undefined);

export function getAuthContextEpoch() {
  return authContextEpoch;
}

export function invalidateAuthContext(): void {
  authContextEpoch += 1;
}

export const setAuthTokens = (
  tokens: { accessToken: string; refreshToken: string } | null,
): Promise<void> => {
  invalidateAuthContext();
  return persistTokens(tokens);
};

// Refresh changes credentials within the same signed-in account.
const persistTokens = (tokens: { accessToken: string; refreshToken: string } | null) => {
  tokenEpoch += 1;
  currentAccessToken = tokens?.accessToken ?? null;
  currentRefreshToken = tokens?.refreshToken ?? null;
  enqueueTokenStorage(async () => {
    if (tokens) {
      await Promise.all([
        secureStorage.setItem(TOKEN_KEY, tokens.accessToken),
        secureStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
      ]);
    } else {
      await Promise.all([
        secureStorage.removeItem(TOKEN_KEY),
        secureStorage.removeItem(REFRESH_TOKEN_KEY),
      ]);
    }
  });
  return tokenStorageQueue;
};

export const setAuthToken = (
  token: string | null,
  refreshToken?: string | null,
): Promise<void> => {
  tokenEpoch += 1;
  invalidateAuthContext();
  currentAccessToken = token;
  if (refreshToken !== undefined) {
    currentRefreshToken = refreshToken;
  }
  enqueueTokenStorage(async () => {
    if (token) {
      await secureStorage.setItem(TOKEN_KEY, token);
      if (refreshToken) {
        await secureStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      }
    } else {
      await secureStorage.removeItem(TOKEN_KEY);
      if (refreshToken !== undefined || currentRefreshToken === null) {
        await secureStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    }
  });
  return tokenStorageQueue;
};

export const getRefreshToken = async (): Promise<string | null> => {
  if (currentRefreshToken) {
    return currentRefreshToken;
  }

  const queuedEpoch = tokenEpoch;
  await tokenStorageQueue;
  if (queuedEpoch !== tokenEpoch || currentRefreshToken) {
    return currentRefreshToken;
  }

  const readEpoch = tokenEpoch;
  try {
    const token = await secureStorage.getItem(REFRESH_TOKEN_KEY);
    if (readEpoch === tokenEpoch && !currentRefreshToken) {
      currentRefreshToken = token;
    }
    return currentRefreshToken;
  } catch {
    return currentRefreshToken;
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  if (currentAccessToken) {
    return currentAccessToken;
  }

  const queuedEpoch = tokenEpoch;
  await tokenStorageQueue;
  if (queuedEpoch !== tokenEpoch || currentAccessToken) {
    return currentAccessToken;
  }

  // The epoch must be captured BEFORE the read. It exists to detect a logout or
  // a token change that happens while this read is in flight, so a read that
  // started before the change must not be allowed to restore the old token
  // afterwards. Capturing it after the await made the comparison below always
  // true and silently defeated the guard.
  const readEpoch = tokenEpoch;

  // A SecureStore read that FAILS means "could not tell", which is not the same
  // as "no token stored". Letting the rejection escape here would turn one
  // transient Keystore error into a signed-out session, so it is treated as an
  // unknown token rather than as a confirmed absence.
  let token: string | null = null;
  try {
    token = await secureStorage.getItem(TOKEN_KEY);
  } catch {
    return currentAccessToken;
  }

  if (readEpoch === tokenEpoch && !currentAccessToken) {
    currentAccessToken = token;
  }
  return currentAccessToken;
};

let refreshEpoch = -1;
let activeRefreshPromise: Promise<string | null> | null = null;

export async function rotateAuthToken(): Promise<string | null> {
  if (activeRefreshPromise && refreshEpoch === authContextEpoch) {
    return activeRefreshPromise;
  }

  const epoch = authContextEpoch;
  refreshEpoch = epoch;
  activeRefreshPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const refreshToken = await getRefreshToken();
      const accessToken = await getAuthToken();
      if (epoch !== authContextEpoch || !refreshToken || !accessToken) {
        return null;
      }

      const url = resolveApiUrl("/auth/refresh");
      assertApiUrl(url);

      const response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (epoch !== authContextEpoch) return null;
      if (response.status === 401 || response.status === 403) {
        // Refresh token invalid or expired: force sign out
        const cleared = setAuthTokens(null);
        const clearedEpoch = authContextEpoch;
        await cleared;
        if (clearedEpoch !== authContextEpoch) return null;
        notifySessionExpired();
        return null;
      }

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      if (epoch !== authContextEpoch) return null;
      if (
        typeof data?.accessToken === "string" &&
        typeof data?.refreshToken === "string"
      ) {
        await persistTokens({
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        });
        return data.accessToken;
      }

      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      if (refreshEpoch === epoch) activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}
