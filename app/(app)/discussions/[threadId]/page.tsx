"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {Thread,Posts,renderPostsAndReplies} from "@/contexts/DiscussionContext";
import { RenderPoll } from "@/contexts/pollContext";
import { useAuth } from "@/contexts/AuthContext";
import AddPostModal from "@/components/posts/AddPostModal";
import ReportModal from "@/components/posts/ReportModal";
import AddPollModal from "@/components/polls/AddPollModal";
import { PostsWrapper } from "@/contexts/DiscussionContext";
import EditThreadModal from "@/components/threads/EditThreadModal";
import { useRouter } from "next/navigation";

export default function Threads() {
    const pathname = usePathname();
    
    const router = useRouter()
    const { user } = useAuth();
    const [thread, setThread] = useState<Thread>();
    const [emptyThread,setEmptyThread] = useState(true);
    const [loading, setLoading] = useState(true);
    const [showAddPost, setShowAddPost] = useState(false);
    const [showReport, setShowReport] = useState(false);
    const [showEditThread, setShowEditThread] = useState(false);
    const [showAddPoll, setShowAddPoll] = useState(false);

    const fetchThreads = async () => {
        try {
            const res = await fetch(
                `http://localhost:3000/api/threads/${pathname.split("/")[2]}/sentiment`
            );
            if (res.ok) setEmptyThread(false);
            const data = await res.json();
            if (data) setThread(data);
        } catch (err) {
            console.error("Error fetching threads:", err);
            setEmptyThread(true);
        } finally {
            setLoading(false);
        }
    };

    // Then in useEffect just call it
    useEffect(() => {
        fetchThreads();
    }, []);

    if (loading){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                Finding Thread...
            </div>
            </main>
        );
    }
    if (emptyThread || thread === undefined){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                No Thread was found.
            </div>
            </main>
        );
    }

    const handleDeleteThread = async () => {
        if (!confirm("Are you sure you want to delete this thread?")) return;

        try {
            const res = await fetch(
                `/api/threads/${pathname.split("/")[2]}`,
                { method: "DELETE" }
            );

            if (res.ok) {
                router.push("/"); // or wherever your threads list is
            } else {
                const data = await res.json();
                alert(data.error ?? "Failed to delete thread");
            }
        } catch (err) {
            console.error("Error deleting thread:", err);
            alert("Something went wrong");
        }
    };

    return (
        <main className="max-w-6xl mx-auto mt-6">
        <div className="bg-white rounded border">
            <div className="flex items-center justify-between px-6 py-3 border-b bg-gray-50">
            <div className="text-sm font-semibold text-gray-500">
                {thread.title} - {thread.type}
                {/*Sentiment Indicator */}
                <div
                className={`text-white text-xs font-semibold px-2 py-0.5 rounded ${
                    thread.sentiment === "POSITIVE"
                    ? "bg-green-500"
                    : thread.sentiment === "NEUTRAL"
                    ? "bg-gray-500"
                    : thread.sentiment === "NEGATIVE"
                    ? "bg-red-500"
                    : "bg-gray-500"
                }`}
                >
                    Sentiment: {thread.sentiment}
                </div>
                <div className="text-sm font-semibold text-gray-500">
                    {"Created By: "+thread.author?.username + " | Created At:"} {new Date(thread.createdAt).toLocaleString()}
                    {/* Add Post — only for logged-in users */}
                    {user && (
                        <div className="mt-2 flex gap-2">
                            <button 
                                className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600"
                                onClick={() => setShowAddPost(true)}
                            >
                                Add Post
                            </button>

                            {/*Thread Edit Button */}
                            {user.userId === thread.author?.id && (
                                <>
                                    <button
                                        onClick={() => setShowEditThread(true)}
                                        className="bg-blue-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600">
                                        Edit Thread
                                    </button>
                                    <button
                                        onClick={handleDeleteThread}
                                        className="bg-red-400 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                                        Delete Thread
                                    </button>
                                </>
                            )}
                            <button 
                                className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600"
                                onClick={() => setShowAddPoll(true)}
                            >
                                Add Poll
                            </button>
                        </div>
                    )}
                </div>
                {/* Shows all tags */}
                {thread.tags && thread.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                        {thread.tags.map((tag) => (
                        <span
                            key={tag.id}
                            className="bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded"
                        >
                            {tag.name}
                        </span>
                        ))}
                    </div>
                    )}
            </div>
                {/*Thread Report Button */}
                {user && (
                    <button
                        onClick={() => setShowReport(true)}
                        className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                            Report
                    </button>
                )}
            </div>
            
            {/* Polls */}
            {thread.polls && (
                <RenderPoll
                    polls={thread.polls}
                    threadId={Number(pathname.split("/")[2])}
                    onRefetch={fetchThreads}
                />
            )}
                
            {/* Posts/Replies */}
            {thread.posts ? (
                <PostsWrapper
                    posts={thread.posts}
                    threadId={Number(pathname.split("/")[2])}
                    onRefetch={fetchThreads}
                />
            ) : (
                <div className="p-6 text-gray-500">No posts yet.</div>
            )}
        </div>

        {showAddPost && (
            <AddPostModal
                threadId={Number(pathname.split("/")[2])}
                onClose={() => setShowAddPost(false)}
                onSave={() => fetchThreads()}
            />
        )}
        {showReport && (
            <ReportModal
                threadId={Number(pathname.split("/")[2])}
                onClose={() => setShowReport(false)}
            />
        )}
        {showEditThread && (
            <EditThreadModal
                threadId={Number(pathname.split("/")[2])}
                currentTitle={thread.title}
                currentTags={thread.tags?.map(t => t.name) ?? []}
                onClose={() => setShowEditThread(false)}
                onSave={() => { setShowEditThread(false); fetchThreads(); }}
            />
        )}

        {showAddPoll && (
            <AddPollModal
                threadId={Number(pathname.split("/")[2])}
                onClose={() => setShowAddPoll(false)}
                onSave={() => { setShowAddPoll(false); fetchThreads(); }}
            />
        )}
        </main>
    );
}
