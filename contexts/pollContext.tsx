import { Poll } from "@/contexts/DiscussionContext";
import { renderPostsAndReplies } from "@/contexts/DiscussionContext";
import { useRouter } from "next/navigation";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import AddPostModal from "@/components/posts/AddPostModal";
import { useState } from "react";
import { useAuth } from "./AuthContext";
import { PollPostsWrapper } from "@/contexts/DiscussionContext";

export function RenderPoll({ polls, threadId, onRefetch }: { 
    polls: Poll[], 
    threadId: number, 
    onRefetch: () => void 
}) {
    const { user } = useAuth();
    const userId = user?.userId;
    const router = useRouter();
    //Option button Logic

    const handlePollVote = async (pollId: number, optionId: number) => {
        try {
            const res = await fetch(`/api/polls/${pollId}/vote`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ optionId }),
            });

            if (!res.ok) {
                const data = await res.json();
                if (data.error === "Unauthorized") {
                    router.push("/login");
                    return;
                }
                alert(data.error || "Error with Voting");
                return;
            }

            onRefetch ? onRefetch() : window.location.reload();
        } catch (err) {
            console.error(err);
        }
    };

    const handleDeletePoll = async (pollId: number) => {
        if (!confirm("Are you sure you want to delete this poll?")) return;

        try {
            const res = await fetch(`/api/polls/${pollId}`, { method: "DELETE" });

            if (res.ok) {
                onRefetch ? onRefetch() : window.location.reload();
            } else {
                const data = await res.json();
                alert(data.error ?? "Failed to delete poll");
            }
        } catch (err) {
            console.error(err);
            alert("Something went wrong");
        }
    };

    // Simple inline edit state per poll — stored in a map
    const editStates: Record<number, { question: string; deadline: string; options: string[] }> = {};

    return (
        <div className="mt-3 p-3 rounded-lg bg-gray-100 border">
            <div className="font-semibold text-gray-800">
                {polls.map((poll) => {
                    const totalVotes = poll.options?.reduce((sum, opt) => sum + opt.votes, 0) || 0;
                    const isAuthor = userId !== undefined && poll.author?.id === userId;

                    return (
                        <PollItem
                            key={poll.id}
                            poll={poll}
                            totalVotes={totalVotes}
                            isAuthor={isAuthor}
                            onVote={handlePollVote}
                            onDelete={handleDeletePoll}
                            onRefetch={onRefetch}
                            threadId={threadId}
                        />
                    );
                })}
            </div>
        </div>
    );
}

function PollItem({
    poll,
    totalVotes,
    isAuthor,
    onVote,
    onDelete,
    onRefetch,
    threadId
}: {
    poll: Poll;
    totalVotes: number;
    isAuthor: boolean;
    onVote: (pollId: number, optionId: number) => void;
    onDelete: (pollId: number) => void;
    onRefetch?: () => void;
    threadId: number;
}) {
    const [editing, setEditing] = useState(false);
    const [question, setQuestion] = useState(poll.question);
    const [deadline, setDeadline] = useState(
        new Date(poll.deadline).toISOString().slice(0, 16)
    );
    const [options, setOptions] = useState(poll.options?.map(o => o.option) ?? []);
    const [editError, setEditError] = useState("");
    const [saving, setSaving] = useState(false);
    const [showReplyModal, setShowReplyModal] = useState(false);
    const { user } = useAuth()

    const handleSave = async () => {
        setSaving(true);
        setEditError("");
        try {
            const res = await fetch(`/api/polls/${poll.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question, deadline, options }),
            });

            const data = await res.json();
            if (!res.ok) {
                setEditError(data.error ?? "Failed to update poll");
                return;
            }

            setEditing(false);
            onRefetch ? onRefetch() : window.location.reload();
        } catch (err) {
            console.error(err);
            setEditError("Something went wrong");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="text-xs text-gray-500 mb-4">
            {editing ? (
                <div className="space-y-2 bg-white p-3 rounded border">
                    <div>
                        <label className="text-xs font-semibold text-gray-500">Question</label>
                        <input
                            type="text"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black mt-1"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-gray-500">Deadline</label>
                        <input
                            type="datetime-local"
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            className="w-full border border-gray-300 rounded px-2 py-1 text-sm text-black mt-1"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-gray-500">Options</label>
                        {options.map((opt, i) => (
                            <div key={i} className="flex gap-2 items-center mt-1">
                                <input
                                    type="text"
                                    value={opt}
                                    onChange={(e) => {
                                        const updated = [...options];
                                        updated[i] = e.target.value;
                                        setOptions(updated);
                                    }}
                                    className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm text-black"
                                />
                                <button
                                    onClick={() => setOptions(options.filter((_, idx) => idx !== i))}
                                    disabled={options.length <= 2}
                                    className="text-red-400 text-xs hover:text-red-600 disabled:opacity-30"
                                >
                                    ✕
                                </button>
                            </div>
                        ))}
                        <button
                            onClick={() => setOptions([...options, ""])}
                            className="text-xs text-blue-500 hover:text-blue-700 mt-1"
                        >
                            + Add Option
                        </button>
                    </div>

                    {editError && <div className="text-red-500 text-xs">{editError}</div>}

                    <div className="flex gap-2 mt-2">
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="bg-blue-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600 disabled:opacity-50"
                        >
                            {saving ? "Saving..." : "Save"}
                        </button>
                        <button
                            onClick={() => { setEditing(false); setEditError(""); }}
                            className="bg-gray-200 text-gray-700 text-xs font-semibold px-2 py-0.5 rounded hover:bg-gray-300"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            ) : (
                <>
                    <div className="mb-2 font-semibold text-gray-700">
                        Question: {poll.question}
                    </div>

                    <div className="space-y-3">
                        {poll.options?.map((opt, i) => {
                            const percent = totalVotes === 0 ? 0 : (opt.votes / totalVotes) * 100;
                            return (
                                <div key={i}>
                                    <div className="flex justify-between items-center mb-1">
                                        <button
                                            className="bg-gray-500 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600"
                                            onClick={() => onVote(poll.id, opt.id)}
                                        >
                                            {opt.option}
                                        </button>
                                        <span>{opt.votes} ({percent.toFixed(0)}%)</span>
                                    </div>
                                    <div className="w-full bg-gray-300 rounded h-3">
                                        <div
                                            className="bg-blue-500 h-3 rounded transition-all duration-500"
                                            style={{ width: `${percent}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-2">
                        Created By: {poll.author?.username} • Created At:{" "}
                        {new Date(poll.createdAt).toLocaleString()} • Last Updated At:{" "}
                        {new Date(poll.updatedAt).toLocaleString()}
                    </div>

                    <div>Deadline: {new Date(poll.deadline).toLocaleString()}</div>

                    {/* Edit / Delete — author only */}
                    <div className="flex gap-2 mt-2">
                        {isAuthor && (
                            <>
                                <button
                                    onClick={() => setEditing(true)}
                                    className="bg-blue-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-600"
                                >
                                    Edit Poll
                                </button>
                                <button
                                    onClick={() => onDelete(poll.id)}
                                    className="bg-red-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-600"
                                >
                                    Delete Poll
                                </button>
                            </>
                        )}
                        {user && (
                            <button
                                onClick={() => setShowReplyModal(true)}
                                className="bg-orange-200 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-orange-600"
                            >
                                Reply
                            </button>
                        )}
                    </div>

                    Comments:
                    {poll.replies && poll.replies.length > 0 && (
                        <PollPostsWrapper
                            posts={poll.replies}
                            pollId={poll.id}
                            onRefetch={onRefetch ?? (() => window.location.reload())}
                        />
                    )}
                </>
            )}
            {showReplyModal && (
                <AddPostModal
                    pollId={poll.id}  // use pollId instead
                    onClose={() => setShowReplyModal(false)}
                    onSave={() => { setShowReplyModal(false); onRefetch ? onRefetch() : window.location.reload(); }}
                    parentAuthor="Poll"
                />
            )}
          </div>
    );
}