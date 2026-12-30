"use client";

import { useState } from "react";

type Props = {
    onClose: () => void;
    onSave: () => void;
};

export default function AddThreadModal({ onClose, onSave }: Props) {
    const [title, setTitle] = useState("");
    const [text, setText] = useState("");
    const [type, setType] = useState<"GENERAL" | "TEAM" | "MATCH">("GENERAL");
    const [tags, setTags] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSave() {
        setError("");

        if (!title.trim()) { setError("Title is required."); return; }
        if (!text.trim()) { setError("Post text is required."); return; }

        setSaving(true);
        try {
            const res = await fetch("/api/threads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    title: title.trim(),
                    text: text.trim(),
                    type,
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
            window.location.reload();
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
                    <h2 className="text-sm font-semibold text-gray-800">New Thread</h2>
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
                        placeholder="Thread title..."
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                </div>

                {/* Text */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Post</label>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        rows={5}
                        placeholder="Write your post..."
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black resize-none"
                    />
                    <span className="text-xs text-gray-400 text-right">{text.length} characters</span>
                </div>

                {/* Type */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Type</label>
                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value as "GENERAL" | "TEAM" | "MATCH")}
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    >
                        <option value="GENERAL">GENERAL</option>
                        <option value="TEAM">TEAM</option>
                        <option value="MATCH">MATCH</option>
                    </select>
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
                        {saving ? "Posting..." : "Create Thread"}
                    </button>
                </div>
            </div>
        </div>
    );
}