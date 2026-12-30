"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {Thread,Posts, PostsWrapper} from "@/contexts/DiscussionContext";
import { useAuth } from "@/contexts/AuthContext";
import EditPostModal from "@/components/posts/EditPostModal";
import AddPostModal from "@/components/posts/AddPostModal";
import ReportModal from "@/components/posts/ReportModal";



export default function posts() {
    const pathname = usePathname();

    const [post, setPost] = useState<Posts>();
    const [TText, setTText] = useState(false);
    const [emptyPost, setEmptyPost] = useState(true);
    const [loading, setLoading] = useState(true);
    const { user } = useAuth();
    const [showEdit, setShowEdit] = useState(false);
    const [showReply, setShowReply] = useState(false);
    const [showReport, setShowReport] = useState(false);
    const threadId = Number(pathname.split("/")[2]); 
    const postId = Number(pathname.split("/")[3]);    

    // lift fetchPost out of useEffect
    const fetchPost = async () => {
        try {
            const res = await fetch(`/api/threads/${threadId}/posts/${postId}/translate`);
            if (res.ok) setEmptyPost(false);
            const data = await res.json();
            if (data) setPost(data);
        } catch (err) {
            console.error("Error fetching threads:", err);
            setEmptyPost(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPost();
    }, [TText]);

    if (loading){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                Finding Post...
            </div>
            </main>
        );
    }

    if (emptyPost || post === undefined){
        return(
            <main className="max-w-6xl mx-auto mt-6">
            <div className="bg-white rounded border">
                No Post was found.
            </div>
            </main>
        );
    }

    const handleDelete = async (postId: number, threadId: number) => {
        if (!confirm("Are you sure you want to delete this post?")) return;

        try {
            const res = await fetch(`/api/threads/${threadId}/posts/${postId}`, {
                method: "DELETE",
            });

            const data = await res.json();

            if (!res.ok) {
                alert(data.error || "Failed to delete post");
                return;
            }

            // Refresh the page to reflect deletion
            window.location.reload();
        } catch (error) {
            alert("Something went wrong while deleting the post.");
        }
    };

    return (
        <main className="max-w-6xl mx-auto mt-6">
        <div className="bg-white rounded border">
            <div className="flex items-center justify-between px-6 py-3 border-b bg-gray-50">
            <div className="text-sm font-semibold text-gray-500">
                {"Username: "+post.author?.username} 
                <div className="text-sm font-semibold text-gray-500">{"Text: "+(TText? post.translatedText : post.text)}</div>
                <div className="text-sm font-semibold text-gray-500">
                    {"Created At:"} {new Date(post.createdAt).toLocaleString()}
                    {" | Last Updated At:"} {new Date(post.updatedAt).toLocaleString()}
                </div> 

                <div className="flex gap-2 mt-2">
                    {user && user.userId === post.author?.id && (
                        <>
                            <button
                                onClick={() => setShowEdit(true)}
                                className="bg-blue-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600">
                                Edit
                            </button>
                            <button
                                onClick={() => handleDelete(post.id, post.threadId)}
                                className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                                    Delete
                            </button>
                        </>
                    )}
                    {user && (
                        <button
                            onClick={() => setShowReply(true)}
                            className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600">
                            Reply
                        </button>
                    )}
                    <button
                        onClick={() => {
                            if (TText){
                                setTText(false); 
                            }else{
                                setTText(true);
                            }
                        }}
                        className="bg-green-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-green-600">
                        {TText ? "Original" : "Translate"}
                    </button>
                </div>

                {/* Edit History */}
                {post.versions && post.versions.length > 0 && (
                    <div className="mt-2">
                        <div className="text-xs font-semibold text-gray-500 mb-1">
                            Edit History ({post.versions.length}):
                        </div>
                        {[...post.versions]
                            .sort((a: any, b: any) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime())
                            .map((v: any) => (
                                <div key={v.id} className="text-xs border rounded bg-gray-50 p-2 mb-1">
                                    <div className="text-gray-400 mb-0.5">{new Date(v.editedAt).toLocaleString()}</div>
                                    <div className="text-gray-700">{v.text}</div>
                                </div>
                            ))
                        }
                    </div>
                )}
            </div>
                {user && (
                    <button
                        onClick={() => setShowReport(true)}
                        className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                            Report
                    </button>
                )}
            </div>

            {/* Posts/Replies */}
            {post.replies && post.replies.length > 0 ? (
                <PostsWrapper
                    posts={post.replies}
                    threadId={threadId}
                    onRefetch={fetchPost}
                    isNested={true}
                />
            ) : (
                <div className="p-6 text-gray-500">No replies yet.</div>
            )}
        </div>

        {showEdit && (
            <EditPostModal
                threadId={threadId}
                postId={postId}
                currentText={post.text}
                onClose={() => setShowEdit(false)}
                onSave={() => { setShowEdit(false); fetchPost(); }}
            />
        )}
        {showReply && (
            <AddPostModal
                threadId={threadId}
                parentId={postId}
                parentAuthor={post.author?.username}
                onClose={() => setShowReply(false)}
                onSave={() => { setShowReply(false); fetchPost(); }}
            />
        )}
        {showReport && (
            <ReportModal
                threadId={threadId}
                postId={postId}
                onClose={() => setShowReport(false)}
            />
        )}
        </main>
    );
}