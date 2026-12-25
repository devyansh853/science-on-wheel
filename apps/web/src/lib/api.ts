import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import { activitySession } from './activity';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('sow_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const session = activitySession();
  if (session) config.headers['X-SOW-Session'] = session;
  return config;
});

api.interceptors.response.use(
  r => r,
  e => {
    if (e.response?.status === 401 && !location.pathname.startsWith('/login') && location.pathname !== '/') {
      clearApiCache();
      localStorage.removeItem('sow_token');
      localStorage.removeItem('sow_user');
      location.href = '/';
    }
    return Promise.reject(e);
  }
);

// High-speed client cache & in-flight request deduplication
interface CacheItem {
  data: any;
  status: number;
  statusText: string;
  headers: any;
  timestamp: number;
}

const memoryCache = new Map<string, CacheItem>();
const inFlightRequests = new Map<string, Promise<any>>();
const CACHE_TTL_MS = 25000; // 25 seconds for snappy instant transitions

export function clearApiCache(filter?: string) {
  if (!filter || filter === 'all' || filter === '*') {
    memoryCache.clear();
    return;
  }
  const needle = filter.toLowerCase();
  for (const key of memoryCache.keys()) {
    if (key.toLowerCase().includes(needle)) {
      memoryCache.delete(key);
    }
  }
}

// Clear client cache whenever mutations happen
const originalPost = api.post.bind(api);
const originalPut = api.put.bind(api);
const originalPatch = api.patch.bind(api);
const originalDelete = api.delete.bind(api);
const originalGet = api.get.bind(api);

api.post = function (...args) {
  clearApiCache();
  return originalPost(...args);
};

api.put = function (...args) {
  clearApiCache();
  return originalPut(...args);
};

api.patch = function (...args) {
  clearApiCache();
  return originalPatch(...args);
};

api.delete = function (...args) {
  clearApiCache();
  return originalDelete(...args);
};

api.get = (function <T = any, R = AxiosResponse<T>, D = any>(url: string, config?: AxiosRequestConfig<D>): Promise<R> {
  const isBypass = config?.headers?.['x-no-cache'] || config?.headers?.['Cache-Control'] === 'no-cache';
  if (isBypass) {
    return originalGet(url, config) as unknown as Promise<R>;
  }

  const token = localStorage.getItem('sow_token') || 'guest';
  const paramsStr = config?.params ? JSON.stringify(config.params) : '';
  const cacheKey = `${token}:${url}:${paramsStr}`;
  const now = Date.now();

  const hit = memoryCache.get(cacheKey);
  if (hit && (now - hit.timestamp < CACHE_TTL_MS)) {
    return Promise.resolve({
      data: JSON.parse(JSON.stringify(hit.data)),
      status: hit.status,
      statusText: hit.statusText,
      headers: hit.headers,
      config: config || {} as any
    } as unknown as R);
  }

  // Deduplicate concurrent requests
  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)!.then(res => ({
      ...res,
      data: JSON.parse(JSON.stringify(res.data))
    })) as unknown as Promise<R>;
  }

  const request = originalGet(url, config)
    .then(res => {
      memoryCache.set(cacheKey, {
        data: res.data,
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
        timestamp: Date.now()
      });
      inFlightRequests.delete(cacheKey);
      return res;
    })
    .catch(err => {
      inFlightRequests.delete(cacheKey);
      throw err;
    });

  inFlightRequests.set(cacheKey, request);
  return request as unknown as Promise<R>;
}) as any;
