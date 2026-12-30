"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {Thread,Posts} from "@/contexts/DiscussionContext";
import { paginateArray } from "@/contexts/pagination";
import ReportModal from "@/components/posts/ReportModal";
import { useAuth } from "@/contexts/AuthContext";
import AddThreadModal from "@/components/threads/AddThreadModal";

const pageSize = 10;

function DiscussionsContent() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user } = useAuth();
    
    const [showAddThread, setShowAddThread] = useState(false);
    const [author, setAuthor] = useState(searchParams.get("author") || "");
    const [type, setType] = useState(
        searchParams.get("type") || "GENERAL"
    );
    const [tag, setTag] = useState(
        searchParams.get("tag") || ""
    );
    const [search, setSearch] = useState(
        searchParams.get("search") || ""
    )
    const [page, setPage] = useState(
        Number(searchParams.get("page")) || 1
    )
    const [maxPage, setMaxPage] = useState(1);
    const [loading, setLoading] = useState(true);

    const [threads, setThreads] = useState<Thread[]>([]);
    const [DigestPost, setDigestPost] = useState<Posts>();
    const [reportingThreadId, setReportingThreadId] = useState<number | null>(null);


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
        const fetchThreads = async () => {
        try {
            //Fetches Thread Data from backend
            let url = `http://localhost:3000/api/threads?`;

            if (author) {
                url += `author=${encodeURIComponent(author)}&`;
            }
            if (type) {
                url += `type=${type}&`;
            }
            if (search) {
                url += `title=${encodeURIComponent(search)}&`;
            }
            if (tag){
                url+=`tags=${tag}&`
            }
            url = url.slice(0, -1);

            const res = await fetch(url);
            const data = await res.json();
            setMaxPage(Math.ceil(data.length/pageSize));
            setThreads(paginateArray(data,pageSize,page));
            const resDigest = await fetch(`http://localhost:3000/api/summary/discussion`);
            const digestData = await resDigest.json();
            setDigestPost(digestData);
        } catch (err) {
            console.error("Error for fetching threads:", err);
        }finally{
            setLoading(false);
        }
        };

        fetchThreads();
    }, [type,search,tag,page,author]);

    if (loading){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                Finding Thread...
            </div>
            </main>
        );
    }
    if (!threads){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                No Thread was found.
            </div>
            </main>
        );
    }    

    return (
        <main className="max-w-6xl mx-auto mt-6">
        <div className="bg-white rounded border">
            {/*Digests Post */}
            <div className="items-center justify-between px-6 py-3 border-b bg-gray-50 bg-gray-100 text-sm font-semibold text-gray-800">
                Digest Post: 
                {DigestPost ? (
                    <div className="text-sm text-gray-800 leading-relaxed">
                    {DigestPost.text}
                        <div>
                            Created At: {new Date(DigestPost.createdAt).toLocaleDateString()}
                        </div>
                    </div>
                ) : (
                    <div className="text-sm text-gray-800 leading-relaxed">
                    No digest available
                    </div>
                )}

            </div>
            <div className="px-6 py-3 border-b bg-gray-50 space-y-3">
                {/* Row 1: Title + Action Buttons */}
                <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-gray-500">Football Discussions</div>
                    <div className="flex items-center gap-2">
                        {user && (
                            <button
                                onClick={() => setShowAddThread(true)}
                                className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600">
                                New Thread
                            </button>
                        )}
                        <button
                            onClick={() => {
                                setTag("");
                                setSearch("");
                                setType("GENERAL");
                                setAuthor("");
                                updateQuery({ type: "", title: "", tag: "", page: 1 });
                            }}
                            className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600">
                            Clear Filter
                        </button>
                        <button
                            onClick={() => {
                                const newTag = deleteTag(tag);
                                setTag(newTag);
                                updateQuery({ tag: newTag, page: 1 });
                            }}
                            className="bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600">
                            Delete Last Tag
                        </button>
                        <div className="text-black bg-orange-500 text-white text-xs font-semibold px-2 py-0.5 rounded">
                            Selected Tag: {decodeURIComponent(tag)}
                        </div>
                    </div>
                </div>

                {/* Row 2: Filters */}
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2 text-black">
                        <label className="font-semibold text-sm">Search:</label>
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => {
                                const value = e.target.value;
                                setSearch(value);
                                updateQuery({ title: value, page: 1 });
                            }}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                        />
                    </div>
                    <div className="flex items-center gap-2 text-black">
                        <label className="font-semibold text-sm">Author:</label>
                        <input
                            type="text"
                            value={author}
                            onChange={(e) => {
                                const value = e.target.value;
                                setAuthor(value);
                                updateQuery({ author: value, page: 1 });
                            }}
                            className="border border-gray-300 rounded px-2 py-1 text-black"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <select
                            value={type}
                            onChange={(e) => {
                                const value = e.target.value;
                                setType(value);
                                updateQuery({ type: value, page: 1 });
                            }}
                            className="border rounded px-2 py-1 text-sm"
                        >
                            <option value="GENERAL">GENERAL</option>
                            <option value="TEAM">TEAM</option>
                            <option value="MATCH">MATCH</option>
                        </select>
                    </div>
                </div>
            </div>

            {/*List of Threads */}
            {threads.map((thread) => (
                <div
                key={thread.id}
                className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 border-b"
                >
                <div className="flex items-start gap-3">
                    <span className="text-gray-400 text-lg">☆</span>

                    <div>
                    <Link 
                    href={`/discussions/${thread.id}`}
                    className="font-medium text-gray-800 hover:text-blue-500">
                        {thread.title}
                    </Link>

                    <div className="text-sm text-gray-500">
                        {thread.type} •{" "}
                        {new Date(thread.createdAt).toLocaleDateString()}
                    </div>
                    
                    {/*Shows all tags */}
                    {thread.tags && thread.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-1">
                        {thread.tags.map(threadTag => (
                            <button
                                key={threadTag.id}
                                onClick={() => {
                                    //Using encode to prevent cases like this &
                                    const tagName = encodeURIComponent(threadTag.name);
                                    if (tag === ""){
                                        setTag(tagName);
                                        updateQuery({ tag: tagName, page: 1 });
                                    }else{
                                        if(!tag.includes(tagName)){
                                            setTag(tag+","+tagName);
                                            updateQuery({ tag: tagName, page: 1 });
                                        }else{
                                            updateQuery({ tag: tag, page: 1 });
                                        }
                                    } 
                                }}
                                className="bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-green-600">
                                {threadTag.name}
                            </button>
                        ))}
                        </div>
                    )}

                    <div className="text-sm text-gray-500">
                        {"By: "+thread.author.username}
                    </div>
                    </div>
                </div>

                <div className="text-sm text-gray-500">
                    {thread.posts?.length ?? 0} Posts
                    <div>
                        {/* Report Button */}
                        {user && (
                            <button
                                onClick={() => setReportingThreadId(thread.id)}
                                className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                                Report
                            </button>
                        )}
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

        {reportingThreadId !== null && (
            <ReportModal
                threadId={reportingThreadId}
                onClose={() => setReportingThreadId(null)}
            />
        )}
        {showAddThread && (
            <AddThreadModal
                onClose={() => setShowAddThread(false)}
                onSave={() => {
                    setShowAddThread(false);
                    // trigger refetch by resetting page
                    setPage(1);
                }}
            />
        )}
        </main>
    );
}

//True: deleted Tag, False: failed to delete
function deleteTag(tag:string):string{
    if (tag.includes(",")){
        const newTags = tag.substring(0,tag.lastIndexOf(","))
        return newTags;
    }
    return "";
}

export default function Discussions() {
    return (
        <Suspense fallback={<main className="max-w-6xl mx-auto mt-6"><div className="bg-white rounded border">Loading...</div></main>}>
            <DiscussionsContent />
        </Suspense>
    );
}