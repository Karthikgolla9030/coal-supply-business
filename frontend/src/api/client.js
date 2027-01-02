import axios from 'axios';

const isVercelHosted =
  typeof window !== 'undefined' &&
  window.location.hostname.endsWith('.vercel.app');

const API_BASE_URL = isVercelHosted
  ? '/api'
  : (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api');

const GET_CACHE_TTL_MS = 2500;
const MAX_RATE_LIMIT_RETRIES = 2;

const client = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // send session cookies for Django auth
  headers: {
    'Content-Type': 'application/json',
  },
});

const getCache = new Map();
const inFlightGets = new Map();
let cacheEpoch = 0;
let refreshPromise = null;

function serializeParams(params) {
  if (!params || typeof params !== 'object') return '';
  const entries = Object.entries(params)
    .filter(([, val]) => val !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}

function buildGetCacheKey(url, config) {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('access_token') || '' : '';
  const tokenTail = token ? token.slice(-12) : 'anon';
  return `${tokenTail}|${url}|${serializeParams(config?.params)}`;
}

function shouldSkipGetCache(url = '', config = {}) {
  if (config?.noCache) return true;
  if (config?.responseType && config.responseType !== 'json') return true;
  if (url.includes('/google-drive/') || url.includes('/pdf') || url.includes('/reports/')) {
    return true;
  }
  return false;
}

export function clearApiCache() {
  cacheEpoch += 1;
  getCache.clear();
  inFlightGets.clear();
}

function computeRateLimitDelayMs(headers, attempt) {
  const retryAfter = headers?.['retry-after'] ?? headers?.['Retry-After'];
  if (retryAfter) {
    const asSeconds = Number(retryAfter);
    if (!Number.isNaN(asSeconds) && asSeconds > 0) {
      return Math.min(Math.max(asSeconds * 1000, 1000), 5000);
    }
  }
  const jitter = Math.floor(Math.random() * 300);
  return Math.min(1200 * (attempt + 1) + jitter, 5000);
}

const rawGet = client.get.bind(client);
const rawPost = client.post.bind(client);
const rawPut = client.put.bind(client);
const rawPatch = client.patch.bind(client);
const rawDelete = client.delete.bind(client);

client.get = (url, config = {}) => {
  if (shouldSkipGetCache(url, config)) {
    return rawGet(url, config);
  }

  const key = buildGetCacheKey(url, config);
  const now = Date.now();
  const cached = getCache.get(key);
  if (cached && cached.expiresAt > now) {
    return Promise.resolve(cached.response);
  }
  if (cached) {
    getCache.delete(key);
  }

  if (inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }

  const requestEpoch = cacheEpoch;
  const requestPromise = rawGet(url, config)
    .then((response) => {
      if (requestEpoch === cacheEpoch) {
        getCache.set(key, { response, expiresAt: Date.now() + GET_CACHE_TTL_MS });
      }
      return response;
    })
    .finally(() => {
      inFlightGets.delete(key);
    });

  inFlightGets.set(key, requestPromise);
  return requestPromise;
};

client.post = (...args) => {
  clearApiCache();
  return rawPost(...args);
};
client.put = (...args) => {
  clearApiCache();
  return rawPut(...args);
};
client.patch = (...args) => {
  clearApiCache();
  return rawPatch(...args);
};
client.delete = (...args) => {
  clearApiCache();
  return rawDelete(...args);
};

// Request interceptor: attach token
client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: normalise error shapes and handle 429, 5xx, and 401
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Backoff & retry on idempotent GET 429 Too Many Requests
    if (
      originalRequest &&
      originalRequest.method?.toLowerCase() === 'get' &&
      error.response?.status === 429
    ) {
      const attempt = originalRequest._rateLimitRetry || 0;
      if (attempt < MAX_RATE_LIMIT_RETRIES) {
        originalRequest._rateLimitRetry = attempt + 1;
        const delayMs = computeRateLimitDelayMs(error.response?.headers, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return client(originalRequest);
      }
    }

    // Retry once on idempotent GET requests when upstream gateway wakes from hibernation (502/503/504)
    if (
      originalRequest &&
      originalRequest.method?.toLowerCase() === 'get' &&
      !originalRequest._transientRetry &&
      [502, 503, 504].includes(error.response?.status)
    ) {
      originalRequest._transientRetry = true;
      await new Promise((resolve) => setTimeout(resolve, 2500));
      return client(originalRequest);
    }

    // If it's a 401 Unauthorized and not a retry yet, and we have a refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refresh_token');

      // If we are already trying to hit /auth/refresh/, don't loop
      if (refreshToken && !originalRequest.url.includes('/auth/refresh/')) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_BASE_URL}/auth/refresh/`, {
                refresh: refreshToken,
              })
              .then((resp) => {
                const newAccessToken = resp.data.access;
                localStorage.setItem('access_token', newAccessToken);
                return newAccessToken;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }

          const newAccessToken = await refreshPromise;

          // Update the failed request with new token and retry
          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;
          return client(originalRequest);
        } catch (refreshError) {
          // Refresh failed (token expired). Log out.
          clearApiCache();
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          window.location.href = '/login';
          return Promise.reject(refreshError);
        }
      } else {
        // No refresh token or we just failed to refresh
        clearApiCache();
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        // Only redirect if not already on login
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }

    if (error.response) {
      return Promise.reject(error);
    }
    if (error.request) {
      return Promise.reject({
        response: {
          data: { detail: 'Cannot reach the server. Please check your connection.' },
          status: 0,
        },
      });
    }
    return Promise.reject(error);
  }
);

export default client;
