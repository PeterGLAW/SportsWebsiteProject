"use client";

import { useState } from "react";

interface AddPollModalProps {
    threadId: number;
    onClose: () => void;
    onSave: () => void;
}

export default function AddPollModal({ threadId, onClose, onSave }: AddPollModalProps) {
    const [question, setQuestion] = useState("");
    const [deadline, setDeadline] = useState("");
    const [options, setOptions] = useState(["", ""]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleOptionChange = (index: number, value: string) => {
        const updated = [...options];
        updated[index] = value;
        setOptions(updated);
    };

    const addOption = () => {
        setOptions([...options, ""]);
    };

    const removeOption = (index: number) => {
        if (options.length <= 2) return;
        setOptions(options.filter((_, i) => i !== index));
    };

    const handleSubmit = async () => {
        setError("");
        setLoading(true);

        try {
            const res = await fetch(`/api/threads/${threadId}/polls`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question, deadline, options }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error ?? "Failed to create poll");
                return;
            }

            onSave();
        } catch (err) {
            console.error(err);
            setError("Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
            <div className="bg-white rounded border p-6 w-full max-w-md space-y-4">
                <div className="text-sm font-semibold text-gray-700">Add Poll</div>

                {error && (
                    <div className="text-red-500 text-xs">{error}</div>
                )}

                {/* Question */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-500">Question</label>
                    <input
                        type="text"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black"
                        placeholder="Enter poll question"
                    />
                </div>

                {/* Deadline */}
                <div className="space-y-1">
                    <label className="text-xs font-semibold text-gray-500">Deadline</label>
                    <input
                        type="datetime-local"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                </div>

                {/* Options */}
                <div className="space-y-2">
                    <label className="text-xs font-semibold text-gray-500">Options (min. 2)</label>
                    {options.map((opt, index) => (
                        <div key={index} className="flex gap-2 items-center">
                            <input
                                type="text"
                                value={opt}
                                onChange={(e) => handleOptionChange(index, e.target.value)}
                                className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm text-black"
                                placeholder={`Option ${index + 1}`}
                            />
                            <button
                                onClick={() => removeOption(index)}
                                disabled={options.length <= 2}
                                className="text-red-400 text-xs font-semibold hover:text-red-600 disabled:opacity-30"
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                    <button
                        onClick={addOption}
                        className="text-xs font-semibold text-blue-500 hover:text-blue-700"
                    >
                        + Add Option
                    </button>
                </div>

                {/* Actions */}
                <div className="flex gap-2 justify-end">
                    <button
                        onClick={onClose}
                        className="bg-gray-200 text-gray-700 text-xs font-semibold px-2 py-0.5 rounded hover:bg-gray-300"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600 disabled:opacity-50"
                    >
                        {loading ? "Creating..." : "Create Poll"}
                    </button>
                </div>
            </div>
        </div>
    );
}