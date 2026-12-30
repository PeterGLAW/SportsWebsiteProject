"use client";

import { createContext, useContext, useEffect, useState } from "react";

type BannedUser = {
    userId: number;
    username: string;
} | null;

type BannedAuthContextType = {
    bannedUser: BannedUser;
    loading: boolean;
    signOut: () => Promise<void>;
    refresh: () => Promise<void>;
};

const BannedAuthContext = createContext<BannedAuthContextType>({
    bannedUser: null,
    loading: true,
    signOut: async () => {},
    refresh: async () => {},
});

export function BannedAuthProvider({ children }: { children: React.ReactNode }) {
    const [bannedUser, setBannedUser] = useState<BannedUser>(null);
    const [loading, setLoading] = useState(true);

    async function fetchBannedMe() {
        try {
            const res = await fetch("/api/auth/banned-me", { credentials: "include" });
            const data = await res.json();
            setBannedUser(res.ok && data ? data : null);
        } catch {
            setBannedUser(null);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { fetchBannedMe(); }, []);

    async function signOut() {
        await fetch("/api/auth/banned-logout", { method: "POST", credentials: "include" });
        setBannedUser(null);
    }

    return (
        <BannedAuthContext.Provider value={{ bannedUser, loading, signOut, refresh: fetchBannedMe }}>
            {children}
        </BannedAuthContext.Provider>
    );
}

export const useBannedAuth = () => useContext(BannedAuthContext);
