/**
 * @license
 * Casa 6 — Bianca Tofoli
 * Módulo de Autenticação e RBAC (/painel) (Etapa 1 - Fundação Congelada)
 */

import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut as fbSignOut } from 'firebase/auth';
import { UserProfile, UserRole, AdminUser } from '../types';
import { auth, isFirebaseReady } from './firebase';

const LOCAL_STORAGE_AUTH_KEY = 'casa6_admin_session';

export interface AuthState {
  isAuthenticated: boolean;
  user: UserProfile | null;
  isLoading: boolean;
  isFirebaseActive: boolean;
}

type AuthSubscriber = (state: AuthState) => void;
const subscribers: Set<AuthSubscriber> = new Set();

let currentState: AuthState = {
  isAuthenticated: false,
  user: null,
  isLoading: true,
  isFirebaseActive: isFirebaseReady
};

function notifySubscribers() {
  subscribers.forEach((cb) => cb(currentState));
}

// Inicializador de sessão
export function initAuthListener(): () => void {
  const restoreLocalSession = (): UserProfile | null => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_AUTH_KEY);
      if (saved) {
        return JSON.parse(saved) as UserProfile;
      }
    } catch {
      // ignora cache inválido
    }
    return null;
  };

  if (isFirebaseReady && auth) {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const mappedUser: UserProfile = {
          id: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'Operador Casa 6',
          role: 'admin',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        currentState = {
          isAuthenticated: true,
          user: mappedUser,
          isLoading: false,
          isFirebaseActive: true
        };
      } else {
        const localUser = restoreLocalSession();
        currentState = {
          isAuthenticated: Boolean(localUser),
          user: localUser,
          isLoading: false,
          isFirebaseActive: true
        };
      }
      notifySubscribers();
    });

    return unsubscribe;
  }

  const localUser = restoreLocalSession();
  currentState = {
    isAuthenticated: Boolean(localUser),
    user: localUser,
    isLoading: false,
    isFirebaseActive: false
  };

  notifySubscribers();
  return () => {};
}

export function subscribeAuth(callback: AuthSubscriber): () => void {
  subscribers.add(callback);
  callback(currentState);
  return () => {
    subscribers.delete(callback);
  };
}

export function getCurrentUser(): UserProfile | null {
  return currentState.user;
}

export function hasRole(role: UserRole): boolean {
  if (!currentState.user) return false;
  if (currentState.user.role === 'master' || currentState.user.role === 'admin') return true;
  return currentState.user.role === role;
}

/**
 * Verifica se o usuário autenticado possui acesso restrito exclusivamente à Patota Astral (ex: Larissa)
 */
export function isPatotaOnlyUser(user: UserProfile | null): boolean {
  if (!user) return false;
  return user.role === 'patota_operador' || user.displayName.trim().toLowerCase() === 'larissa';
}

/**
 * Autenticação via Google Popup no Firebase Auth
 */
export async function loginWithGoogle(): Promise<UserProfile> {
  if (isFirebaseReady && auth) {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const fbUser = result.user;

    const mappedUser: UserProfile = {
      id: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || 'Administrador',
      role: 'admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return mappedUser;
  }

  throw new Error('Firebase Auth ainda não provisionado no ambiente de nuvem.');
}

/**
 * Autenticação para Homologação da Fundação da Etapa 1
 */
export function loginDevSession(role: UserRole = 'admin', email = 'bianca@casa6.com.br'): UserProfile {
  const devUser: UserProfile = {
    id: `dev_${Date.now()}`,
    email,
    displayName: role === 'admin' ? 'Bianca Tofoli (Admin)' : 'Editor Equipe Casa 6',
    role,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_AUTH_KEY, JSON.stringify(devUser));
  }

  currentState = {
    isAuthenticated: true,
    user: devUser,
    isLoading: false,
    isFirebaseActive: isFirebaseReady
  };

  notifySubscribers();
  return devUser;
}

/**
 * Autenticação Oficial por Usuário do Painel (Suporte, Bianca, Caio)
 */
export function loginWithAdminAccount(adminUser: AdminUser): UserProfile {
  const user: UserProfile = {
    id: adminUser.id,
    email: `${adminUser.username.toLowerCase()}@casa6.com.br`,
    displayName: adminUser.username,
    role: adminUser.role,
    createdAt: adminUser.createdAt,
    updatedAt: adminUser.updatedAt
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_STORAGE_AUTH_KEY, JSON.stringify(user));
  }

  currentState = {
    isAuthenticated: true,
    user,
    isLoading: false,
    isFirebaseActive: isFirebaseReady
  };

  notifySubscribers();
  return user;
}

/**
 * Logout Seguro
 */
export async function logoutAdminSession(): Promise<void> {
  if (isFirebaseReady && auth) {
    await fbSignOut(auth);
  }

  if (typeof window !== 'undefined') {
    localStorage.removeItem(LOCAL_STORAGE_AUTH_KEY);
  }

  currentState = {
    isAuthenticated: false,
    user: null,
    isLoading: false,
    isFirebaseActive: isFirebaseReady
  };

  notifySubscribers();
}
