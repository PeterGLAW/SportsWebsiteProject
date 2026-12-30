"use client";

import Image from "next/image";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Standings } from "@/contexts/DiscussionContext";

function StandingContent() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const [standings, setStandings] = useState<Standings>();
    const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
    const [loading, setLoading] = useState(true);

    // Updates Search Query
    function updateQuery(params: Record<string, string | number>) {
        const current = new URLSearchParams(Array.from(searchParams.entries()));

        Object.entries(params).forEach(([key, value]) => {
            if (!value) {
                current.delete(key);
            } else {
                current.set(key, String(value));
            }
        });

        const query = current.toString();
        router.push(`${pathname}?${query}`);
    }

    useEffect(() => {
        const fetchStandings = async () => {
            try {
                // Fetches Standings Data from backend
                const res = await fetch(`http://localhost:3000/api/matches/standings`);
                const data = await res.json();
                setStandings(data[0]);
            } catch (err) {
                console.error("Error fetching standings:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchStandings();
    }, []);

    if (loading) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border">Finding Standings...</div>
            </main>
        );
    }

    if (!standings) {
        return (
            <main className="max-w-6xl mx-auto mt-6">
                <div className="bg-white rounded border">No Standings was found.</div>
            </main>
        );
    }

    return (
        <main className="w-2xl mx-auto mt-6">
            <div className="bg-white rounded border">
                <div className="flex items-center justify-between px-6 py-3 border-b bg-gray-50">
                    <div className="text-sm font-semibold text-gray-500">Current Standings</div>
                </div>

                {/* List of teams */}
                {standings.table && standings.table.map((placement, index) => (
                    <div
                        key={index}
                        className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 border-b"
                    >
                        <div className="flex items-start gap-3">
                            {index+1}
                            <Image
                                src={placement.team.crest}
                                alt="Team Crest"
                                width={65}
                               height={5}
                               loading="eager"
                               className="w-auto h-auto"
                            />

                            <div>
                                <div className="font-medium text-gray-800 hover:text-blue-500">
                                    {placement.team.name}
                                </div>

                                <div className="text-sm text-gray-500">{placement.team.shortName} • {placement.team.tla}</div>
                                <div className="text-sm text-gray-500">Games Played: {placement.playedGames}</div>
                                <div className="text-sm text-gray-500">Score (W-D-L): {placement.won} - {placement.draw} - {placement.lost}</div>
                                <div className="text-sm text-gray-500">Points: {placement.points}</div>
                                <div className="text-sm text-gray-500">Goals For: {placement.goalsFor}</div>
                                <div className="text-sm text-gray-500">Goals Against: {placement.goalsAgainst}</div>
                                <div className="text-sm text-gray-500">Goal Difference: {placement.goalDifference}</div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </main>
    );
}

export default function Standing() {
    return (
        <Suspense fallback={<main className="max-w-6xl mx-auto mt-6"><div className="bg-white rounded border">Loading...</div></main>}>
            <StandingContent />
        </Suspense>
    );
}