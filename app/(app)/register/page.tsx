"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

export default function Register() {
    const router = useRouter();

    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleRegister() {
        setError("");

        if (!username || !email || !password || !confirmPassword) {
            setError("All fields are required.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/users/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, email, password }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error || "Something went wrong.");
                return;
            }

            router.push("/login");
        } catch (err) {
            console.error("Error during registration:", err);
            setError("Failed to connect to server.");
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border">
                    Registering...
                </div>
            </main>
        );
    }

    return (
        <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                {/* Header */}
                <div className="px-6 py-3 border-b bg-gray-100 text-sm font-semibold text-gray-800">
                    Create an Account
                </div>

                {/* Form */}
                <div className="px-6 py-6 flex flex-col gap-4 text-black">

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-100 text-red-600 text-sm font-semibold px-4 py-2 rounded border border-red-300">
                            {error}
                        </div>
                    )}

                    {/* Username */}
                    <div className="flex flex-col gap-1">
                        <label htmlFor="username" className="font-semibold text-sm">Username</label>
                        <input
                            id="username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="Enter your username"
                        />
                    </div>

                    {/* Email */}
                    <div className="flex flex-col gap-1">
                        <label htmlFor="email" className="font-semibold text-sm">Email</label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="Enter your email"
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
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="Enter your password"
                        />
                    </div>

                    {/* Confirm Password */}
                    <div className="flex flex-col gap-1">
                        <label htmlFor="confirmPassword" className="font-semibold text-sm">Confirm Password</label>
                        <input
                            id="confirmPassword"
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                            placeholder="Confirm your password"
                        />
                    </div>

                    {/* Submit */}
                    <button
                        onClick={handleRegister}
                        className="bg-orange-500 text-white text-sm font-semibold px-4 py-2 rounded hover:bg-orange-600"
                    >
                        Register
                    </button>

                    {/* Sign in with google */}
                    <button
                        onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
                        className="w-full border border-gray-300 rounded px-4 py-2 text-sm font-semibold hover:bg-gray-50"
                    >
                        Continue with Google
                    </button>
                    

                    {/* Redirect to Login */}
                    <div className="text-sm text-gray-500">
                        Already have an account?{" "}
                        <Link href="/login" className="text-blue-500 hover:underline">
                            Login here
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}