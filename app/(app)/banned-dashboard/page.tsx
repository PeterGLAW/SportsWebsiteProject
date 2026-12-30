"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useBannedAuth } from "@/contexts/BannedAuthContext";

type UnbanRequest = {
    id: number;
    reason: string;
    status: "PENDING" | "APPROVED" | "DISMISSED";
    adminNote: string | null;
    createdAt: string;
    updatedAt: string;
};

const STATUS_STYLES: Record<UnbanRequest["status"], string> = {
    PENDING:   "bg-yellow-100 text-yellow-800 border-yellow-300",
    APPROVED:  "bg-green-100  text-green-800  border-green-300",
    DISMISSED: "bg-red-100    text-red-700    border-red-300",
};

export default function BannedDashboard() {
    const router = useRouter();
    const { bannedUser, loading, signOut } = useBannedAuth();

    const [appeals, setAppeals] = useState<UnbanRequest[]>([]);
    const [appealsLoading, setAppealsLoading] = useState(false);

    const [showNewAppeal, setShowNewAppeal] = useState(false);
    const [appealReason, setAppealReason] = useState("");
    const [submitLoading, setSubmitLoading] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const [submitSuccess, setSubmitSuccess] = useState(false);

    useEffect(() => {
        if (loading) return;
        if (!bannedUser) {
            router.replace("/banned-login");
            return;
        }

        const fetchAppeals = async () => {
            setAppealsLoading(true);
            try {
                const res = await fetch("/api/users/me/unban-request", {
                    credentials: "include",
                });
                if (res.status === 401 || res.status === 403) {
                    await signOut();
                    router.replace("/banned-login");
                    return;
                }
                if (res.ok) {
                    setAppeals(await res.json());
                }
            } finally {
                setAppealsLoading(false);
            }
        };

        fetchAppeals();
    }, [loading, bannedUser]);

    async function handleSubmitAppeal() {
        setSubmitError("");
        setSubmitSuccess(false);
        if (!appealReason.trim()) {
            setSubmitError("Please explain why your ban should be lifted.");
            return;
        }
        setSubmitLoading(true);
        try {
            const res = await fetch("/api/users/me/unban-request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ reason: appealReason.trim() }),
            });
            const data = await res.json();
            if (res.status === 401 || res.status === 403) {
                await signOut();
                router.replace("/banned-login");
                return;
            }
            if (!res.ok) {
                setSubmitError(data.error || "Failed to submit appeal.");
                return;
            }
            setAppeals([data, ...appeals]);
            setAppealReason("");
            setShowNewAppeal(false);
            setSubmitSuccess(true);
        } catch {
            setSubmitError("Failed to connect to server.");
        } finally {
            setSubmitLoading(false);
        }
    }

    if (loading || !bannedUser) return null;

    const hasPendingAppeal = appeals.some((a) => a.status === "PENDING");

    return (
        <main className="max-w-2xl mx-auto mt-6">
            <div className="bg-white dark:bg-gray-800 rounded border dark:border-gray-700">
                <div className="px-6 py-3 border-b dark:border-gray-700 bg-red-50 dark:bg-red-900/30 text-sm font-semibold text-red-800 dark:text-red-300">
                    Account suspended — Appeal portal
                </div>

                <div className="px-6 py-6 flex flex-col gap-6">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                        Your account is currently banned. You may review your past appeals below
                        and submit a new one if you believe the ban was issued in error.
                    </p>

                    {submitSuccess && (
                        <div className="bg-green-100 text-green-800 text-sm font-semibold px-4 py-2 rounded border border-green-300">
                            Your appeal has been submitted. An admin will review it shortly.
                        </div>
                    )}

                    {/* New appeal button / form */}
                    {!showNewAppeal ? (
                        <button
                            onClick={() => { setSubmitSuccess(false); setShowNewAppeal(true); }}
                            disabled={hasPendingAppeal}
                            title={hasPendingAppeal ? "You already have a pending appeal" : undefined}
                            className="self-start px-4 py-2 rounded text-sm font-semibold bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            New appeal request
                        </button>
                    ) : (
                        <div className="border dark:border-gray-600 rounded p-4 flex flex-col gap-3">
                            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                                New appeal request
                            </h2>
                            <textarea
                                rows={4}
                                value={appealReason}
                                onChange={(e) => setAppealReason(e.target.value)}
                                placeholder="Explain why you believe your ban should be lifted…"
                                className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-sm text-black dark:text-gray-100 dark:bg-gray-700 resize-none"
                            />
                            {submitError && (
                                <p className="text-sm text-red-600">{submitError}</p>
                            )}
                            <div className="flex gap-3">
                                <button
                                    onClick={handleSubmitAppeal}
                                    disabled={submitLoading}
                                    className="px-4 py-1 rounded text-sm font-semibold bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-50"
                                >
                                    {submitLoading ? "Submitting…" : "Submit"}
                                </button>
                                <button
                                    onClick={() => { setShowNewAppeal(false); setSubmitError(""); }}
                                    className="px-4 py-1 rounded text-sm font-semibold border border-gray-400 dark:border-gray-500 text-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Past appeals list */}
                    <div>
                        <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3">
                            Past appeal requests
                        </h2>
                        {appealsLoading ? (
                            <p className="text-sm text-gray-400">Loading…</p>
                        ) : appeals.length === 0 ? (
                            <p className="text-sm text-gray-400">
                                You have not submitted any appeals yet.
                            </p>
                        ) : (
                            <ul className="flex flex-col gap-3">
                                {appeals.map((appeal) => (
                                    <li
                                        key={appeal.id}
                                        className="border dark:border-gray-600 rounded p-4 flex flex-col gap-2"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs text-gray-400">
                                                {new Date(appeal.createdAt).toLocaleDateString(undefined, {
                                                    year: "numeric",
                                                    month: "short",
                                                    day: "numeric",
                                                })}
                                            </span>
                                            <span className={`text-xs font-semibold px-2 py-0.5 rounded border ${STATUS_STYLES[appeal.status]}`}>
                                                {appeal.status}
                                            </span>
                                        </div>
                                        <p className="text-sm text-gray-700 dark:text-gray-300">{appeal.reason}</p>
                                        {appeal.adminNote && (
                                            <div className="bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded px-3 py-2 text-xs text-gray-600 dark:text-gray-400">
                                                <span className="font-semibold">Admin note: </span>
                                                {appeal.adminNote}
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
