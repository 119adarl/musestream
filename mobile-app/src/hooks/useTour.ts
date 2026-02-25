// =============================================================================
// D14 useTour Hook — Tour Lifecycle Management
// Connects to D1 (behavioral adaptation), D2 (memory), D3 (personalization)
// =============================================================================

import { useCallback, useRef } from 'react';
import { useAppContext } from '../context/AppContext';
import { TourApi, MuseumApi, EngagementApi } from '../services/api';
import { generateVisitorHash } from '../services/anonymize';
import { TourCache, MuseumCache, VisitorCache } from '../services/offline';
import {
  TourSession,
  Museum,
  Exhibit,
  BehavioralState,
} from '../types';

export function useTour() {
  const { state, dispatch } = useAppContext();
  const dwellStartRef = useRef<number>(0);

  // ─── Museum Loading ───────────────────────────────────────────────────

  const loadMuseums = useCallback(async (): Promise<Museum[]> => {
    try {
      const response = await MuseumApi.listMuseums();
      if (response.success) {
        dispatch({ type: 'SET_MUSEUMS', payload: response.data });
        await MuseumCache.setMuseums(response.data);
        return response.data;
      }
    } catch {
      // Fallback to cache
    }
    const cached = await MuseumCache.getMuseums();
    dispatch({ type: 'SET_MUSEUMS', payload: cached });
    return cached;
  }, [dispatch]);

  // ─── Tour Start Flow ─────────────────────────────────────────────────

  const startTour = useCallback(
    async (museumId: string): Promise<TourSession | null> => {
      try {
        // Ensure visitor hash exists
        let visitorHash = state.visitorHash;
        if (!visitorHash) {
          visitorHash = await generateVisitorHash();
          dispatch({ type: 'SET_VISITOR_HASH', payload: visitorHash });
          await VisitorCache.setVisitorHash(visitorHash);
        }

        const response = await TourApi.startTour(museumId, visitorHash);
        if (response.success) {
          dispatch({ type: 'START_TOUR', payload: response.data });
          await TourCache.saveTourSession(response.data);
          return response.data;
        }
        return null;
      } catch (err) {
        console.error('[useTour] Failed to start tour:', err);
        return null;
      }
    },
    [state.visitorHash, dispatch]
  );

  // ─── QR Activation ───────────────────────────────────────────────────

  const activateViaQR = useCallback(
    async (qrData: string): Promise<TourSession | null> => {
      // QR data format: museum:{museumId}  or  exhibit:{museumId}:{exhibitId}
      const parts = qrData.split(':');
      if (parts[0] === 'museum' && parts[1]) {
        return startTour(parts[1]);
      }
      if (parts[0] === 'exhibit' && parts[1]) {
        // Start tour and jump to specific exhibit
        const session = await startTour(parts[1]);
        if (session && parts[2]) {
          const exhibitIndex = session.exhibits.findIndex(
            (e) => e.id === parts[2]
          );
          if (exhibitIndex >= 0) {
            dispatch({
              type: 'UPDATE_TOUR',
              payload: { currentExhibitIndex: exhibitIndex },
            });
          }
        }
        return session;
      }
      return null;
    },
    [startTour, dispatch]
  );

  // ─── Exhibit Navigation ──────────────────────────────────────────────

  const completeExhibit = useCallback(
    async (exhibitId: string) => {
      if (!state.tourSession) return;

      // Report dwell time to D5 engagement engine
      const dwellTimeS = (Date.now() - dwellStartRef.current) / 1000;
      try {
        await EngagementApi.reportDwell(
          state.tourSession.sessionId,
          exhibitId,
          dwellTimeS,
          0.5 // default emotional peak — D1 would provide real value
        );
      } catch {
        // Engagement report failed — non-critical
      }

      try {
        const response = await TourApi.updateProgress(
          state.tourSession.sessionId,
          exhibitId,
          'complete'
        );
        if (response.success) {
          dispatch({ type: 'UPDATE_TOUR', payload: response.data });
        }
      } catch {
        // Offline fallback: update local state
        dispatch({
          type: 'UPDATE_TOUR',
          payload: {
            completedExhibitIds: [
              ...state.tourSession.completedExhibitIds,
              exhibitId,
            ],
            currentExhibitIndex: state.tourSession.currentExhibitIndex + 1,
          },
        });
      }
    },
    [state.tourSession, dispatch]
  );

  const skipExhibit = useCallback(
    async (exhibitId: string) => {
      if (!state.tourSession) return;

      try {
        const response = await TourApi.updateProgress(
          state.tourSession.sessionId,
          exhibitId,
          'skip'
        );
        if (response.success) {
          dispatch({ type: 'UPDATE_TOUR', payload: response.data });
        }
      } catch {
        dispatch({
          type: 'UPDATE_TOUR',
          payload: {
            skippedExhibitIds: [
              ...state.tourSession.skippedExhibitIds,
              exhibitId,
            ],
            currentExhibitIndex: state.tourSession.currentExhibitIndex + 1,
          },
        });
      }
    },
    [state.tourSession, dispatch]
  );

  const goToExhibit = useCallback(
    (index: number) => {
      if (!state.tourSession) return;
      const clamped = Math.max(
        0,
        Math.min(index, state.tourSession.exhibits.length - 1)
      );
      dispatch({
        type: 'UPDATE_TOUR',
        payload: { currentExhibitIndex: clamped },
      });
      dwellStartRef.current = Date.now();
    },
    [state.tourSession, dispatch]
  );

  // ─── Tour End ────────────────────────────────────────────────────────

  const endTour = useCallback(async () => {
    if (!state.tourSession) return;
    try {
      await TourApi.endTour(state.tourSession.sessionId);
    } catch {
      // Offline — fine
    }
    dispatch({ type: 'END_TOUR' });
    await TourCache.clearTourSession();
  }, [state.tourSession, dispatch]);

  // ─── Resume Tour ─────────────────────────────────────────────────────

  const resumeTour = useCallback(async (): Promise<boolean> => {
    const cached = await TourCache.getTourSession();
    if (cached && cached.status === 'active') {
      dispatch({ type: 'START_TOUR', payload: cached });
      return true;
    }
    return false;
  }, [dispatch]);

  // ─── Behavioral State (from D1) ──────────────────────────────────────

  const updateBehavioralState = useCallback(
    (behavioralState: BehavioralState) => {
      dispatch({ type: 'SET_BEHAVIORAL_STATE', payload: behavioralState });
    },
    [dispatch]
  );

  // ─── Current Exhibit ─────────────────────────────────────────────────

  const currentExhibit: Exhibit | null =
    state.tourSession &&
    state.tourSession.currentExhibitIndex < state.tourSession.exhibits.length
      ? state.tourSession.exhibits[state.tourSession.currentExhibitIndex]
      : null;

  const progress: number = state.tourSession
    ? state.tourSession.completedExhibitIds.length /
      Math.max(1, state.tourSession.exhibits.length)
    : 0;

  return {
    // State
    tourSession: state.tourSession,
    currentExhibit,
    progress,
    museums: state.availableMuseums,
    isOnline: state.isOnline,
    // Actions
    loadMuseums,
    startTour,
    activateViaQR,
    completeExhibit,
    skipExhibit,
    goToExhibit,
    endTour,
    resumeTour,
    updateBehavioralState,
  };
}
