interface FetchWithTimeoutRetryOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
}

export default async function fetchWithTimeoutRetry(
  url: string,
  {
    timeoutMs = 5000,
    retries = 1,
    signal: externalSignal,
    ...init
  }: FetchWithTimeoutRetryOptions = {},
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    if (externalSignal?.aborted) {
      controller.abort();
    } else {
      externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
    }
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (externalSignal?.aborted) throw error;
      const isAbort = error instanceof Error && error.name === "AbortError";
      if (isAbort && attempt < retries) {
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", abortFromCaller);
    }
  }
  throw new Error("fetchWithTimeoutRetry: exhausted retries");
}
