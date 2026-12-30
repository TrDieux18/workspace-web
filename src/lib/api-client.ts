export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

let refreshInFlight: Promise<boolean> | null = null;
const GET_CACHE_TTL_MS = 10_000;
const GET_CACHE_MAX_ENTRIES = 100;
const getResponseCache = new Map<string, { data: unknown; expiresAt: number }>();
const inflightGetRequests = new Map<string, Promise<unknown>>();

/** Clears cached GET responses (all entries or those matching a URL prefix). */
export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    getResponseCache.clear();
    return;
  }
  const normalized = prefix.startsWith("/") ? prefix : `/${prefix}`;
  for (const key of getResponseCache.keys()) {
    if (key.startsWith(normalized)) {
      getResponseCache.delete(key);
    }
  }
}

function setGetCache(key: string, data: unknown): void {
  if (getResponseCache.size >= GET_CACHE_MAX_ENTRIES) {
    const oldest = getResponseCache.keys().next().value;
    if (oldest) getResponseCache.delete(oldest);
  }
  getResponseCache.set(key, { data, expiresAt: Date.now() + GET_CACHE_TTL_MS });
}

async function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch("/api/auth/refresh", { method: "POST" })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  hasRetried = false
): Promise<T> {
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const method = (options.method || "GET").toUpperCase();

  // Invalidate GET micro-cache immediately on any write mutation
  if (method !== "GET") {
    invalidateApiCache();
  }

  const url = `/api/gateway${cleanEndpoint}`;

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: HeadersInit = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401 && !hasRetried) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return request<T>(endpoint, options, true);
    }
  }

  const contentType = response.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");
  const data: unknown = isJson
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    const errPayload = data as { message?: string; errors?: unknown[] } | null;
    const errorMessage =
      errPayload?.message ||
      (Array.isArray(errPayload?.errors) ? errPayload.errors.join(", ") : null) ||
      `HTTP Error ${response.status}`;
    throw new ApiError(errorMessage, response.status, data);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(
    endpoint: string,
    params?: Record<string, string | number | boolean | undefined>,
    options?: { skipCache?: boolean }
  ) => {
    let url = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    if (params) {
      const searchParams = new URLSearchParams();
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) {
          searchParams.append(key, String(value));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        url += (url.includes("?") ? "&" : "?") + queryString;
      }
    }

    const useCache =
      !options?.skipCache &&
      typeof process !== "undefined" &&
      process.env.NODE_ENV !== "test";

    if (useCache) {
      const cached = getResponseCache.get(url);
      if (cached && cached.expiresAt > Date.now()) {
        return Promise.resolve(cached.data as T);
      }
      const existing = inflightGetRequests.get(url);
      if (existing) {
        return existing as Promise<T>;
      }
    }

    const promise = request<T>(url, { method: "GET" })
      .then((res) => {
        if (useCache) setGetCache(url, res);
        return res;
      })
      .finally(() => {
        inflightGetRequests.delete(url);
      });

    if (useCache) {
      inflightGetRequests.set(url, promise);
    }
    return promise;
  },

  post: <T>(endpoint: string, body?: unknown) => {
    return request<T>(endpoint, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  patch: <T>(endpoint: string, body?: unknown) => {
    return request<T>(endpoint, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  delete: <T>(endpoint: string, body?: unknown) => {
    return request<T>(endpoint, {
      method: "DELETE",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  upload: <T>(
    endpoint: string,
    formData: FormData,
    method: "POST" | "PATCH" = "POST"
  ) => {
    return request<T>(endpoint, {
      method,
      body: formData,
    });
  },
};
