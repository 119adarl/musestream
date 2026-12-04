/**
 * useFavorites Hook
 * Manages favorite stops with persistence
 */

import { useState, useCallback, useMemo } from "react";
import { useHydrated } from "./use-hydrated";
import type { VisitPlanStop } from "@/types/tour";
import {
  getFavorites,
  addToFavorites,
  removeFromFavorites,
  isFavorited,
  toggleFavorite,
  type FavoriteStop,
} from "@/lib/visit-summary";

export interface UseFavoritesReturn {
  /** All favorites */
  favorites: FavoriteStop[];
  /** Check if a stop is favorited */
  isFavorite: (stopId: string, museumId: string) => boolean;
  /** Toggle favorite status */
  toggle: (stop: VisitPlanStop, museumId: string, museumName: string) => boolean;
  /** Add to favorites */
  add: (stop: VisitPlanStop, museumId: string, museumName: string, notes?: string) => void;
  /** Remove from favorites */
  remove: (stopId: string, museumId: string) => void;
  /** Get favorites for a specific museum */
  getMuseumFavorites: (museumId: string) => FavoriteStop[];
  /** Count of favorites */
  count: number;
}

export function useFavorites(): UseFavoritesReturn {
  // Favorites live in localStorage: empty during server render/hydration,
  // read once on the client, then replaced whenever this hook mutates them.
  const hydrated = useHydrated();
  const storedFavorites = useMemo<FavoriteStop[]>(
    () => (hydrated ? getFavorites() : []),
    [hydrated],
  );
  const [updatedFavorites, setFavorites] = useState<FavoriteStop[] | null>(null);
  const favorites = updatedFavorites ?? storedFavorites;
  
  // Check if favorited
  const checkIsFavorite = useCallback((stopId: string, museumId: string): boolean => {
    return favorites.some((f) => f.stopId === stopId && f.museumId === museumId);
  }, [favorites]);
  
  // Toggle favorite
  const toggle = useCallback((stop: VisitPlanStop, museumId: string, museumName: string): boolean => {
    const isFav = toggleFavorite(stop, museumId, museumName);
    setFavorites(getFavorites());
    return isFav;
  }, []);
  
  // Add to favorites
  const add = useCallback((stop: VisitPlanStop, museumId: string, museumName: string, notes?: string) => {
    addToFavorites(stop, museumId, museumName, notes);
    setFavorites(getFavorites());
  }, []);
  
  // Remove from favorites
  const remove = useCallback((stopId: string, museumId: string) => {
    removeFromFavorites(stopId, museumId);
    setFavorites(getFavorites());
  }, []);
  
  // Get favorites for a museum
  const getMuseumFavorites = useCallback((museumId: string): FavoriteStop[] => {
    return favorites.filter((f) => f.museumId === museumId);
  }, [favorites]);
  
  return {
    favorites,
    isFavorite: checkIsFavorite,
    toggle,
    add,
    remove,
    getMuseumFavorites,
    count: favorites.length,
  };
}
