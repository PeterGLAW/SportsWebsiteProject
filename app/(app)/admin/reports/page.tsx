"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

type Verdict = {
    id: number;
    toxicity: string | null;
    reason: string | null;
};

type ReportContent = {
    id: number;
    text: string;
    title?: string;
    author: string;
};

type Report = {
    id: number;
    reason?: string;
    reportedBy: { username: string };
};

type QueueItem = {
    targetType: "POST" | "THREAD";
    targetId: number;
    reportCount: number;
    reports: Report[];
    verdict: Verdict | null;
    toxicityRank: number;
    content: ReportContent;
};

type VerdictResponse = {
    aiVerdict: "APPROPRIATE" | "UNSURE" | "INAPPROPRIATE";
    explanation: string;
    toxicity: string;
    score: number;
    contentIsHidden: boolean;
};

export default function AdminReports() {
    const router = useRouter();
    const { user, loading: authLoading } = useAuth();

    const [queue, setQueue] = useState<QueueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [filterType, setFilterType] = useState("");
    const [error, setError] = useState<string | null>(null);

    // Stores live verdict result and loading state per report id
    const [verdictMap, setVerdictMap] = useState<Record<number, VerdictResponse | null>>({});
    const [verdictLoading, setVerdictLoading] = useState<Record<number, boolean>>({});
    const [verdictError, setVerdictError] = useState<Record<number, string | null>>({});

    // Loading and error state for dismiss/approve actions, keyed by "TYPE-targetId"
    const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
    const [actionError, setActionError] = useState<Record<string, string | null>>({});

    useEffect(() => {
        if (authLoading) return;
        if (!user || user.role !== "ADMIN") {
            router.replace("/dashboard");
            return;
        }

        const fetchReports = async () => {
            try {
                const res = await fetch("/api/admin/reports");
                if (res.status === 401 || res.status === 403) {
                    router.replace("/dashboard");
                    return;
                }
                if (!res.ok) {
                    setError("Failed to load reports. Please try again.");
                    return;
                }
                const data: QueueItem[] = await res.json();
                setQueue(data);

                // Pre-populate verdictMap with any verdicts already in the DB
                const preloaded: Record<number, VerdictResponse | null> = {};
                for (const item of data) {
                    for (const report of item.reports) {
                        preloaded[report.id] = null;
                    }
                    // If the queue item already has a verdict, attach it to the first report
                    if (item.verdict && item.reports[0]) {
                        preloaded[item.reports[0].id] = {
                            aiVerdict: "UNSURE", // fallback — real value comes from on-demand call
                            explanation: item.verdict.reason ?? "",
                            toxicity: item.verdict.toxicity ?? "",
                            score: 0,
                            contentIsHidden: false,
                        };
                    }
                }
                setVerdictMap(preloaded);
            } catch (err) {
                console.error("Error fetching reports:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchReports();
    }, [user, authLoading, router]);

    async function handleAction(item: QueueItem, action: "dismiss" | "approve") {
        const key = `${item.targetType}-${item.targetId}`;
        setActionLoading((prev) => ({ ...prev, [key]: true }));
        setActionError((prev) => ({ ...prev, [key]: null }));

        try {
            // Act on every report in the group so they all leave PENDING state
            await Promise.all(
                item.reports.map((r) =>
                    fetch(`/api/admin/reports/${r.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action }),
                    }).then(async (res) => {
                        if (!res.ok) {
                            const err = await res.json();
                            throw new Error(err.error ?? `Failed to ${action} report ${r.id}`);
                        }
                    })
                )
            );

            // Remove the resolved item from the queue
            setQueue((prev) => prev.filter((q) => `${q.targetType}-${q.targetId}` !== key));
            setExpanded(null);
        } catch (err: any) {
            setActionError((prev) => ({ ...prev, [key]: err.message }));
        } finally {
            setActionLoading((prev) => ({ ...prev, [key]: false }));
        }
    }

    async function handleGetVerdict(reportId: number) {
        setVerdictLoading((prev) => ({ ...prev, [reportId]: true }));
        setVerdictError((prev) => ({ ...prev, [reportId]: null }));

        try {
            const res = await fetch(`/api/admin/reports/${reportId}/verdict`, {
                method: "POST",
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error ?? "Failed to get verdict");
            }
            const data: VerdictResponse = await res.json();
            setVerdictMap((prev) => ({ ...prev, [reportId]: data }));
        } catch (err: any) {
            setVerdictError((prev) => ({ ...prev, [reportId]: err.message }));
        } finally {
            setVerdictLoading((prev) => ({ ...prev, [reportId]: false }));
        }
    }

    const filtered = queue.filter((item) => {
        if (filterType && item.targetType !== filterType) return false;
        return true;
    });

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
                    Loading reports...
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
                        Admin — Report Queue ({queue.length} pending)
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setFilterType("")}
                            className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600"
                        >
                            Clear Filter
                        </button>
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="border rounded px-2 py-1 text-sm text-black"
                        >
                            <option value="">All Types</option>
                            <option value="POST">POST</option>
                            <option value="THREAD">THREAD</option>
                        </select>
                    </div>
                </div>

                {filtered.length === 0 && (
                    <div className="px-6 py-4 text-sm text-gray-500">
                        No pending reports.
                    </div>
                )}

                {filtered.map((item) => {
                    const key = `${item.targetType}-${item.targetId}`;
                    const isOpen = expanded === key;
                    // Each item uses its first report's id for the verdict call
                    const firstReportId = item.reports[0]?.id;

                    return (
                        <div key={key} className="border-b">
                            {/* Row */}
                            <div className="flex items-center justify-between px-6 py-4 hover:bg-gray-50">
                                <div className="flex items-start gap-3">
                                    <span className="text-gray-400 text-lg">⚑</span>
                                    <div>
                                        <div className="font-medium text-gray-800">
                                            {item.content.title ?? item.content.text?.slice(0, 80) + "..."}
                                        </div>
                                        <div className="text-sm text-gray-500">
                                            {item.targetType} • By: {item.content.author}
                                        </div>
                                        {item.verdict?.toxicity && (
                                            <div className="text-sm text-gray-500">
                                                Toxicity: {item.verdict.toxicity}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="text-sm text-gray-500 text-right">
                                    <div>{item.reportCount} report{item.reportCount !== 1 ? "s" : ""}</div>
                                    <button
                                        onClick={() => setExpanded(isOpen ? null : key)}
                                        className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600 mt-1"
                                    >
                                        {isOpen ? "Hide" : "View"}
                                    </button>
                                </div>
                            </div>

                            {/* Expanded detail */}
                            {isOpen && (
                                <div className="px-6 pb-4 bg-gray-50 space-y-3">

                                    {/* Full content */}
                                    <div className="border rounded bg-white p-3 text-sm text-gray-700">
                                        {item.content.title && (
                                            <div className="font-semibold mb-1">{item.content.title}</div>
                                        )}
                                        <p>{item.content.text || "No text content."}</p>
                                    </div>

                                    {/* Who reported */}
                                    <div className="text-sm text-gray-600">
                                        <div className="font-semibold text-gray-800 mb-1">Reports:</div>
                                        {item.reports.map((r) => (
                                            <div key={r.id} className="flex gap-2">
                                                <span className="font-medium">@{r.reportedBy.username}:</span>
                                                <span>{r.reason ?? "No reason given"}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* AI Verdict section */}
                                    {firstReportId && (
                                        <div className="border rounded bg-white p-3 text-sm text-gray-700 space-y-2">
                                            <div className="font-semibold text-gray-800">AI Verdict</div>

                                            {/* Show existing DB verdict if no live result yet */}
                                            {!verdictMap[firstReportId] && item.verdict && (
                                                <div className="text-gray-600">
                                                    <div>Toxicity: <span className="font-medium">{item.verdict.toxicity}</span></div>
                                                    <div>{item.verdict.reason}</div>
                                                </div>
                                            )}

                                            {/* Live verdict result */}
                                            {verdictMap[firstReportId] && (
                                                <div className="space-y-1">
                                                    <div className="flex gap-4">
                                                        <span>
                                                            Verdict:{" "}
                                                            <span className="font-semibold">
                                                                {verdictMap[firstReportId]!.aiVerdict}
                                                            </span>
                                                        </span>
                                                        <span>
                                                            Toxicity:{" "}
                                                            <span className="font-semibold">
                                                                {verdictMap[firstReportId]!.toxicity}
                                                            </span>
                                                        </span>
                                                        <span>
                                                            Score:{" "}
                                                            <span className="font-semibold">
                                                                {verdictMap[firstReportId]!.score.toFixed(3)}
                                                            </span>
                                                        </span>
                                                    </div>
                                                    <div className="text-gray-600">
                                                        {verdictMap[firstReportId]!.explanation}
                                                    </div>
                                                    {verdictMap[firstReportId]!.contentIsHidden && (
                                                        <div className="text-xs text-gray-400">Content is currently hidden</div>
                                                    )}
                                                </div>
                                            )}

                                            {/* Error */}
                                            {verdictError[firstReportId] && (
                                                <div className="text-red-500 text-xs">
                                                    {verdictError[firstReportId]}
                                                </div>
                                            )}

                                            {/* Get / Refresh verdict button */}
                                            <button
                                                onClick={() => handleGetVerdict(firstReportId)}
                                                disabled={verdictLoading[firstReportId]}
                                                className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600 disabled:opacity-50"
                                            >
                                                {verdictLoading[firstReportId]
                                                    ? "Analyzing..."
                                                    : verdictMap[firstReportId]
                                                    ? "Refresh AI Verdict"
                                                    : "Get AI Verdict"}
                                            </button>
                                        </div>
                                    )}

                                    {/* Actions */}
                                    <div className="flex gap-2 items-center">
                                        <button
                                            onClick={() => handleAction(item, "dismiss")}
                                            disabled={actionLoading[key]}
                                            className="bg-red-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            {actionLoading[key] ? "..." : "Dismiss Report"}
                                        </button>
                                        <button
                                            onClick={() => handleAction(item, "approve")}
                                            disabled={actionLoading[key]}
                                            className="bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-700 disabled:opacity-50"
                                        >
                                            {actionLoading[key] ? "..." : "Approve Reports"}
                                        </button>
                                        {actionError[key] && (
                                            <span className="text-red-500 text-xs">{actionError[key]}</span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </main>
    );
}