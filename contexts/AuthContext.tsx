"use client";

import { createContext, useContext, useEffect, useState } from "react";

type User = {
    userId: number;
    username: string;
    role: "USER" | "ADMIN";
} | null;

type AuthContextType = {
    user: User;
    loading: boolean;
    logout: () => Promise<void>;
    refresh: () => Promise<void>;  
};

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    logout: async () => {},
    refresh: async () => {},  
});
export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User>(null);
    const [loading, setLoading] = useState(true);

    async function fetchMe() {  
        try {
            const res = await fetch("/api/auth/me", { credentials: "include" });
            const data = await res.json();

            if (res.ok && data) {
                setUser(data);
            } else {
                setUser(null);
            }
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchMe(); }, []);

    async function logout() {
        await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
        setUser(null);
    }

    return (
        <AuthContext.Provider value={{ user, loading, logout, refresh: fetchMe }}>
            {children}
        </AuthContext.Provider>
    );
}
export const useAuth = () => useContext(AuthContext);