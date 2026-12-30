"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {Matches,stageType} from "@/contexts/MatchContext";


function MatchDetailContent() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const [loading, setLoading] = useState(true);

    const [match, setMatch] = useState<Matches>();
    

    //Updates Search Query
    function updateQuery(params: Record<string, string | number>) {
        const current = new URLSearchParams(
        Array.from(searchParams.entries())
        );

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
        const fetchMatches = async () => {
        try {
            //Fetches Thread Data from backend
            let url = `http://localhost:3000/api/matches/${(pathname.split("/")[2])}`;

            const res = await fetch(url);
            const data = await res.json();
            setMatch(data);
        } catch (err) {
            console.error("Error for fetching threads:", err);
        }finally{
            setLoading(false);
        }
        };

        fetchMatches();
    }, []);

    if (loading){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                Finding Match...
            </div>
            </main>
        );
    }
    if (!match){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                No Match found.
            </div>
            </main>
        );
    }    

    return (
        <main className="max-w-6xl mx-auto mt-6">
        <div className="bg-white rounded border">
            <div>
            <div className="flex items-center justify-between px-6 py-3 border-b bg-gray-50">


             <div
                key={match.id}
                className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 border-b"
                >
                <div className="flex items-start gap-3">
                    <span className="text-gray-400 text-lg">☆</span>
                    <div>
                        Matchday {match.matchday}
                    <div>
                        {match.homeTeam.crestUrl && (
                            <Image
                            src={match.homeTeam.crestUrl}
                            alt="Team Crest"
                            width={65}
                            height={5}
                            loading="eager"
                            className="w-auto h-auto"
                        />)}
                        <Link 
                        href={`/matches/${match.id}`}
                        className="font-medium text-gray-800 hover:text-blue-500">
                            Match (Home Team vs Away Team): {match.homeTeam.name} vs {match.awayTeam.name}
                        </Link>
                        {match.awayTeam.crestUrl && (
                            <Image
                            src={match.awayTeam.crestUrl}
                            alt="Team Crest"
                            width={65}
                            height={5}
                            loading="eager"
                            className="w-auto h-auto"
                        />
                        )}
                    </div>
                    <div className="text-sm text-gray-500">
                        Score (HT-AT): {match.score==="null-null" ? "Not played yet":match.score} •{" "}
                        {new Date(match.utcDate).toLocaleDateString()}
                        <div>Stage: {match.stage}</div>
                        <div>Venue: {match.venue?match.venue:"N/A"}</div>
                        
                    </div>
                
                    </div>

                </div>
                </div>
                </div>
            </div>
        </div>
        </main>
    );
}


export default function Match() {
    return (
        <Suspense fallback={<main className="max-w-6xl mx-auto mt-6"><div className="bg-white rounded border">Loading...</div></main>}>
            <MatchDetailContent />
        </Suspense>
    );
}
