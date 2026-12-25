export const API_URL =
  import.meta.env.VITE_API_URL ||
  "https://maintanence.prod.page";

// The backend runs on a free tier that sleeps when idle. The first request
// after a quiet period can fail with "Failed to fetch" while the server is
// still waking up, so retry network failures with backoff for up to ~60s
// instead of showing the visitor an error immediately.
const WAKE_RETRY_DELAYS_MS = [2000, 3000, 5000, 8000, 10000, 15000, 15000];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(path, options) {
  const method = (options.method || "GET").toUpperCase();
  // Safe to retry: reads, and auth calls where a duplicate is harmless
  // (login / session check). Other writes are not retried automatically.
  return method === "GET" || method === "HEAD" || path.startsWith("/auth/");
}

export async function apiFetch(path, options = {}) {
  const url = path.startsWith("http")
    ? path
    : `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;

  const { retry = true, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  const request = { ...fetchOptions, credentials: "include", headers };
  const retryable = retry && isRetryable(path, fetchOptions);

  let lastError;
  for (let attempt = 0; attempt <= WAKE_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fetch(url, request);
    } catch (error) {
      lastError = error;
      const isNetworkError = error instanceof TypeError;
      if (!retryable || !isNetworkError || attempt === WAKE_RETRY_DELAYS_MS.length) {
        throw error;
      }
      // Let the UI know the server is waking up, if it wants to show a
      // "please wait" message instead of an error.
      window.dispatchEvent(
        new CustomEvent("backend-waking", { detail: { attempt: attempt + 1 } })
      );
      await sleep(WAKE_RETRY_DELAYS_MS[attempt]);
    }
  }
  throw lastError;
}

export async function responseError(response, fallback) {
  const data = await response.json().catch(() => ({}));
  return new Error(data.detail || fallback);
}
