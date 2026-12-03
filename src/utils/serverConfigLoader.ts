import { getApiContent } from "api-manage/getApiContent";
import fetchWithTimeoutRetry from "./fetchWithTimeoutRetry";

type ConfigCacheEntry = {
  data: unknown;
  freshUntil: number;
  staleUntil: number;
};

export type ServerConfigResult = {
  config: any | null;
  durationMs: number;
  source: "cache" | "network" | "stale" | "error";
};

type LoadServerConfigOptions = {
  language?: string;
  origin?: string;
  moduleId?: string | number;
  zoneIds?: string;
  uuid?: string;
};

const CONFIG_TTL_MS = 30 * 1000;
const CONFIG_STALE_TTL_MS = 60 * 60 * 1000;
const MAX_CONFIG_CACHE_ENTRIES = 200;
const configCache = new Map<string, ConfigCacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

const getCacheKey = (
  baseUrl: string,
  origin: string | undefined,
  language: string,
  moduleId?: string | number,
  zoneIds?: string,
) => `${baseUrl}|${origin ?? ""}|${language}|${moduleId ?? ""}|${zoneIds ?? ""}`;

const fetchConfig = async (
  baseUrl: string,
  language: string,
  origin?: string,
  moduleId?: string | number,
  zoneIds?: string,
  uuid?: string,
) => {
  const response = await fetchWithTimeoutRetry(`${baseUrl}/api/v1/config`, {
    method: "GET",
    timeoutMs: 3500,
    retries: 1,
    headers: {
      "X-software-id": "33571750",
      "X-server": "server",
      "X-localization": language,
      ...(origin ? { origin } : {}),
      ...(moduleId ? { moduleId: String(moduleId) } : {}),
      ...(zoneIds ? { zoneId: zoneIds } : {}),
      ...(uuid ? { uuid } : {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Config request failed with status ${response.status}`);
  }

  const config = getApiContent(await response.json());
  if (!config || typeof config !== "object") {
    throw new Error("Config response was empty or invalid");
  }

  return config;
};

const getCachedConfig = (key: string, now: number) => {
  const cached = configCache.get(key);
  if (!cached) return undefined;

  // Keep recently used variations warm while preserving a hard memory bound.
  configCache.delete(key);
  if (cached.staleUntil <= now) return undefined;
  configCache.set(key, cached);
  return cached;
};

const saveCachedConfig = (key: string, entry: ConfigCacheEntry) => {
  configCache.delete(key);
  configCache.set(key, entry);

  while (configCache.size > MAX_CONFIG_CACHE_ENTRIES) {
    const oldestKey = configCache.keys().next().value;
    if (oldestKey === undefined) break;
    configCache.delete(oldestKey);
  }
};

const refreshConfig = (
  cacheKey: string,
  baseUrl: string,
  language: string,
  origin?: string,
  moduleId?: string | number,
  zoneIds?: string,
  uuid?: string,
) => {
  const existingRequest = inFlightRequests.get(cacheKey);
  if (existingRequest) return existingRequest;

  const request = fetchConfig(
    baseUrl,
    language,
    origin,
    moduleId,
    zoneIds,
    uuid,
  )
    .then((config) => {
      const savedAt = Date.now();
      saveCachedConfig(cacheKey, {
        data: config,
        freshUntil: savedAt + CONFIG_TTL_MS,
        staleUntil: savedAt + CONFIG_STALE_TTL_MS,
      });
      return config;
    })
    .finally(() => {
      if (inFlightRequests.get(cacheKey) === request) {
        inFlightRequests.delete(cacheKey);
      }
    });

  inFlightRequests.set(cacheKey, request);
  return request;
};

export const loadServerConfig = async ({
  language = "en",
  origin,
  moduleId,
  zoneIds,
  uuid,
}: LoadServerConfigOptions = {}): Promise<ServerConfigResult> => {
  const startedAt = performance.now();
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

  if (!baseUrl) {
    return {
      config: null,
      durationMs: performance.now() - startedAt,
      source: "error",
    };
  }

  const cacheKey = getCacheKey(baseUrl, origin, language, moduleId, zoneIds);
  const now = Date.now();
  const cached = getCachedConfig(cacheKey, now);

  if (cached && cached.freshUntil > now) {
    return {
      config: cached.data,
      durationMs: performance.now() - startedAt,
      source: "cache",
    };
  }

  const request = refreshConfig(
    cacheKey,
    baseUrl,
    language,
    origin,
    moduleId,
    zoneIds,
    uuid,
  );

  if (cached && cached.staleUntil > now) {
    // A stale-but-usable config should not hold up SSR while its refresh runs.
    // The shared request updates the cache on success and is reused by callers.
    void request.catch(() => {});
    return {
      config: cached.data,
      durationMs: performance.now() - startedAt,
      source: "stale",
    };
  }

  try {
    const config = await request;
    return {
      config,
      durationMs: performance.now() - startedAt,
      source: "network",
    };
  } catch {
    return {
      config: null,
      durationMs: performance.now() - startedAt,
      source: "error",
    };
  } finally {
    if (inFlightRequests.get(cacheKey) === request) {
      inFlightRequests.delete(cacheKey);
    }
  }
};
