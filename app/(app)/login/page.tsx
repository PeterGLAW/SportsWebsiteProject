"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { signIn } from "next-auth/react";

export default function Login() {
    const router = useRouter();

    const { refresh } = useAuth();
    const [usernameOrEmail, setUsernameOrEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogin() {
        setError("");

        if (!usernameOrEmail || !password) {
            setError("All fields are required.");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/users/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include", // needed so browser stores the httpOnly cookie
                body: JSON.stringify({ usernameOrEmail, password }),
            });

            const data = await res.json();

            if (res.status === 403) {
                router.push(`/banned-login?u=${encodeURIComponent(usernameOrEmail)}`);
                return;
            }

            if (!res.ok) {
                setError(data.error || "Something went wrong.");
                return;
            }

            await refresh();
            router.push("/dashboard");
        } catch (err) {
            console.error("Error during login:", err);
            setError("Failed to connect to server.");
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border">
                    Signing in...
                </div>
            </main>
        );
    }

    return (
        <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                {/* Header */}
                <div className="px-6 py-3 border-b bg-gray-100 text-sm font-semibold text-gray-800">
                    Sign in
                </div>

                <div className="px-6 py-6 flex flex-col gap-4 text-black">

                    {/* Error message */}
                    {error && (
                        <div className="bg-red-100 text-red-600 text-sm font-semibold px-4 py-2 rounded border border-red-300">
                            {error}
                        </div>
                    )}

                    {/* Username or Email */}
                    <div className="flex flex-col gap-1">
                        <label htmlFor="usernameOrEmail" className="font-semibold text-sm">Username or email</label>
                        <input
                            id="usernameOrEmail"
                            type="text"
                            value={usernameOrEmail}
                            onChange={(e) => setUsernameOrEmail(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="e.g. goat_fan_99 or you@example.com"
                            autoComplete="username"
                        />
                    </div>

                    {/* Password */}
                    <div className="flex flex-col gap-1">
                        <label htmlFor="password" className="font-semibold text-sm">Password</label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="Enter your password"
                            autoComplete="current-password"
                        />
                    </div>

                    {/* Submit */}
                    <button
                        onClick={handleLogin}
                        className="bg-orange-500 text-white text-sm font-semibold px-4 py-2 rounded hover:bg-orange-600"
                    >
                        Sign in
                    </button>

                    {/* Sign in with google */}
                    <button
                        onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
                        className="w-full border border-gray-300 rounded px-4 py-2 text-sm font-semibold hover:bg-gray-50"
                    >
                        Continue with Google
                    </button>

                    {/* Redirect to Register */}
                    <div className="text-sm text-gray-500">
                        Don&apos;t have an account?{" "}
                        <Link href="/register" className="text-blue-500 hover:underline">
                            Register here
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}