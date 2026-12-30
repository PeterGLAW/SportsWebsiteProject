"use client";

import { useEffect, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useBannedAuth } from "@/contexts/BannedAuthContext";

function BannedLoginContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { bannedUser, loading, refresh } = useBannedAuth();

    const [usernameOrEmail, setUsernameOrEmail] = useState(
        searchParams.get("u") ?? ""
    );
    const [password, setPassword] = useState("");
    const [loginLoading, setLoginLoading] = useState(false);
    const [loginError, setLoginError] = useState("");

    // If already authenticated as a banned user, go straight to the dashboard
    useEffect(() => {
        if (!loading && bannedUser) {
            router.replace("/banned-dashboard");
        }
    }, [loading, bannedUser]);

    async function handleLogin() {
        setLoginError("");
        if (!usernameOrEmail || !password) {
            setLoginError("All fields are required.");
            return;
        }
        setLoginLoading(true);
        try {
            const res = await fetch("/api/users/banned-login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ usernameOrEmail, password }),
            });
            const data = await res.json();
            if (res.status === 403) {
                // Account is not banned — send them to the normal login
                router.push("/login");
                return;
            }
            if (!res.ok) {
                setLoginError(data.error || "Invalid credentials.");
                return;
            }
            // The server set the appeal_token HttpOnly cookie.
            // Refresh context so bannedUser is populated, then navigate.
            await refresh();
            router.replace("/banned-dashboard");
        } catch {
            setLoginError("Failed to connect to server.");
        } finally {
            setLoginLoading(false);
        }
    }

    if (loading) return null;

    return (
        <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white dark:bg-gray-800 rounded border dark:border-gray-700">
                <div className="px-6 py-3 border-b dark:border-gray-700 bg-gray-100 dark:bg-gray-700 text-sm font-semibold text-gray-800 dark:text-gray-100">
                    Banned account sign-in
                </div>

                <div className="px-6 py-6 flex flex-col gap-4 text-black dark:text-gray-100">
                    <div className="bg-yellow-100 text-yellow-800 text-sm px-4 py-2 rounded border border-yellow-300">
                        Your account has been suspended. Sign in below to view or submit an appeal.
                    </div>

                    {loginError && (
                        <div className="bg-red-100 text-red-600 text-sm font-semibold px-4 py-2 rounded border border-red-300">
                            {loginError}
                        </div>
                    )}

                    <div className="flex flex-col gap-1">
                        <label htmlFor="usernameOrEmail" className="font-semibold text-sm">
                            Username or email
                        </label>
                        <input
                            id="usernameOrEmail"
                            type="text"
                            value={usernameOrEmail}
                            onChange={(e) => setUsernameOrEmail(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                            className="border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-black dark:text-gray-100 dark:bg-gray-700"
                            placeholder="e.g. goat_fan_99 or you@example.com"
                            autoComplete="username"
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="password" className="font-semibold text-sm">
                            Password
                        </label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                            className="border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-black dark:text-gray-100 dark:bg-gray-700"
                            placeholder="Enter your password"
                            autoComplete="current-password"
                        />
                    </div>

                    <button
                        onClick={handleLogin}
                        disabled={loginLoading}
                        className="bg-orange-500 text-white text-sm font-semibold px-4 py-2 rounded hover:bg-orange-600 disabled:opacity-50"
                    >
                        {loginLoading ? "Signing in…" : "Sign in"}
                    </button>
                </div>
            </div>
        </main>
    );
}

export default function BannedLoginPage() {
    return (
        <Suspense>
            <BannedLoginContent />
        </Suspense>
    );
}
