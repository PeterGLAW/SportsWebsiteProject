"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { User } from "@/contexts/DiscussionContext";
type FavoriteTeam = {
    id: number;
    name: string;
    tla: string | null;
    crestUrl: string | null;
};



export default function FollowerPageUI() {
    const pathname = usePathname() || "";
    const username = pathname.split("/")[2] || "";
    const followType = pathname.split("/")[3]; // default to followers
    const followString = ["followers","following"]

    const [users, setUsers] = useState<User[]>([]); // always an array
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    
    const router = useRouter();

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                if (!followString.includes(followType)){
                    setError("Failed to load users");
                    setLoading(false);
                }
                const res = await fetch(`/api/users/followlist?type=${followType}&username=${username}`);
                const data = await res.json();
                if (!res.ok) {
                    setError(data.error || "Users not found");
                    setLoading(false);
                    if (data.error === "Unauthorized"){
                        router.push("/login");
                    }
                    return;
                }
                setUsers(data);
            } catch (err){
                setError(`${err} Failed to load users`);
            }
            setLoading(false);
        };
        fetchUsers();
    }, []);

    if (loading){
        return <main className="max-w-2xl mx-auto mt-10 p-4 text-gray-500">Loading...</main>;
    } 
    if (error){ 
        return <main className="max-w-2xl mx-auto mt-10 p-4 text-red-500">{error}</main>;
    }
    return (
        <main className="max-w-2xl mx-auto mt-10 p-4">
        <div className="bg-white rounded border p-6">
            <h1 className="text-xl font-bold mb-4 capitalize">{followType}</h1>

            {(!users || users.length === 0) ? (
            <p className="text-gray-500">No {followType} yet.</p>
            ) : (
            <ul className="space-y-4">
                {users.map((u) => (
                <li
                    key={u.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition"
                >
                    <div className="flex items-center gap-4">
                    {u.avatarUrl ? (
                        <img
                        src={u.avatarUrl}
                        alt={u.username}
                        className="w-12 h-12 rounded-full object-cover border"
                        />
                    ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-lg font-bold text-gray-500">
                        {u.username[0].toUpperCase()}
                        </div>
                    )}
                    <Link href={`/profile/${u.username}`} className="font-medium hover:underline">
                        {u.username}
                    </Link>
                    </div>
                </li>
                ))}
            </ul>
            )}
        </div>
        </main>
    );
    }