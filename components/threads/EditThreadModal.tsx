"use client";

import { useState } from "react";

type Props = {
    threadId: number;
    currentTitle: string;
    currentTags: string[];
    onClose: () => void;
    onSave: () => void;
};

export default function EditThreadModal({ threadId, currentTitle, currentTags, onClose, onSave }: Props) {
    const [title, setTitle] = useState(currentTitle);
    const [tags, setTags] = useState(currentTags.join(", "));
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSave() {
        setError("");

        if (!title.trim() && !tags.trim()) {
            setError("Nothing to update.");
            return;
        }

        setSaving(true);
        try {
            const res = await fetch(`/api/threads/${threadId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    title: title.trim(),
                    tags: tags ? tags.split(",").map(t => t.trim()).filter(Boolean) : [],
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error || "Something went wrong.");
                return;
            }

            onSave();
            onClose();
        } catch {
            setError("Failed to connect to server.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fixed inset-0 backdrop-blur-sm bg-white/10 flex items-center justify-center z-50">
            <div className="bg-white rounded border w-full max-w-md p-6 flex flex-col gap-4">
                {/* Header */}
                <div className="flex items-center justify-between border-b pb-3">
                    <h2 className="text-sm font-semibold text-gray-800">Edit Thread</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
                </div>

                {/* Error */}
                {error && (
                    <div className="bg-red-100 text-red-600 text-sm px-3 py-2 rounded border border-red-300">
                        {error}
                    </div>
                )}

                {/* Title */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Title</label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                </div>

                {/* Tags */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Tags</label>
                    <input
                        type="text"
                        value={tags}
                        onChange={(e) => setTags(e.target.value)}
                        placeholder="tag1, tag2, tag3..."
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                    <span className="text-xs text-gray-400">Comma separated</span>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 border-t pt-3">
                    <button
                        onClick={onClose}
                        className="px-3 py-1 text-sm border rounded text-gray-600 hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="px-3 py-1 text-sm bg-orange-500 text-white rounded hover:bg-orange-600 disabled:opacity-60"
                    >
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </div>
        </div>
    );
}