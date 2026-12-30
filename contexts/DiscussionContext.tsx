'use client'


import Link from "next/link";
import { createContext, useState, ReactNode } from "react";
import { useAuth } from "./AuthContext";
import EditPostModal from "@/components/posts/EditPostModal";
import AddPostModal from "@/components/posts/AddPostModal";
import ReportModal from "@/components/posts/ReportModal";

export type Thread = {
    id: number;
    author: User;
    title: string;
    type: string;
    createdAt: string;
    posts: Posts[];
    polls: Poll[];
    tags: Tag[];
    sentiment: string | null;
};

export type Poll = {
    id: number,
    question: string,
    author: User,
    createdAt: string,
    updatedAt: string,
    deadline: string,
    thread: Thread,
    options: PollOption[],
    replies: Posts[],
}
export type PollOption = {
    id: number,
    poll: Poll,
    option: string,
    votes: number,
}

export type PostVersion = {
    id: number;
    text: string;
    editedAt: string;
    editorId: number;
}

export type Posts = {
    id: number;
    text: string;
    translatedText: String | null
    authorId: number, //Temp, will change 
    author: User,
    createdAt: string;
    updatedAt: string;
    replies: Posts[],
    threadId: number,
    versions: PostVersion[];
}

export type User = {
    id: number,
    email: string,
    passwordHash: string,
    username: string,
    // Add role
    createdAt: string,
    updatedAt: string,
    //Add favourite team
    threads: Thread[],
    posts: Posts[],
    avatarUrl: string | null,
    followers: UserFollow[],
    following: UserFollow[],
}

export type UserFollow = {
    followerId: number,
    followingId: number,
    createdAt: string,
    follower: User,
    following: User,
}

export type Tag = {
    id: number,
    name: string,
    createdAt: string,
    threads: Thread[],
}

export type Standings = {
    table: Placement[],
}

export type Placement = {
    position: number,
    team: Team,
    playedGames: number,
    won: number,
    draw: number,
    lost: number,
    points: number,
    goalsFor: number,
    goalsAgainst: number,
    goalDifference: number
}

export type Team = {
    id: number,
    name: string,
    shortName: string,
    tla: string,
    crest: string,
    crestUrl: string,
}

type PostsWrapperProps = {
    posts: any[];
    threadId: number;
    onRefetch: () => void;
    isNested?: boolean;
};

type ReplyingTo = { id: number; author: string } | null;

function countAllReplies(post: any): number {
    if (!post.replies || post.replies.length === 0) return 0;
    return post.replies.length + post.replies.reduce((acc: number, reply: any) => acc + countAllReplies(reply), 0);
}

//Builds post and its replies recursively
export function renderPostsAndReplies(
    posts: any[],
    parentId: number | null = null,
    depth = 0,
    onRefetch?: () => void,
    threadId?: number,
    setEditingPost?: (post: { id: number; text: string } | null) => void,
    setReplyingTo?: (post: { id: number; author: string } | null) => void,
    user?: any,
    setReportingPost?: (post: { id: number; threadId: number } | null) => void,
    isNested = false,
    pollId?: number
) {
    // Only filter at the top level, nested data is already structured
    const children = isNested ? posts : posts.filter(p => p.parentId === parentId);

    const handleDelete = async (postId: number, threadId: number | undefined) => {
        if (!confirm("Are you sure you want to delete this post?")) return;

        try {
            const url = pollId
                ? `/api/polls/${pollId}/replies/${postId}`
                : `/api/threads/${threadId}/posts/${postId}`;

            const res = await fetch(url, { method: "DELETE" });

            const data = await res.json();

            if (!res.ok) {
                alert(data.error || "Failed to delete post");
                return;
            }

            onRefetch ? onRefetch() : window.location.reload();
        } catch (error) {
            alert("Something went wrong while deleting the post.");
        }
    };

    return children.map((post) => (
        <div
            style={{ marginLeft: depth * 20 }}
            key={post.id}
            className="ml-4 border-l pl-4 items-center justify-between px-6 py-4 hover:bg-gray-50 border-b">
            <div className="text-sm text-gray-400">
                <Link
                    href={`/discussions/${post.threadId}/${post.id}`}
                    className="mt-1 text-gray-800 block"
                >
                    {post.text}
                </Link>

                <div>
                    {post.author?.username} • Created At: {new Date(post.createdAt).toLocaleString()} • Last Updated At: {new Date(post.updatedAt).toLocaleString()}
                </div>

                <div className="mt-2 flex gap-2">
                    {user && user.userId === post.author?.id && (
                        <>
                            <button
                                onClick={() => setEditingPost?.({ id: post.id, text: post.text })}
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
                            onClick={() => setReplyingTo?.({ id: post.id, author: post.author?.username })}
                            className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600">
                            Reply
                        </button>
                    )}
                    {user && (
                        <button
                            onClick={() => setReportingPost?.({ id: post.id, threadId: post.threadId })}
                            className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600">
                            Report
                        </button>
                    )}
                </div>
            </div>
            <div className="text-sm text-gray-500">
                {depth === 0 && !pollId ? `${countAllReplies(post)} replies` : (
                    !pollId ? (
                        <Link href={`/discussions/${post.threadId}/${post.id}`} className="hover:underline">
                            View replies
                        </Link>
                    ) : null
                )}
            </div>
            {post.replies && post.replies.length > 0 &&
                renderPostsAndReplies(post.replies, post.id, depth + 1, onRefetch, threadId, setEditingPost, setReplyingTo, user, setReportingPost, true)
            }
            {post.poll?.replies && post.poll.replies.length > 0 &&
                renderPostsAndReplies(post.poll.replies, post.id, depth + 1, onRefetch, threadId, setEditingPost, setReplyingTo, user, setReportingPost, true)
            }
        </div>
    ));
}

export function PostsWrapper({ posts, threadId, onRefetch, isNested = false }: PostsWrapperProps) {
    const { user } = useAuth();
    const [editingPost, setEditingPost] = useState<{ id: number; text: string } | null>(null);
    const [replyingTo, setReplyingTo] = useState<ReplyingTo>(null);
    const [reportingPost, setReportingPost] = useState<{ id: number; threadId: number } | null>(null);

    return (
        <>
            {renderPostsAndReplies(posts, null, 0, onRefetch, threadId, setEditingPost, setReplyingTo, user, setReportingPost, isNested)}

            {editingPost && (
                <EditPostModal
                    threadId={threadId}
                    postId={editingPost.id}
                    currentText={editingPost.text}
                    onClose={() => setEditingPost(null)}
                    onSave={() => { setEditingPost(null); onRefetch(); }}
                />
            )}

            {/* Reusing AddPostModal for replies */}
            {replyingTo && (
                <AddPostModal
                    threadId={threadId}
                    parentId={replyingTo.id}
                    parentAuthor={replyingTo.author}
                    onClose={() => setReplyingTo(null)}
                    onSave={() => { setReplyingTo(null); onRefetch(); }}
                />
            )}

            {reportingPost && (
                <ReportModal
                    threadId={reportingPost.threadId}
                    postId={reportingPost.id}
                    onClose={() => setReportingPost(null)}
                />
            )}
        </>
    );
}

type PollPostsWrapperProps = {
    posts: any[];
    pollId: number;
    onRefetch: () => void;
};

export function PollPostsWrapper({ posts, pollId, onRefetch }: PollPostsWrapperProps) {
    const { user } = useAuth();
    const [editingPost, setEditingPost] = useState<{ id: number; text: string } | null>(null);
    const [replyingTo, setReplyingTo] = useState<ReplyingTo>(null);

    return (
        <>
            {renderPostsAndReplies(posts, null, 0, onRefetch, undefined, setEditingPost, setReplyingTo, user, undefined, true, pollId)}

            {editingPost && (
                <EditPostModal
                    pollId={pollId}
                    postId={editingPost.id}
                    currentText={editingPost.text}
                    onClose={() => setEditingPost(null)}
                    onSave={() => { setEditingPost(null); onRefetch(); }}
                />
            )}

            {replyingTo && (
                <AddPostModal
                    pollId={pollId}
                    parentId={replyingTo.id}
                    parentAuthor={replyingTo.author}
                    onClose={() => setReplyingTo(null)}
                    onSave={() => { setReplyingTo(null); onRefetch(); }}
                />
            )}
        </>
    );
}