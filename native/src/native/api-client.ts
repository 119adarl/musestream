/**
 * =============================================================================
 * API CLIENT — Native HTTP client for MuseStream backend
 * =============================================================================
 *
 * Wraps fetch with:
 *   - Base URL from Expo config
 *   - Auth token from SecureStore
 *   - Automatic JSON parsing
 *   - Retry logic for transient failures
 *   - Timeout handling
 */

import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

const BASE_URL = Constants.expoConfig?.extra?.apiUrl || "https://musestream.app/api";
const TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;

class ApiClient {
  private async getAuthToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync("auth_token");
    } catch {
      return null;
    }
  }

  async getVisitorId(): Promise<string> {
    let id = await SecureStore.getItemAsync("visitor_id");
    if (!id) {
      id = `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await SecureStore.setItemAsync("visitor_id", id);
    }
    return id;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    retries = MAX_RETRIES
  ): Promise<T> {
    const url = path.startsWith("http") ? path : `${BASE_URL}${path}`;
    const token = await this.getAuthToken();
    const visitorId = await this.getVisitorId();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Visitor-Id": visitorId,
        "X-Platform": "native",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorBody = await response.text();
        // Retry on server errors
        if (response.status >= 500 && retries > 0) {
          await new Promise((r) => setTimeout(r, 1000 * (MAX_RETRIES - retries + 1)));
          return this.request<T>(method, path, body, retries - 1);
        }
        throw new ApiError(response.status, errorBody);
      }

      return response.json();
    } catch (error) {
      clearTimeout(timeout);
      if (error instanceof ApiError) throw error;
      if (retries > 0 && !(error instanceof DOMException)) {
        await new Promise((r) => setTimeout(r, 1000));
        return this.request<T>(method, path, body, retries - 1);
      }
      throw error;
    }
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>("GET", path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PUT", path, body);
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }
}

export class ApiError extends Error {
  constructor(public status: number, public body: string) {
    super(`API Error ${status}: ${body}`);
    this.name = "ApiError";
  }
}

export const apiClient = new ApiClient();
