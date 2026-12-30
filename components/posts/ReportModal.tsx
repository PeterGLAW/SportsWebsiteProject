"use client";

import { useState } from "react";

const REASONS = ["TOXICITY", "INAPPROPRIATE", "SPAM", "COPYRIGHT", "OTHER"] as const;
type ReportReason = (typeof REASONS)[number];

type ReportModalProps = {
    threadId: number;
    postId?: number;
    onClose: () => void;
};

export default function ReportModal({ threadId, postId, onClose }: ReportModalProps) {
    const [reason, setReason] = useState<ReportReason>("TOXICITY");
    const [explanation, setExplanation] = useState("");
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async () => {
        setError("");
        setLoading(true);
        try {
            const url = postId
                ? `/api/threads/${threadId}/posts/${postId}/reports`
                : `/api/threads/${threadId}/reports`;

            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reason, explanation: explanation || undefined }),
            });

            if (!res.ok) {
                const data = await res.json();
                setError(data.error || "Failed to submit report");
                return;
            }

            setSubmitted(true);
        } catch {
            setError("Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
            <div className="bg-white rounded shadow-lg p-6 w-full max-w-md">
                <h2 className="text-lg font-semibold text-gray-800 mb-4">
                    Report {postId ? "Post" : "Thread"}
                </h2>

                {submitted ? (
                    <div className="text-green-600 font-medium mb-4">
                        Report submitted successfully.
                    </div>
                ) : (
                    <>
                        <div className="mb-4">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">
                                Reason
                            </label>
                            <select
                                value={reason}
                                onChange={(e) => setReason(e.target.value as ReportReason)}
                                className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black"
                            >
                                {REASONS.map((r) => (
                                    <option key={r} value={r}>{r}</option>
                                ))}
                            </select>
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-semibold text-gray-600 mb-1">
                                Explanation{" "}
                                <span className="text-gray-400 font-normal">(optional)</span>
                            </label>
                            <textarea
                                value={explanation}
                                onChange={(e) => setExplanation(e.target.value)}
                                rows={3}
                                maxLength={500}
                                className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black resize-none"
                                placeholder="Describe the issue..."
                            />
                            <div className="text-xs text-gray-400 text-right">
                                {explanation.length}/500
                            </div>
                        </div>

                        {error && (
                            <div className="text-red-500 text-sm mb-3">{error}</div>
                        )}
                    </>
                )}

                <div className="flex justify-end gap-2">
                    <button
                        onClick={onClose}
                        className="bg-gray-300 text-gray-700 text-xs font-semibold px-3 py-1 rounded hover:bg-gray-400"
                    >
                        {submitted ? "Close" : "Cancel"}
                    </button>
                    {!submitted && (
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className="bg-red-500 text-white text-xs font-semibold px-3 py-1 rounded hover:bg-red-600 disabled:opacity-50"
                        >
                            {loading ? "Submitting..." : "Submit Report"}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
