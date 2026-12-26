import React, { createContext, useContext, useEffect, useReducer, useCallback, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import { auth, db, onAuthStateChanged, signOut as firebaseSignOut, doc, getDoc, onSnapshot } from '../services/firebase';
import type { FirebaseUser } from '../services/firebase';
import { User } from '../types';

// --- State & Actions ---

interface AuthState {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  authIsReady: boolean;
  successMessage: string | null;
}

type AuthAction =
  | { type: 'AUTH_IS_READY'; payload: { user: User | null; firebaseUser: FirebaseUser | null } }
  | { type: 'LOGIN'; payload: { user: User; firebaseUser: FirebaseUser } }
  | { type: 'LOGOUT' }
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SHOW_SUCCESS'; payload: string }
  | { type: 'CLEAR_SUCCESS' };

const initialState: AuthState = {
  user: null,
  firebaseUser: null,
  loading: true,
  authIsReady: false,
  successMessage: null,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'AUTH_IS_READY':
      return {
        ...state,
        user: action.payload.user,
        firebaseUser: action.payload.firebaseUser,
        loading: false,
        authIsReady: true,
      };
    case 'LOGIN':
      return {
        ...state,
        user: action.payload.user,
        firebaseUser: action.payload.firebaseUser,
        loading: false,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        firebaseUser: null,
        successMessage: null,
      };
    case 'SET_USER':
      return { ...state, user: action.payload };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SHOW_SUCCESS':
      return { ...state, successMessage: action.payload };
    case 'CLEAR_SUCCESS':
      return { ...state, successMessage: null };
    default:
      return state;
  }
}

// --- Persistence helpers ---

function persistUser(userData: User | null) {
  if (Platform.OS === 'web') {
    if (userData) {
      localStorage.setItem('tradieapp_user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('tradieapp_user');
    }
  }
}

function loadPersistedUser(): User | null {
  if (Platform.OS === 'web') {
    try {
      const stored = localStorage.getItem('tradieapp_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
  return null;
}

// --- Context ---

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  authIsReady: boolean;
  signOut: () => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<void>;
  showSuccessMessage: (message: string) => void;
  successMessage: string | null;
  clearSuccessMessage: () => void;
  dispatch: React.Dispatch<AuthAction>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Load persisted user on mount
  useEffect(() => {
    const persisted = loadPersistedUser();
    if (persisted) {
      dispatch({ type: 'SET_USER', payload: persisted });
    }
  }, []);

  // Listen to Firebase auth state, then to the signed-in user's own profile so
  // server-side changes (wallet after unlock/recharge, approval, rating) show
  // up without a reload.
  const profileUnsub = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      profileUnsub.current?.();
      profileUnsub.current = null;

      if (!fbUser) {
        // No Firebase session: the cached profile is stale (signed out, token
        // expired, or the account was deleted), so drop it rather than show it.
        persistUser(null);
        dispatch({ type: 'AUTH_IS_READY', payload: { user: null, firebaseUser: null } });
        return;
      }

      // A brand-new account's profile is written by LoginScreen just after
      // sign-in. The listener can report "exists" (the local write) and then
      // replay its stale starting state ("missing") after the write is saved,
      // which signed new users straight back out. Once this listener has seen
      // the profile, a later "missing" is ignored; real sign-outs and deleted
      // accounts arrive through onAuthStateChanged above.
      let seenProfile = false;
      profileUnsub.current = onSnapshot(
        doc(db, 'users', fbUser.uid),
        (userDoc) => {
          if (userDoc.exists()) {
            seenProfile = true;
            const userData = { id: fbUser.uid, ...userDoc.data() } as User;
            persistUser(userData);
            dispatch({ type: 'AUTH_IS_READY', payload: { user: userData, firebaseUser: fbUser } });
          } else if (!seenProfile) {
            persistUser(null);
            dispatch({ type: 'AUTH_IS_READY', payload: { user: null, firebaseUser: fbUser } });
          }
        },
        (error) => {
          console.error('Error fetching user data:', error);
          dispatch({ type: 'AUTH_IS_READY', payload: { user: null, firebaseUser: fbUser } });
        }
      );
    });

    return () => {
      profileUnsub.current?.();
      unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      // Drop the user first so every screen/context tears down its Firestore
      // listeners, then end the Firebase session. Signing out first left
      // those listeners running and they failed with permission-denied.
      profileUnsub.current?.();
      profileUnsub.current = null;
      persistUser(null);
      dispatch({ type: 'LOGOUT' });
      await new Promise((resolve) => setTimeout(resolve, 0));
      await firebaseSignOut(auth);

      if (Platform.OS === 'web') {
        window.location.href = '/';
      }
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  }, []);

  const setUser = useCallback((userData: User | null) => {
    persistUser(userData);
    dispatch({ type: 'SET_USER', payload: userData });
  }, []);

  const refreshUser = useCallback(async () => {
    if (state.firebaseUser) {
      try {
        const userDoc = await getDoc(doc(db, 'users', state.firebaseUser.uid));
        if (userDoc.exists()) {
          const userData = { id: state.firebaseUser.uid, ...userDoc.data() } as User;
          persistUser(userData);
          dispatch({ type: 'SET_USER', payload: userData });
        }
      } catch (error) {
        console.error('Error refreshing user data:', error);
      }
    }
  }, [state.firebaseUser]);

  const showSuccessMessage = useCallback((message: string) => {
    dispatch({ type: 'SHOW_SUCCESS', payload: message });
  }, []);

  const clearSuccessMessage = useCallback(() => {
    dispatch({ type: 'CLEAR_SUCCESS' });
  }, []);

  const value = useMemo<AuthContextType>(() => ({
    user: state.user,
    firebaseUser: state.firebaseUser,
    loading: state.loading,
    authIsReady: state.authIsReady,
    signOut,
    logout: signOut,
    setUser,
    refreshUser,
    showSuccessMessage,
    successMessage: state.successMessage,
    clearSuccessMessage,
    dispatch,
  }), [state, signOut, setUser, refreshUser, showSuccessMessage, clearSuccessMessage]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
