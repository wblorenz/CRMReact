import React, { createContext, useContext } from 'react';

export interface AuthState {
    isAuthenticated: boolean;
    id: string;
    user: string;
    email: string;
    role: string;
    twoFactorEnabled?: boolean;
    isLoading: boolean;
}

export interface AuthContextValue {
    auth: AuthState;
    setAuth: React.Dispatch<React.SetStateAction<AuthState>>;
    refreshAuth: () => Promise<void>;
    isAdmin: boolean;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used within AuthContext.Provider');
    }
    return ctx;
}
