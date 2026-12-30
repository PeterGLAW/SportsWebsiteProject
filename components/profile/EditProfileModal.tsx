"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

type Team = {
    id: number;
    name: string;
    tla: string | null;
    crestUrl: string | null;
};

type Props = {
    currentUsername: string;
    currentAvatarUrl: string | null;
    currentFavoriteTeamId: number | null;
    onClose: () => void;
    onSave: (updated: { username: string; avatarUrl: string | null; favoriteTeam: any }) => void;
};

export default function EditProfileModal({ currentUsername, currentAvatarUrl, currentFavoriteTeamId, onClose, onSave }: Props) {
    const [username, setUsername] = useState(currentUsername);
    const [avatarUrl, setAvatarUrl] = useState(currentAvatarUrl ?? "");
    const [favoriteTeamId, setFavoriteTeamId] = useState<number | null>(currentFavoriteTeamId);
    const [teams, setTeams] = useState<Team[]>([]);
    const [loadingTeams, setLoadingTeams] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const { refresh } = useAuth();

    useEffect(() => {
        async function fetchTeams() {
            try {
                const res = await fetch("/api/teams");
                const data = await res.json();
                setTeams(data);
            } catch {
                setError("Failed to load teams.");
            } finally {
                setLoadingTeams(false);
            }
        }
        fetchTeams();
    }, []);

    async function handleSave() {
        setError("");

        if (!username.trim()) {
            setError("Username cannot be empty.");
            return;
        }

        setSaving(true);
        try {
            const res = await fetch("/api/users/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    username: username.trim(),
                    ...(avatarUrl !== "" && { avatarUrl }),
                    ...(favoriteTeamId !== null && { favoriteTeamId: Number(favoriteTeamId) }),
                }),
            });

            const data = await res.json();

            if (!res.ok) {
                setError(data.error || "Something went wrong.");
                return;
            }

            await refresh();

            onSave({
                username: data.username,
                avatarUrl: data.avatarUrl,
                favoriteTeam: data.favoriteTeam,
            });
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
                    <h2 className="text-sm font-semibold text-gray-800">Edit Profile</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
                </div>

                {/* Error */}
                {error && (
                    <div className="bg-red-100 text-red-600 text-sm px-3 py-2 rounded border border-red-300">
                        {error}
                    </div>
                )}

                {/* Username */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Username</label>
                    <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                </div>

                {/* Avatar URL */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Avatar URL</label>
                    <input
                        type="text"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="https://..."
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                    />
                    {avatarUrl && (
                        <img src={avatarUrl} alt="preview" className="w-12 h-12 rounded-full object-cover border mt-1" />
                    )}
                </div>

                {/* Favourite Team */}
                <div className="flex flex-col gap-1">
                    <label className="text-sm font-semibold text-gray-600">Favourite Team</label>
                    {loadingTeams ? (
                        <p className="text-sm text-gray-400">Loading teams...</p>
                    ) : (
                        <select
                            value={favoriteTeamId ?? ""}
                            onChange={(e) => setFavoriteTeamId(e.target.value ? Number(e.target.value) : null)}
                            className="border border-gray-300 rounded px-2 py-1 text-sm text-black"
                        >
                            <option value="">No favourite team</option>
                            {teams.map((team) => (
                                <option key={team.id} value={team.id}>
                                    {team.name} {team.tla ? `(${team.tla})` : ""}
                                </option>
                            ))}
                        </select>
                    )}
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