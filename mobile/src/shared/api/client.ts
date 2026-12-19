import AsyncStorage from '@react-native-async-storage/async-storage';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function normalizeApiBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/$/, '');

  // Convert Hugging Face Space page URLs to the live app host used by API calls.
  const match = trimmed.match(/^https?:\/\/huggingface\.co\/spaces\/([^/]+)\/([^/?#]+)$/i);
  if (match) {
    const owner = match[1];
    const space = match[2];
    return `https://${owner}-${space}.hf.space`;
  }

  return trimmed;
}

const DEFAULT_API_BASE_URL = 'https://adiljava-greenbuddy-backend.hf.space';
const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';
const resolvedBaseUrl = normalizeApiBaseUrl(rawBaseUrl);
export const API_BASE_URL = resolvedBaseUrl || DEFAULT_API_BASE_URL;

let authToken: string | null = null;
let authTokenHydrated = false;

const AUTH_TOKEN_KEY = 'greenbuddy_auth_token';

export async function setAuthToken(token: string | null) {
  authToken = token;
  try {
    if (token) {
      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // AsyncStorage write failed – token is still set in memory for this session
  }
}

export function getAuthToken() {
  return authToken;
}

export async function hydrateAuthToken(): Promise<string | null> {
  if (authTokenHydrated) return authToken;
  authTokenHydrated = true;
  try {
    const stored = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (stored) {
      authToken = stored;
    }
  } catch {
    // AsyncStorage read failed – continue with in-memory token
  }
  return authToken;
}

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface RequestOptions {
  method?: RequestMethod;
  body?: unknown;
  auth?: boolean;
}

function resolveErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') {
    return fallback;
  }

  const record = payload as Record<string, unknown>;
  if (typeof record.detail === 'string' && record.detail.trim()) {
    return record.detail;
  }

  if (Array.isArray(record.detail) && record.detail.length > 0) {
    const first = record.detail[0];
    if (first && typeof first === 'object' && 'msg' in first) {
      const msg = (first as { msg?: unknown }).msg;
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
  }

  return fallback;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError('API base URL is not configured. Please set EXPO_PUBLIC_API_BASE_URL.', 0);
  }

  const method = options.method ?? 'GET';
  const useAuth = options.auth ?? true;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (useAuth && authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const bodyString = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  
  if (__DEV__ && path.includes('/ai/scan') && bodyString) {
    const bodyObj = JSON.parse(bodyString);
    console.log('[API] POST /ai/scan body:', {
      plant_id: bodyObj.plant_id,
      image_base64: bodyObj.image_base64 ? `${bodyObj.image_base64.substring(0, 50)}... (${bodyObj.image_base64.length} chars)` : 'null',
      heatmap_url: bodyObj.heatmap_url,
    });
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: bodyString,
  });

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const message = resolveErrorMessage(payload, `Request failed with status ${response.status}`);
    throw new ApiError(message, response.status, payload);
  }

  if (__DEV__ && path.includes('/ai/scan') && payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    console.log('[API] POST /ai/scan response:', {
      scan_id: p.scan_id,
      report_summary: (p.report as Record<string, unknown>)?.summary,
    });
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, auth = true) => apiRequest<T>(path, { method: 'GET', auth }),
  post: <T>(path: string, body?: unknown, auth = true) =>
    apiRequest<T>(path, { method: 'POST', body, auth }),
  put: <T>(path: string, body?: unknown, auth = true) => apiRequest<T>(path, { method: 'PUT', body, auth }),
  delete: <T>(path: string, auth = true) => apiRequest<T>(path, { method: 'DELETE', auth }),
};
