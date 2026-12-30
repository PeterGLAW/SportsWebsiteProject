"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

type UnbanAppeal = {
    id: number;
    reason: string;
    status: "PENDING" | "APPROVED" | "DISMISSED";
    adminNote: string | null;
    createdAt: string;
    updatedAt: string;
    user: {
        id: number;
        username: string;
        email: string;
        status: string;
    };
};

const STATUS_OPTIONS = ["PENDING", "APPROVED", "DISMISSED"] as const;
type StatusFilter = (typeof STATUS_OPTIONS)[number];

export default function AdminUnbanAppeals() {
    const router = useRouter();
    const { user, loading: authLoading } = useAuth();

    const [appeals, setAppeals] = useState<UnbanAppeal[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("PENDING");
    const [expanded, setExpanded] = useState<number | null>(null);

    // adminNote input per appeal id
    const [noteMap, setNoteMap] = useState<Record<number, string>>({});
    // action loading/error per appeal id
    const [actionLoading, setActionLoading] = useState<Record<number, boolean>>({});
    const [actionError, setActionError] = useState<Record<number, string | null>>({});

    useEffect(() => {
        if (authLoading) return;
        if (!user || user.role !== "ADMIN") {
            router.replace("/dashboard");
        }
    }, [user, authLoading, router]);

    useEffect(() => {
        if (authLoading || !user || user.role !== "ADMIN") return;

        const fetchAppeals = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetch(`/api/admin/unban-requests?status=${statusFilter}`);
                if (res.status === 401 || res.status === 403) {
                    router.replace("/dashboard");
                    return;
                }
                if (!res.ok) {
                    setError("Failed to load unban appeals. Please try again.");
                    return;
                }
                const data: UnbanAppeal[] = await res.json();
                setAppeals(data);
            } catch {
                setError("Failed to load unban appeals. Please try again.");
            } finally {
                setLoading(false);
            }
        };

        fetchAppeals();
    }, [user, authLoading, router, statusFilter]);

    async function handleAction(appeal: UnbanAppeal, action: "approve" | "dismiss") {
        setActionLoading((prev) => ({ ...prev, [appeal.id]: true }));
        setActionError((prev) => ({ ...prev, [appeal.id]: null }));

        try {
            const res = await fetch(`/api/admin/unban-requests/${appeal.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action,
                    adminNote: noteMap[appeal.id]?.trim() || undefined,
                }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error ?? `Failed to ${action} appeal`);
            }

            // Re-fetch the full list so server-side side effects (e.g. the
            // auto-dismiss of sibling PENDING appeals on approve) are reflected.
            const updated = await fetch(`/api/admin/unban-requests?status=${statusFilter}`);
            if (updated.ok) {
                setAppeals(await updated.json());
            }
            setExpanded(null);
        } catch (err: any) {
            setActionError((prev) => ({ ...prev, [appeal.id]: err.message }));
        } finally {
            setActionLoading((prev) => ({ ...prev, [appeal.id]: false }));
        }
    }

    if (authLoading) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border p-6 text-sm text-gray-500">
                    Checking permissions...
                </div>
            </main>
        );
    }

    if (loading) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border p-6 text-sm text-gray-500">
                    Loading unban appeals...
                </div>
            </main>
        );
    }

    if (error) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border p-6 text-sm text-red-500">
                    {error}
                </div>
            </main>
        );
    }

    return (
        <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">

                {/* Header */}
                <div className="flex items-center justify-between px-6 py-3 border-b bg-gray-100">
                    <div className="text-sm font-semibold text-gray-800">
                        Admin — Unban Appeals ({appeals.length} {statusFilter.toLowerCase()})
                    </div>
                    <div className="flex items-center gap-2">
                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setExpanded(null);
                                setStatusFilter(e.target.value as StatusFilter);
                            }}
                            className="border rounded px-2 py-1 text-sm text-black"
                        >
                            {STATUS_OPTIONS.map((s) => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {appeals.length === 0 && (
                    <div className="px-6 py-4 text-sm text-gray-500">
                        No {statusFilter.toLowerCase()} unban appeals.
                    </div>
                )}

                {appeals.map((appeal) => {
                    const isOpen = expanded === appeal.id;

                    return (
                        <div key={appeal.id} className="border-b">
                            {/* Row */}
                            <div className="flex items-center justify-between px-6 py-4 hover:bg-gray-50">
                                <div className="flex items-start gap-3">
                                    <span className="text-gray-400 text-lg">⚑</span>
                                    <div>
                                        <div className="font-medium text-gray-800">
                                            @{appeal.user.username}
                                        </div>
                                        <div className="text-sm text-gray-500">
                                            {appeal.user.email} • Submitted{" "}
                                            {new Date(appeal.createdAt).toLocaleDateString()}
                                        </div>
                                        {appeal.adminNote && (
                                            <div className="text-xs text-gray-400 mt-0.5">
                                                Admin note: {appeal.adminNote}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="text-sm text-gray-500 text-right">
                                    <div className={`text-xs font-semibold mb-1 ${
                                        appeal.status === "PENDING"
                                            ? "text-yellow-600"
                                            : appeal.status === "APPROVED"
                                            ? "text-green-600"
                                            : "text-red-500"
                                    }`}>
                                        {appeal.status}
                                    </div>
                                    <button
                                        onClick={() => setExpanded(isOpen ? null : appeal.id)}
                                        className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600"
                                    >
                                        {isOpen ? "Hide" : "View"}
                                    </button>
                                </div>
                            </div>

                            {/* Expanded detail */}
                            {isOpen && (
                                <div className="px-6 pb-4 bg-gray-50 space-y-3">

                                    {/* Appeal reason */}
                                    <div className="border rounded bg-white p-3 text-sm text-gray-700">
                                        <div className="font-semibold text-gray-800 mb-1">Appeal Reason</div>
                                        <p>{appeal.reason}</p>
                                    </div>

                                    {/* Existing admin note (resolved appeals) */}
                                    {appeal.adminNote && (
                                        <div className="border rounded bg-white p-3 text-sm text-gray-700">
                                            <div className="font-semibold text-gray-800 mb-1">Admin Note</div>
                                            <p>{appeal.adminNote}</p>
                                        </div>
                                    )}

                                    {/* Actions — only available for PENDING appeals */}
                                    {appeal.status === "PENDING" && (
                                        <div className="space-y-2">
                                            <textarea
                                                value={noteMap[appeal.id] ?? ""}
                                                onChange={(e) =>
                                                    setNoteMap((prev) => ({
                                                        ...prev,
                                                        [appeal.id]: e.target.value,
                                                    }))
                                                }
                                                placeholder="Optional admin note (sent to user)..."
                                                rows={2}
                                                className="w-full border rounded px-3 py-2 text-sm text-gray-700 resize-none"
                                            />
                                            <div className="flex gap-2 items-center">
                                                <button
                                                    onClick={() => handleAction(appeal, "dismiss")}
                                                    disabled={actionLoading[appeal.id]}
                                                    className="bg-red-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-700 disabled:opacity-50"
                                                >
                                                    {actionLoading[appeal.id] ? "..." : "Dismiss"}
                                                </button>
                                                <button
                                                    onClick={() => handleAction(appeal, "approve")}
                                                    disabled={actionLoading[appeal.id]}
                                                    className="bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-green-700 disabled:opacity-50"
                                                >
                                                    {actionLoading[appeal.id] ? "..." : "Approve"}
                                                </button>
                                                {actionError[appeal.id] && (
                                                    <span className="text-red-500 text-xs">
                                                        {actionError[appeal.id]}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </main>
    );
}
