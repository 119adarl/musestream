// =============================================================================
// D14 App Context — Global State Provider
// Manages tour session, visitor identity, audio, connectivity, accessibility
// =============================================================================

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import {
  AppState as RNAppState,
  AppStateStatus,
} from 'react-native';
import {
  AppState,
  TourSession,
  AudioPlayerState,
  Museum,
  Exhibit,
  InsightEntry,
  Badge,
  CuriosityCluster,
  PersonalizationProfile,
  QuestionSubmission,
  QuestionResponse,
  AccessibilityPrefs,
  BehavioralState,
} from '../types';
import { DefaultAccessibilityPrefs } from '../theme/accessibility';

// ─── Action Types ───────────────────────────────────────────────────────────

type AppAction =
  | { type: 'SET_VISITOR_HASH'; payload: string }
  | { type: 'SET_IDENTIFIED'; payload: boolean }
  | { type: 'SET_MUSEUMS'; payload: Museum[] }
  | { type: 'START_TOUR'; payload: TourSession }
  | { type: 'UPDATE_TOUR'; payload: Partial<TourSession> }
  | { type: 'END_TOUR' }
  | { type: 'SET_AUDIO_STATE'; payload: AudioPlayerState }
  | { type: 'ADD_PENDING_QUESTION'; payload: QuestionSubmission }
  | { type: 'REMOVE_PENDING_QUESTION'; payload: string }
  | { type: 'SET_QUESTION_RESPONSE'; payload: { hash: string; response: QuestionResponse } }
  | { type: 'SET_INSIGHTS'; payload: InsightEntry[] }
  | { type: 'APPEND_INSIGHTS'; payload: InsightEntry[] }
  | { type: 'SET_BADGES'; payload: Badge[] }
  | { type: 'SET_CURIOSITY_CLUSTERS'; payload: CuriosityCluster[] }
  | { type: 'SET_ACCESSIBILITY'; payload: Partial<AccessibilityPrefs> }
  | { type: 'SET_ONLINE'; payload: boolean }
  | { type: 'SET_OFFLINE_EXHIBITS'; payload: string[] }
  | { type: 'ADD_OFFLINE_EXHIBIT'; payload: string }
  | { type: 'REMOVE_OFFLINE_EXHIBIT'; payload: string }
  | { type: 'SET_BEHAVIORAL_STATE'; payload: BehavioralState }
  | { type: 'SET_PERSONALIZATION'; payload: PersonalizationProfile };

// ─── Initial State ──────────────────────────────────────────────────────────

const initialState: AppState = {
  visitorHash: '',
  isIdentified: false,
  tourSession: null,
  availableMuseums: [],
  audioPlayer: {
    currentTrack: null,
    playbackState: 'idle',
    positionS: 0,
    durationS: 0,
    volume: 1.0,
    isLockScreenActive: false,
  },
  pendingQuestions: [],
  questionResponses: new Map(),
  insightStream: [],
  badges: [],
  curiosityClusters: [],
  accessibility: DefaultAccessibilityPrefs,
  isOnline: true,
  offlineExhibitIds: [],
};

// ─── Reducer ────────────────────────────────────────────────────────────────

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_VISITOR_HASH':
      return { ...state, visitorHash: action.payload };

    case 'SET_IDENTIFIED':
      return { ...state, isIdentified: action.payload };

    case 'SET_MUSEUMS':
      return { ...state, availableMuseums: action.payload };

    case 'START_TOUR':
      return { ...state, tourSession: action.payload };

    case 'UPDATE_TOUR':
      if (!state.tourSession) return state;
      return {
        ...state,
        tourSession: { ...state.tourSession, ...action.payload },
      };

    case 'END_TOUR':
      return { ...state, tourSession: null };

    case 'SET_AUDIO_STATE':
      return { ...state, audioPlayer: action.payload };

    case 'ADD_PENDING_QUESTION':
      return {
        ...state,
        pendingQuestions: [...state.pendingQuestions, action.payload],
      };

    case 'REMOVE_PENDING_QUESTION': {
      return {
        ...state,
        pendingQuestions: state.pendingQuestions.filter(
          (q) => q.questionHash !== action.payload
        ),
      };
    }

    case 'SET_QUESTION_RESPONSE': {
      const newMap = new Map(state.questionResponses);
      newMap.set(action.payload.hash, action.payload.response);
      return { ...state, questionResponses: newMap };
    }

    case 'SET_INSIGHTS':
      return { ...state, insightStream: action.payload };

    case 'APPEND_INSIGHTS':
      return {
        ...state,
        insightStream: [...state.insightStream, ...action.payload],
      };

    case 'SET_BADGES':
      return { ...state, badges: action.payload };

    case 'SET_CURIOSITY_CLUSTERS':
      return { ...state, curiosityClusters: action.payload };

    case 'SET_ACCESSIBILITY':
      return {
        ...state,
        accessibility: { ...state.accessibility, ...action.payload },
      };

    case 'SET_ONLINE':
      return { ...state, isOnline: action.payload };

    case 'SET_OFFLINE_EXHIBITS':
      return { ...state, offlineExhibitIds: action.payload };

    case 'ADD_OFFLINE_EXHIBIT':
      if (state.offlineExhibitIds.includes(action.payload)) return state;
      return {
        ...state,
        offlineExhibitIds: [...state.offlineExhibitIds, action.payload],
      };

    case 'REMOVE_OFFLINE_EXHIBIT':
      return {
        ...state,
        offlineExhibitIds: state.offlineExhibitIds.filter(
          (id) => id !== action.payload
        ),
      };

    case 'SET_BEHAVIORAL_STATE':
      if (!state.tourSession) return state;
      return {
        ...state,
        tourSession: {
          ...state.tourSession,
          behavioralState: action.payload,
        },
      };

    case 'SET_PERSONALIZATION':
      if (!state.tourSession) return state;
      return {
        ...state,
        tourSession: {
          ...state.tourSession,
          personalization: action.payload,
        },
      };

    default:
      return state;
  }
}

// ─── Context ────────────────────────────────────────────────────────────────

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// ─── Provider ───────────────────────────────────────────────────────────────

interface AppProviderProps {
  children: ReactNode;
}

export function AppProvider({ children }: AppProviderProps) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // Monitor connectivity
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      const NetInfo = require('@react-native-community/netinfo').default;
      unsubscribe = NetInfo.addEventListener((netState: any) => {
        dispatch({
          type: 'SET_ONLINE',
          payload: netState.isConnected ?? true,
        });
      });
    } catch {
      // NetInfo not available — assume online
    }
    return () => unsubscribe?.();
  }, []);

  // Persist tour session on app background
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background' && state.tourSession) {
        // Persist via offline cache (fire-and-forget)
        try {
          const { TourCache } = require('../services/offline');
          TourCache.saveTourSession(state.tourSession);
        } catch {
          // Cache unavailable
        }
      }
    };

    const subscription = RNAppState.addEventListener(
      'change',
      handleAppStateChange
    );
    return () => subscription.remove();
  }, [state.tourSession]);

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      {children}
    </AppContext.Provider>
  );
}

// ─── Hook ───────────────────────────────────────────────────────────────────

export function useAppContext(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return ctx;
}

export function useAppState(): AppState {
  return useAppContext().state;
}

export function useAppDispatch(): React.Dispatch<AppAction> {
  return useAppContext().dispatch;
}
