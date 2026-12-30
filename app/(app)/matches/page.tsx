"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {Matches,stageType} from "@/contexts/MatchContext";
import { paginateArray } from "@/contexts/pagination";

const pageSize = 20;

function MatchContent() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const [status, setStatus] = useState(
        searchParams.get("status") || ""
    );
    const [matchday, setMatchday] = useState(
        searchParams.get("matchday") || ""
    );
    const [stage, setStage] = useState(
        searchParams.get("stage") || ""
    )
    const [page, setPage] = useState(
        Number(searchParams.get("page")) || 1
    )
    const [maxPage, setMaxPage] = useState(1)
    const [loading, setLoading] = useState(true);

    const [matches, setMatches] = useState<Matches[]>([]);
    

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
            let url = `http://localhost:3000/api/matches?`;

            if (status) {
                url += `status=${status}&`;
            }
            if (matchday) {
                url += `matchday=${matchday}&`;
            }
            //ADD CHECK here for proper Stage name
            if (stage && stageType.includes(stage)){
                url+=`stage=${stage}&`
            }
            url = url.slice(0, -1);

            const res = await fetch(url);
            const data = await res.json();
            setMaxPage(Math.ceil(data.length/pageSize));
            setMatches(paginateArray(data,pageSize,page));
        } catch (err) {
            console.error("Error for fetching threads:", err);
        }finally{
            setLoading(false);
        }
        };

        fetchMatches();
    }, [status,matchday,stage,page]);

    if (loading){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                Finding Matches...
            </div>
            </main>
        );
    }
    if (!matches){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                No Matches found.
            </div>
            </main>
        );
    }    

    return (
        <main className="max-w-6xl mx-auto mt-6">
        <div className="bg-white rounded border">
        <div>
            <div className="px-4 py-3 border-b bg-gray-50">
            
                {/* Title */}
                <div className="text-sm font-semibold text-gray-500 mb-3">
                    Match List
                </div>

                {/* Filters */}
                <div className="flex flex-col md:flex-row md:items-center gap-3">

                    {/* Status */}
                    <select
                        value={status}
                        onChange={(e) => {
                            const value = e.target.value;
                            setStatus(value);
                            setPage(1);
                            updateQuery({ status: value, page: 1 });
                        }}
                        className="w-full md:w-auto border rounded px-2 py-2 text-sm text-black"
                    >
                        <option value="">All Status</option>
                        <option value="upcoming">UPCOMING</option>
                        <option value="completed">COMPLETED</option>
                    </select>

                    {/* Matchday */}
                    <input 
                        type="number" 
                        placeholder="Matchday"
                        value={matchday}
                        onChange={(e) => {
                            const value = e.target.value;
                            setMatchday(value);
                            setPage(1);
                            updateQuery({ matchday: value, page: 1 });
                        }}
                        className="w-full md:w-32 border border-gray-300 rounded px-2 py-2 text-black"
                    />

                    {/* Stage */}
                    <select
                        value={stage}
                        onChange={(e) => {
                            const value = e.target.value;
                            setStage(value);
                            setPage(1);
                            updateQuery({ stage: value, page: 1 });
                        }}
                        className="w-full md:w-auto border rounded px-2 py-2 text-sm text-black"
                    > 
                        <option value="">All Stages</option>
                        <option value="REGULAR_SEASON">REGULAR_SEASON</option>
                        <option value="FINAL">FINAL</option>
                        <option value="THIRD_PLACE">THIRD_PLACE</option>
                        <option value="SEMI_FINALS">SEMI_FINALS</option>
                        <option value="QUARTER_FINALS">QUARTER_FINALS</option>
                        <option value="LAST_16">LAST_16</option>
                        <option value="LAST_32">LAST_32</option>
                        <option value="LAST_64">LAST_64</option>
                        <option value="ROUND_4">ROUND_4</option>
                        <option value="ROUND_3">ROUND_3</option>
                        <option value="ROUND_2">ROUND_2</option>
                        <option value="ROUND_1">ROUND_1</option>
                        <option value="GROUP_STAGE">GROUP_STAGE</option>
                        <option value="PRELIMINARY_ROUND">PRELIMINARY_ROUND</option>
                        <option value="QUALIFICATION">QUALIFICATION</option>
                        <option value="QUALIFICATION_ROUND_1">QUALIFICATION_ROUND_1</option>
                        <option value="QUALIFICATION_ROUND_2">QUALIFICATION_ROUND_2</option>
                        <option value="QUALIFICATION_ROUND_3">QUALIFICATION_ROUND_3</option>
                        <option value="PLAYOFF_ROUND_1">PLAYOFF_ROUND_1</option>
                        <option value="PLAYOFF_ROUND_2">PLAYOFF_ROUND_2</option>
                        <option value="PLAYOFFS">PLAYOFFS</option>
                        <option value="CLAUSURA">CLAUSURA</option>
                        <option value="APERTURA">APERTURA</option>
                        <option value="CHAMPIONSHIP_ROUND">CHAMPIONSHIP_ROUND</option>
                        <option value="RELEGATION_ROUND">RELEGATION_ROUND</option>
                    </select>

            </div>
        </div>

            {/*List of Matches */}
            {matches.map((match) => (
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
            ))}
            <div className="mt-6 flex items-center justify-between">
                <button
                    id="prev-page"
                    onClick={() => {
                        const newPage = Math.max(page - 1, 1)
                        setPage(newPage)
                        updateQuery({ page: newPage })
                    }}
                    disabled={page === 1}
                    className="px-4 py-2 border rounded text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                    ← Previous
                </button>
                <span className="text-sm text-gray-500">Page {page} of {maxPage}</span>
                <button
                    id="next-page"
                    onClick={() => {
                        if (page < maxPage){
                            const newPage = page + 1
                            setPage(newPage)
                            updateQuery({ page: newPage })
                        }
                    }}
                    disabled={page >= maxPage}
                    className="px-4 py-2 border rounded text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                    Next →
                </button>
            </div>
            </div>
        </div>
        </main>
    );
}


export default function Match() {
    return (
        <Suspense fallback={<main className="max-w-6xl mx-auto mt-6"><div className="bg-white rounded border">Loading...</div></main>}>
            <MatchContent />
        </Suspense>
    );
}
