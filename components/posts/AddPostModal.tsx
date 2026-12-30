"use client";

import { useState } from "react";

type Props = {
    threadId?: number;
    pollId?: number;
    onClose: () => void;
    onSave: () => void;
    parentId?: number;        // optional - if present, it's a reply
    parentAuthor?: string;    // optional - shows who you're replying to
};

export default function AddPostModal({ threadId, pollId, onClose, onSave, parentId, parentAuthor }: Props) {
    const [text, setText] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSave() {
        setError("");

        if (!text.trim()) {
            setError(`${parentId ? "Reply" : "Post"} cannot be empty.`);
            return;
        }

        setSaving(true);
        try {
            const url = pollId
                ? `/api/polls/${pollId}/replies`
                : `/api/threads/${threadId}/posts`;

            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ 
                    text: text.trim(),
                    ...(parentId && { parentId }), // only include if replying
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
                    <h2 className="text-sm font-semibold text-gray-800">
                        {parentAuthor ? `Reply to ${parentAuthor}` : "Add Post"}
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
                </div>

                {/* Error */}
                {error && (
                    <div className="bg-red-100 text-red-600 text-sm px-3 py-2 rounded border border-red-300">
                        {error}
                    </div>
                )}

                {/* Text Input */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">
                        {parentId ? "Reply" : "Post"}
                    </label>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        rows={5}
                        placeholder={parentId ? "Write your reply..." : "Write your post..."}
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black resize-none"
                    />
                    <span className="text-xs text-gray-400 text-right">{text.length} characters</span>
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
                        {saving ? "Posting..." : parentId ? "Reply" : "Post"}
                    </button>
                </div>
            </div>
        </div>
    );
}