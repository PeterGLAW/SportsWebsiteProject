"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import EditProfileModal from "@/components/profile/EditProfileModal";
import ActivityChart from "@/components/profile/ActivityChart";

type FavoriteTeam = {
    id: number;
    name: string;
    tla: string | null;
    crestUrl: string | null;
};

type Profile = {
    id: number;
    username: string;
    avatarUrl: string | null;
    createdAt: string;
    status: "ACTIVE" | "BANNED";
    favoriteTeam: FavoriteTeam | null;
    _count: {
        followers: number;
        following: number;
    };
    threads: { id: number; title: string; createdAt: string }[];
    posts: { id: number; text: string; createdAt: string; threadId: number | null }[];
};

export default function ProfilePage() {
    const pathname = usePathname();
    const username = pathname.split("/")[2]; // /profile/[username]

    const [profile, setProfile] = useState<Profile | null>(null);
    const [isFollowing, setIsFollowing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showActivity, setShowActivity] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [showBanModal, setShowBanModal] = useState(false);
    const [banLoading, setBanLoading] = useState(false);
    const [banError, setBanError] = useState<string | null>(null);
    const router = useRouter()
    const { refresh } = useAuth()

    // Read current user from the HttpOnly cookie via a server-side route
    const { user } = useAuth();

    useEffect(() => setMounted(true), []);

    // Fetch the profile data
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const res = await fetch(`/api/users/${username}`);
                const data = await res.json();
                if (!res.ok) {
                    setError(data.error || "User not found");
                    setLoading(false);
                    return;
                }
                setProfile(data);
            } catch {
                setError("Failed to load profile");
            }
            setLoading(false);
        };
        fetchProfile();
    }, [username]);

    // Check if the current user already follows this profile
    useEffect(() => {
        if (!profile || !user || user.userId === profile.id) return;

        const checkFollow = async () => {
            try {
                // Cookie is sent automatically — no Authorization header needed
                const res = await fetch(`/api/users/by-id/${profile.id}/follow`);
                if (res.ok) {
                    const data = await res.json();
                    setIsFollowing(data.following);
                }
            } catch {}
        };
        checkFollow();
    }, [profile, user?.userId]);

    const handleBanUnban = async () => {
        if (!profile) return;
        setBanLoading(true);
        setBanError(null);
        const action = profile.status === "BANNED" ? "unban" : "ban";
        try {
            const res = await fetch(`/api/admin/users/${profile.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            const data = await res.json();
            if (!res.ok) {
                setBanError(data.error || "Action failed");
            } else {
                setProfile({ ...profile, status: data.status });
                setShowBanModal(false);
            }
        } catch {
            setBanError("Request failed");
        }
        setBanLoading(false);
    };

    const handleFollow = async () => {
        if (!profile) return;

        if (isFollowing) {
            // Cookie is sent automatically — no Authorization header needed
            const res = await fetch(`/api/users/by-id/${profile.id}/follow`, {
                method: "DELETE",
            });
            if (res.ok) {
                setIsFollowing(false);
                setProfile({
                    ...profile,
                    _count: { ...profile._count, followers: profile._count.followers - 1 },
                });
            }
        } else {
            const res = await fetch(`/api/users/by-id/${profile.id}/follow`, {
                method: "POST",
            });
            //If not a user, goes to the login page
            if (!res.ok){
                router.push("/login");
            }
            if (res.ok) {
                setIsFollowing(true);
                setProfile({
                    ...profile,
                    _count: { ...profile._count, followers: profile._count.followers + 1 },
                });
            }
        }
    };

    if (loading) {
        return <main className="max-w-2xl mx-auto mt-10 p-4 text-gray-500">Loading...</main>;
    }

    if (error) {
        return <main className="max-w-2xl mx-auto mt-10 p-4 text-red-500">{error}</main>;
    }

    if (!profile) return null;

    const isOwnProfile = user?.userId === profile.id;
    const isLoggedIn = user?.userId !== null;

    return (
        <main className="max-w-2xl mx-auto mt-10 p-4">
            <div className="bg-white rounded border p-6">

                {/* Avatar + Username + Follow button */}
                <div className="flex items-center gap-4">
                    {profile.avatarUrl ? (
                        <img
                            src={profile.avatarUrl}
                            alt={profile.username}
                            className="w-20 h-20 rounded-full object-cover border"
                        />
                    ) : (
                        <div className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center text-2xl font-bold text-gray-500">
                            {profile.username[0].toUpperCase()}
                        </div>
                    )}

                    <div className="flex-1">
                        <h1 className="text-xl font-bold text-gray-800">{profile.username}</h1>
                        <p className="text-sm text-gray-400">
                            Member since {new Date(profile.createdAt).toLocaleDateString()}
                        </p>
                    </div>

                    {/* Only logged-in users who don't own the profile see the Follow button */}
                    {isLoggedIn && !isOwnProfile && (
                        <button
                            onClick={handleFollow}
                            className={`px-4 py-1 rounded text-sm font-medium ${
                                isFollowing
                                    ? "border border-gray-400 text-gray-700"
                                    : "bg-orange-500 text-white"
                            }`}
                        >
                            {isFollowing ? "Unfollow" : "Follow"}
                        </button>
                    )}
                    {/* Admins see the Ban/Unban button on other users' profiles */}
                    {user?.role === "ADMIN" && !isOwnProfile && (
                        <button
                            onClick={() => { setBanError(null); setShowBanModal(true); }}
                            className={`px-4 py-1 rounded text-sm font-medium text-white ${
                                profile.status === "BANNED" ? "bg-green-600" : "bg-red-600"
                            }`}
                        >
                            {profile.status === "BANNED" ? "Unban" : "Ban"}
                        </button>
                    )}
                    {mounted && isOwnProfile && (
                        <button
                            onClick={() => setShowEditModal(true)}
                            className="px-4 py-1 rounded text-sm font-medium border border-gray-400 text-gray-700"
                        >
                            Edit Profile
                        </button>
                    )}
                </div>

                {/* Follower / Following counts */}
                <div className="flex gap-8 mt-4 text-sm text-gray-600 dark:text-gray-400">
                    <Link
                    href={`/profile/${profile.username}/followers`}
                    className="text-gray-600 dark:text-gray-400 hover:text-blue-500">
                        <strong>{profile._count.followers}</strong> Followers
                    </Link>
                    <Link
                    href={`/profile/${profile.username}/following`}
                    className="text-gray-600 dark:text-gray-400 hover:text-blue-500">
                        <strong>{profile._count.following}</strong> Following
                    </Link>
                </div>

                {/* Activity chart toggle */}
                <div className="mt-4">
                    <button
                        onClick={() => setShowActivity((v) => !v)}
                        className="px-4 py-1 rounded text-sm font-medium border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                        {showActivity ? "Hide Activity" : "Show Activity"}
                    </button>
                    {showActivity && (
                        <div className="mt-3">
                            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-1">
                                Activity (last 30 days)
                            </h2>
                            <ActivityChart username={profile.username} />
                        </div>
                    )}
                </div>

                {/* Favourite Team */}
                {profile.favoriteTeam && (
                    <div className="mt-4 flex items-center gap-2 text-sm">
                        <span className="text-gray-500">Favourite Team:</span>
                        {profile.favoriteTeam.crestUrl && (
                            <img
                                src={profile.favoriteTeam.crestUrl}
                                alt={profile.favoriteTeam.name}
                                className="w-6 h-6 object-contain"
                            />
                        )}
                        <span className="font-medium">{profile.favoriteTeam.name}</span>
                        {profile.favoriteTeam.tla && (
                            <span className="text-gray-400">({profile.favoriteTeam.tla})</span>
                        )}
                    </div>
                )}

                {/* Recent Threads */}
                {profile.threads.length > 0 && (
                    <div className="mt-6">
                        <h2 className="text-sm font-semibold text-gray-500 mb-2">Recent Threads</h2>
                        <ul className="space-y-1">
                            {profile.threads.map((thread) => (
                                <li key={thread.id} className="flex items-center gap-2">
                                    <Link
                                        href={`/discussions/${thread.id}`}
                                        className="text-sm text-blue-500 hover:underline"
                                    >
                                        {thread.title}
                                    </Link>
                                    <span className="text-xs text-gray-400">
                                        {new Date(thread.createdAt).toLocaleDateString()}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* Recent Posts */}
                {profile.posts.length > 0 && (
                    <div className="mt-6">
                        <h2 className="text-sm font-semibold text-gray-500 mb-2">Recent Posts</h2>
                        <ul className="space-y-2">
                            {profile.posts.map((post) => (
                                <li
                                    key={post.id}
                                    className="border-l-2 border-gray-200 pl-3"
                                >
                                    <p className="text-sm text-gray-700">{post.text}</p>
                                    <span className="text-xs text-gray-400">
                                        {new Date(post.createdAt).toLocaleDateString()}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            {/* Ban/Unban confirmation modal */}
            {showBanModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="bg-white rounded border p-6 w-full max-w-sm shadow-lg">
                        <h2 className="text-lg font-semibold text-gray-800 mb-2">
                            {profile.status === "BANNED" ? "Unban user?" : "Ban user?"}
                        </h2>
                        <p className="text-sm text-gray-600 mb-4">
                            {profile.status === "BANNED"
                                ? `Are you sure you want to unban @${profile.username}?`
                                : `Are you sure you want to ban @${profile.username}? This will prevent them from accessing the platform.`}
                        </p>
                        {banError && (
                            <p className="text-sm text-red-500 mb-3">{banError}</p>
                        )}
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowBanModal(false)}
                                disabled={banLoading}
                                className="px-4 py-1 rounded text-sm font-medium border border-gray-400 text-gray-700"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleBanUnban}
                                disabled={banLoading}
                                className={`px-4 py-1 rounded text-sm font-medium text-white ${
                                    profile.status === "BANNED" ? "bg-green-600" : "bg-red-600"
                                }`}
                            >
                                {banLoading
                                    ? "Processing..."
                                    : profile.status === "BANNED" ? "Unban" : "Ban"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {mounted && showEditModal && (
                <EditProfileModal
                    currentUsername={profile.username}
                    currentAvatarUrl={profile.avatarUrl}
                    currentFavoriteTeamId={profile.favoriteTeam?.id ?? null}
                    onClose={() => setShowEditModal(false)}
                    onSave={async (updated) => {
                        const newProfile = { ...profile, ...updated };
                        setProfile(newProfile);

                        await refresh();

                        // 🔥 redirect to new username URL
                        if (updated.username && updated.username !== username) {
                            router.push(`/profile/${updated.username}`);
                        }
                    }}
                />
            )}
        </main>
    );
}
