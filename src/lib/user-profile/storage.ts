/**
 * =============================================================================
 * PROFILE STORAGE - Persist user learning profile
 * =============================================================================
 */

import type { UserLearningProfile } from "./types";
import { createDefaultProfile } from "./tracker";

const STORAGE_KEY = "museum-guide-user-profile";

// =============================================================================
// LOCAL STORAGE
// =============================================================================

export class ProfileStorage {
  /**
   * Save profile to storage
   */
  save(profile: UserLearningProfile): void {
    if (typeof window === "undefined") return;
    
    try {
      const data = JSON.stringify(profile, (key, value) => {
        // Convert Dates to ISO strings
        if (value instanceof Date) {
          return { __type: "Date", value: value.toISOString() };
        }
        return value;
      });
      
      localStorage.setItem(STORAGE_KEY, data);
    } catch (error) {
      console.error("Failed to save user profile:", error);
    }
  }
  
  /**
   * Load profile from storage
   */
  load(userId: string): UserLearningProfile {
    if (typeof window === "undefined") {
      return createDefaultProfile(userId);
    }
    
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      
      if (!data) {
        return createDefaultProfile(userId);
      }
      
      const profile = JSON.parse(data, (key, value) => {
        // Convert ISO strings back to Dates
        if (value && typeof value === "object" && value.__type === "Date") {
          return new Date(value.value);
        }
        return value;
      }) as UserLearningProfile;
      
      // Validate version
      if (profile.version !== 1) {
        // Handle migration in future versions
        return this.migrate(profile);
      }
      
      return profile;
    } catch (error) {
      console.error("Failed to load user profile:", error);
      return createDefaultProfile(userId);
    }
  }
  
  /**
   * Check if profile exists
   */
  exists(): boolean {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(STORAGE_KEY) !== null;
  }
  
  /**
   * Clear stored profile
   */
  clear(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(STORAGE_KEY);
  }
  
  /**
   * Export profile as JSON
   */
  export(profile: UserLearningProfile): string {
    return JSON.stringify(profile, null, 2);
  }
  
  /**
   * Import profile from JSON
   */
  import(json: string): UserLearningProfile | null {
    try {
      const profile = JSON.parse(json) as UserLearningProfile;
      // Validate required fields
      if (!profile.userId || !profile.version) {
        return null;
      }
      return profile;
    } catch {
      return null;
    }
  }
  
  /**
   * Migrate old profile versions
   */
  private migrate(oldProfile: UserLearningProfile): UserLearningProfile {
    // For now, just create a new profile
    // In future, we'd migrate data from old versions
    return createDefaultProfile(oldProfile.userId);
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let storage: ProfileStorage | null = null;

export function getProfileStorage(): ProfileStorage {
  if (!storage) {
    storage = new ProfileStorage();
  }
  return storage;
}
