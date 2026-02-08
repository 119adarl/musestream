/**
 * =============================================================================
 * CONNECTIVITY MONITOR
 * =============================================================================
 * 
 * Monitors network state and provides reliable connectivity info.
 */

import type { ConnectivityState, ConnectivityInfo } from "./types";

// =============================================================================
// CONNECTIVITY MONITOR
// =============================================================================

export class ConnectivityMonitor {
  private state: ConnectivityState = "online";
  private lastOnlineAt: Date | null = new Date();
  private latencyMs: number | null = null;
  private listeners: Set<(info: ConnectivityInfo) => void> = new Set();
  private pingInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    if (typeof window !== "undefined") {
      this.init();
    }
  }
  
  private init(): void {
    // Listen to browser events
    window.addEventListener("online", () => this.handleOnline());
    window.addEventListener("offline", () => this.handleOffline());
    
    // Initial state
    this.state = navigator.onLine ? "online" : "offline";
    
    // Start periodic connectivity check
    this.startPing();
  }
  
  private handleOnline(): void {
    this.lastOnlineAt = new Date();
    this.state = "online";
    this.notifyListeners();
    this.startPing();
  }
  
  private handleOffline(): void {
    this.state = "offline";
    this.latencyMs = null;
    this.notifyListeners();
    this.stopPing();
  }
  
  private startPing(): void {
    if (this.pingInterval) return;
    
    // Check connection quality every 30 seconds
    this.pingInterval = setInterval(() => this.checkConnection(), 30000);
    
    // Also check immediately
    this.checkConnection();
  }
  
  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
  
  private async checkConnection(): Promise<void> {
    if (!navigator.onLine) {
      this.state = "offline";
      this.notifyListeners();
      return;
    }
    
    try {
      const start = performance.now();
      
      // Try to fetch a small resource
      const response = await fetch("/api/ping", {
        method: "HEAD",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      
      const latency = performance.now() - start;
      this.latencyMs = latency;
      
      if (!response.ok) {
        // Server responded but with an error - still online
        this.state = "online";
        this.lastOnlineAt = new Date();
      } else if (latency > 2000) {
        this.state = "slow";
      } else {
        this.state = "online";
        this.lastOnlineAt = new Date();
      }
    } catch {
      // Network error or timeout - but trust navigator.onLine
      // In dev mode, ping failures are common (CORS, sandbox, etc.)
      if (navigator.onLine) {
        // Trust the browser - if navigator says online, assume online
        this.state = "online";
        this.lastOnlineAt = new Date();
      } else {
        this.state = "offline";
      }
      this.latencyMs = null;
    }
    
    this.notifyListeners();
  }
  
  private notifyListeners(): void {
    const info = this.getInfo();
    this.listeners.forEach(listener => listener(info));
  }
  
  /**
   * Get current connectivity info
   */
  getInfo(): ConnectivityInfo {
    const connection = (navigator as Navigator & { connection?: NetworkInformation })?.connection;
    
    return {
      state: this.state,
      latencyMs: this.latencyMs,
      lastOnlineAt: this.lastOnlineAt,
      isMetered: connection?.saveData || false,
      effectiveType: connection?.effectiveType || null,
    };
  }
  
  /**
   * Subscribe to connectivity changes
   */
  subscribe(callback: (info: ConnectivityInfo) => void): () => void {
    this.listeners.add(callback);
    
    // Immediately notify with current state
    callback(this.getInfo());
    
    return () => {
      this.listeners.delete(callback);
    };
  }
  
  /**
   * Check if we're online (including slow)
   */
  isOnline(): boolean {
    return this.state === "online" || this.state === "slow";
  }
  
  /**
   * Check if we have reliable connection
   */
  isReliable(): boolean {
    return this.state === "online";
  }
  
  /**
   * Force a connectivity check
   */
  async refresh(): Promise<ConnectivityInfo> {
    await this.checkConnection();
    return this.getInfo();
  }
  
  /**
   * Clean up
   */
  destroy(): void {
    this.stopPing();
    this.listeners.clear();
  }
}

// Network Information API types
interface NetworkInformation {
  effectiveType?: "slow-2g" | "2g" | "3g" | "4g";
  saveData?: boolean;
}

// =============================================================================
// SINGLETON
// =============================================================================

let monitor: ConnectivityMonitor | null = null;

export function getConnectivityMonitor(): ConnectivityMonitor {
  if (!monitor) {
    monitor = new ConnectivityMonitor();
  }
  return monitor;
}
