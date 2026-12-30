"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

type ThemeContextType = {
    theme: Theme;
    toggleTheme: () => void;
    resetTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType>({
    theme: "light",
    toggleTheme: () => {},
    resetTheme: () => {},
});

// ── Cookie helpers ────────────────────────────────────────────────────────────
// Regular (non-HttpOnly) cookies are used here because:
//   • HttpOnly cookies are intentionally inaccessible to JavaScript, so they
//     cannot be read or written by client-side toggle logic.
//   • Regular cookies are still sent to the server on every request, enabling
//     future SSR-based theme application without any API changes.

const COOKIE_NAME = "theme";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year in seconds

function readThemeCookie(): Theme {
    if (typeof document === "undefined") return "light";
    const match = document.cookie.match(/(?:^|;\s*)theme=([^;]*)/);
    return match?.[1] === "dark" ? "dark" : "light";
}

function writeThemeCookie(theme: Theme) {
    document.cookie = `${COOKIE_NAME}=${theme}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

function clearThemeCookie() {
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setTheme] = useState<Theme>("light");

    // On mount, read persisted theme from the cookie
    useEffect(() => {
        setTheme(readThemeCookie());
    }, []);

    // Apply/remove "dark" class on <html> and write the cookie
    useEffect(() => {
        const root = document.documentElement;
        if (theme === "dark") {
            root.classList.add("dark");
        } else {
            root.classList.remove("dark");
        }
        writeThemeCookie(theme);
    }, [theme]);

    const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

    // Called on sign-out: resets to light and clears the cookie
    const resetTheme = () => {
        setTheme("light");
        clearThemeCookie();
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, resetTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}

export const useTheme = () => useContext(ThemeContext);
