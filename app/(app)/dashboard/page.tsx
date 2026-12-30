"use client";

/**
 * dashboard/page.tsx — User Feed Dashboard
 *
 * This is the main feed page for logged-in users.
 * It calls GET /api/users/me/feed?page=X&limit=20, which is protected by
 * `withAuth` middleware on the backend. That middleware reads the JWT from
 * the HttpOnly cookie named "token" (set at login) and rejects requests that
 * have no valid token, returning HTTP 401.
 *
 * === What the feed contains (4 categories, merged into one timeline) ===
 *
 *  1. "post"         – Top-level forum posts by the logged-in user or
 *                      anyone they follow.
 *  2. "comment"      – Replies either ON the user's own posts, OR written
 *                      by someone the user follows.
 *  3. "match_update" – Recently scored matches involving the user's
 *                      favourite team (score is not null).
 *  4. "team_thread"  – Recent forum threads in the user's favourite team's
 *                      section.
 *
 * === Auth guard ===
 * The component reads the auth state from AuthContext (which fetches
 * /api/auth/me on mount). If the user is not logged in, we show a prompt
 * instead of the feed. The backend enforces the same rule independently,
 * so even if someone bypasses the UI guard they will get a 401.
 *
 * === Pagination ===
 * The backend supports ?page=N&limit=M (max limit 50). This component
 * keeps a `page` state variable and fetches the appropriate page whenever
 * it changes. `hasNextPage` from the API response drives the "Next" button.
 *
 * === Type filter ===
 * A dropdown lets the user narrow the feed to a single item type ("post",
 * "comment", "match_update", "team_thread") or see everything ("all").
 * The selected type is forwarded to the backend as ?type=<value> so the server
 * only queries and paginates the relevant category.  Changing the filter resets
 * page to 1 and fires a fresh API call; no client-side post-filtering is done.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types that mirror the backend's FeedItem shape ──────────────────────────

/** A top-level post (parentId is null) by the user or a followed user. */
type PostData = {
    id: number;
    text: string;
    createdAt: string;
    author: { id: number; username: string; avatarUrl: string | null };
    thread: { id: number; title: string; type: string } | null;
};

/** A comment (parentId is not null) on the user's post or by a followed user. */
type CommentData = {
    id: number;
    text: string;
    createdAt: string;
    parentId: number | null;
    author: { id: number; username: string; avatarUrl: string | null };
    parent: {
        id: number;
        text: string;
        author: { id: number; username: string };
    } | null;
    thread: { id: number; title: string; type: string } | null;
};

/** A completed match involving the user's favourite team. */
type MatchData = {
    id: number;
    score: string | null;
    utcDate: string;
    stage: string;
    matchday: number | null;
    updatedAt: string;
    homeTeam: {
        id: number;
        name: string;
        shortName: string | null;
        tla: string | null;
        crestUrl: string | null;
    };
    awayTeam: {
        id: number;
        name: string;
        shortName: string | null;
        tla: string | null;
        crestUrl: string | null;
    };
};

/** A forum thread belonging to the user's favourite team. */
type TeamThreadData = {
    id: number;
    title: string;
    type: string;
    createdAt: string;
    author: { id: number; username: string; avatarUrl: string | null };
    team: { id: number; name: string; tla: string | null };
    tags: { name: string }[];
};

/**
 * Discriminated union that matches exactly what the backend serialises.
 * The `type` field is the discriminant.
 */
type FeedItem =
    | { type: "post";         createdAt: string; data: PostData       }
    | { type: "comment";      createdAt: string; data: CommentData    }
    | { type: "match_update"; createdAt: string; data: MatchData      }
    | { type: "team_thread";  createdAt: string; data: TeamThreadData };

/** Shape of the JSON returned by GET /api/users/me/feed */
type FeedResponse = {
    items: FeedItem[];
    page: number;
    limit: number;
    hasNextPage: boolean;
};

// ─── Constants ────────────────────────────────────────────────────────────────

/** Number of items to request per page. Must be ≤ 50 (backend cap). */
const ITEMS_PER_PAGE = 20;

/**
 * FeedFilter — the value stored in the filter dropdown.
 * "all" means no filtering; the other values match the `type` discriminant
 * on FeedItem so we can do a simple equality check when filtering.
 */
type FeedFilter = "all" | "post" | "comment" | "match_update" | "team_thread";

/**
 * FILTER_OPTIONS — drives the <select> element.
 * Each entry has the FeedFilter value and a human-readable label.
 */
const FILTER_OPTIONS: { value: FeedFilter; label: string }[] = [
    { value: "all",          label: "All"           },
    { value: "post",         label: "Posts"         },
    { value: "comment",      label: "Comments"      },
    { value: "match_update", label: "Match Updates" },
    { value: "team_thread",  label: "Team Threads"  },
];

// ─── Small helper components ─────────────────────────────────────────────────

/**
 * AvatarOrInitial
 * Renders a circular avatar image if the URL is present, otherwise falls back
 * to a grey circle showing the first letter of the username.
 */
function AvatarOrInitial({
    avatarUrl,
    username,
}: {
    avatarUrl: string | null;
    username: string;
}) {
    if (avatarUrl) {
        return (
            <img
                src={avatarUrl}
                alt={username}
                className="w-8 h-8 rounded-full object-cover border flex-shrink-0"
            />
        );
    }
    return (
        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold text-gray-500 flex-shrink-0">
            {username[0].toUpperCase()}
        </div>
    );
}

/**
 * RelativeTime
 * Formats an ISO timestamp into a human-friendly "X days ago / today / etc."
 * string. Falls back to the locale date if the value is far in the past.
 */
function RelativeTime({ iso }: { iso: string }) {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    let label: string;
    if (diffMin < 1)       label = "just now";
    else if (diffMin < 60) label = `${diffMin}m ago`;
    else if (diffHr < 24)  label = `${diffHr}h ago`;
    else if (diffDay < 7)  label = `${diffDay}d ago`;
    else                   label = date.toLocaleDateString();

    return <span className="text-xs text-gray-400">{label}</span>;
}

// ─── Feed item renderers ──────────────────────────────────────────────────────

/**
 * PostCard
 * Renders a "post" feed item — a top-level forum post by the user or someone
 * they follow. Shows the author avatar, username, post text, and the thread
 * it belongs to (as a clickable link to /discussions/[id]).
 */
function PostCard({ item }: { item: Extract<FeedItem, { type: "post" }> }) {
    const { data } = item;
    return (
        <div className="flex gap-3">
            {/* Author avatar / initial */}
            <AvatarOrInitial avatarUrl={data.author.avatarUrl} username={data.author.username} />

            <div className="flex-1 min-w-0">
                {/* Author name + relative timestamp */}
                <div className="flex items-baseline gap-2 flex-wrap">
                    <Link
                        href={`/profile/${data.author.username}`}
                        className="font-semibold text-sm text-gray-800 hover:underline"
                    >
                        {data.author.username}
                    </Link>
                    <RelativeTime iso={item.createdAt} />
                </div>

                {/* Post body */}
                <p className="text-sm text-gray-700 mt-1 leading-relaxed">{data.text}</p>

                {/* Thread link — shown when this post belongs to a thread */}
                {data.thread && (
                    <Link
                        href={`/discussions/${data.thread.id}`}
                        className="inline-block mt-1 text-xs text-blue-500 hover:underline"
                    >
                        in {data.thread.title}
                    </Link>
                )}
            </div>

            {/* Category badge */}
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded self-start flex-shrink-0">
                Post
            </span>
        </div>
    );
}

/**
 * CommentCard
 * Renders a "comment" feed item — a reply on one of the user's posts or a
 * reply made by someone the user follows. Shows the parent post snippet so
 * the reader has context, then the comment below it.
 */
function CommentCard({ item }: { item: Extract<FeedItem, { type: "comment" }> }) {
    const { data } = item;
    return (
        <div className="flex gap-3">
            <AvatarOrInitial avatarUrl={data.author.avatarUrl} username={data.author.username} />

            <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                    <Link
                        href={`/profile/${data.author.username}`}
                        className="font-semibold text-sm text-gray-800 hover:underline"
                    >
                        {data.author.username}
                    </Link>
                    <span className="text-xs text-gray-400">replied</span>
                    <RelativeTime iso={item.createdAt} />
                </div>

                {/* Parent post snippet — gives context for the reply */}
                {data.parent && (
                    <div className="mt-1 pl-2 border-l-2 border-gray-300 text-xs text-gray-500 truncate">
                        {data.parent.author.username}: &ldquo;
                        {data.parent.text.length > 80
                            ? data.parent.text.slice(0, 80) + "…"
                            : data.parent.text}
                        &rdquo;
                    </div>
                )}

                {/* The comment itself */}
                <p className="text-sm text-gray-700 mt-1 leading-relaxed">{data.text}</p>

                {/* Thread link */}
                {data.thread && (
                    <Link
                        href={`/discussions/${data.thread.id}`}
                        className="inline-block mt-1 text-xs text-blue-500 hover:underline"
                    >
                        in {data.thread.title}
                    </Link>
                )}
            </div>

            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded self-start flex-shrink-0">
                Comment
            </span>
        </div>
    );
}

/**
 * MatchCard
 * Renders a "match_update" feed item — a completed match involving the user's
 * favourite team. Displays team crests (or TLA placeholders), the final score,
 * and the date. Highlights the user's favourite team via a subtle background.
 */
function MatchCard({ item }: { item: Extract<FeedItem, { type: "match_update" }> }) {
    const { data } = item;

    /**
     * TeamCrest
     * Shows a team's crest image if available, otherwise falls back to a grey
     * square with the TLA abbreviation (e.g. "ARS").
     */
    function TeamCrest({ team }: { team: MatchData["homeTeam"] }) {
        if (team.crestUrl) {
            return (
                <img src={team.crestUrl} alt={team.name} className="w-8 h-8 object-contain" />
            );
        }
        return (
            <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center text-xs font-bold text-gray-500">
                {team.tla ?? "?"}
            </div>
        );
    }

    return (
        <div className="flex gap-3 items-start">
            {/* Left decoration: football icon */}
            <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-base flex-shrink-0">
                ⚽
            </div>

            <div className="flex-1 min-w-0">
                {/* Match header row */}
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-gray-400">Match result</span>
                    <RelativeTime iso={item.createdAt} />
                </div>

                {/* Score display — home : away */}
                <div className="flex items-center gap-3 mt-2">
                    {/* Home team */}
                    <div className="flex flex-col items-center gap-1 w-20 text-center">
                        <TeamCrest team={data.homeTeam} />
                        <span className="text-xs font-medium text-gray-700 leading-tight">
                            {data.homeTeam.shortName ?? data.homeTeam.name}
                        </span>
                    </div>

                    {/* Score chip */}
                    <div className="bg-gray-900 text-white text-sm font-bold px-3 py-1 rounded">
                        {data.score ?? "- : -"}
                    </div>

                    {/* Away team */}
                    <div className="flex flex-col items-center gap-1 w-20 text-center">
                        <TeamCrest team={data.awayTeam} />
                        <span className="text-xs font-medium text-gray-700 leading-tight">
                            {data.awayTeam.shortName ?? data.awayTeam.name}
                        </span>
                    </div>
                </div>

                {/* Stage / matchday metadata */}
                <p className="text-xs text-gray-400 mt-1">
                    {data.stage.replace(/_/g, " ")}
                    {data.matchday ? ` · Matchday ${data.matchday}` : ""}
                    {" · "}
                    {new Date(data.utcDate).toLocaleDateString()}
                </p>
            </div>

            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded self-start flex-shrink-0">
                Match
            </span>
        </div>
    );
}

/**
 * TeamThreadCard
 * Renders a "team_thread" feed item — a forum thread in the user's favourite
 * team's section. Displays thread title (linking to /discussions/[id]), author,
 * tags, and the team TLA badge.
 */
function TeamThreadCard({ item }: { item: Extract<FeedItem, { type: "team_thread" }> }) {
    const { data } = item;
    return (
        <div className="flex gap-3">
            {/* Author avatar */}
            <AvatarOrInitial avatarUrl={data.author.avatarUrl} username={data.author.username} />

            <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                    <Link
                        href={`/profile/${data.author.username}`}
                        className="font-semibold text-sm text-gray-800 hover:underline"
                    >
                        {data.author.username}
                    </Link>
                    <span className="text-xs text-gray-400">started a thread</span>
                    <RelativeTime iso={item.createdAt} />
                </div>

                {/* Thread title — clicking navigates to the thread detail page */}
                <Link
                    href={`/discussions/${data.id}`}
                    className="block mt-1 text-sm font-medium text-gray-800 hover:text-blue-600 hover:underline leading-snug"
                >
                    {data.title}
                </Link>

                {/* Tags */}
                {data.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                        {data.tags.map((tag) => (
                            <span
                                key={tag.name}
                                className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded"
                            >
                                {tag.name}
                            </span>
                        ))}
                    </div>
                )}

                {/* Team badge */}
                <span className="inline-block mt-1 text-xs text-gray-500">
                    {data.team.tla ?? data.team.name} · {data.type}
                </span>
            </div>

            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded self-start flex-shrink-0">
                Thread
            </span>
        </div>
    );
}

/**
 * FeedItemCard
 * Dispatcher: given a FeedItem, renders the correct card component based on
 * the `type` discriminant. Each card is wrapped in a white bordered container
 * with consistent padding.
 */
function FeedItemCard({ item }: { item: FeedItem }) {
    return (
        <div className="bg-white border rounded-lg p-4 hover:shadow-sm transition-shadow">
            {item.type === "post"         && <PostCard       item={item} />}
            {item.type === "comment"      && <CommentCard    item={item} />}
            {item.type === "match_update" && <MatchCard      item={item} />}
            {item.type === "team_thread"  && <TeamThreadCard item={item} />}
        </div>
    );
}

// ─── Main page component ──────────────────────────────────────────────────────

export default function Dashboard() {
    // ── Auth state ─────────────────────────────────────────────────────────────
    /**
     * `user` is populated by AuthContext after it calls GET /api/auth/me on
     * mount. It is null while loading or when the user is logged out.
     * `loading` is true only during that initial /api/auth/me request.
     */
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    // ── Feed state ─────────────────────────────────────────────────────────────
    /** Current page (1-based). Changing this triggers a new API call. */
    const [page, setPage] = useState(1);

    /** Items returned for the current page. */
    const [items, setItems] = useState<FeedItem[]>([]);

    /** Whether the backend reported that another page exists after this one. */
    const [hasNextPage, setHasNextPage] = useState(false);

    /** True while the feed API call is in-flight. */
    const [feedLoading, setFeedLoading] = useState(false);

    /** Stores an error message if the API call fails. */
    const [error, setError] = useState<string | null>(null);

    /**
     * filter — the currently selected dropdown value.
     * "all" (default) shows every item; any other value hides items whose
     * `type` field doesn't match.
     */
    const [filter, setFilter] = useState<FeedFilter>("all");

    // ── Effect: fetch the feed whenever page or filter changes ───────────────
    useEffect(() => {
        /**
         * We wait until AuthContext has resolved (authLoading is false) before
         * deciding whether to fetch. If there is no logged-in user we bail out
         * — the "please log in" UI is rendered below instead.
         */
        if (authLoading || !user) return;

        const fetchFeed = async () => {
            setFeedLoading(true);
            setError(null);

            try {
                /**
                 * `credentials: "include"` ensures the browser sends the HttpOnly
                 * "token" cookie along with the request. Without this flag, the
                 * browser would omit the cookie and the backend would return 401.
                 *
                 * The backend then calls `withAuth`, which extracts the JWT from
                 * that cookie, verifies it, and injects `user` into the handler.
                 */
                // Append ?type= only when a specific type is selected.
                // "all" means no filter — the backend returns every category.
                const typeParam = filter !== "all" ? `&type=${filter}` : "";
                const res = await fetch(
                    `/api/users/me/feed?page=${page}&limit=${ITEMS_PER_PAGE}${typeParam}`,
                    { credentials: "include" }
                );

                if (res.status === 401) {
                    // Token expired between page loads — push to login
                    router.push("/login");
                    return;
                }

                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    setError(body.error ?? "Failed to load feed");
                    return;
                }

                const data: FeedResponse = await res.json();
                setItems(data.items);
                setHasNextPage(data.hasNextPage);
            } catch {
                setError("Network error — please check your connection.");
            } finally {
                setFeedLoading(false);
            }
        };

        fetchFeed();
    }, [page, filter, user, authLoading]); // re-run whenever page, filter, or user changes

    // ─────────────────────────────────────────────────────────────────────────
    // Render: auth is still being determined
    // ─────────────────────────────────────────────────────────────────────────
    if (authLoading) {
        return (
            <main className="max-w-2xl mx-auto mt-10 p-4 text-gray-500 text-center">
                Loading…
            </main>
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Render: user is NOT logged in
    // This is the front-end auth guard. The backend independently enforces the
    // same restriction via `withAuth` middleware (returns 401 if no valid JWT).
    // ─────────────────────────────────────────────────────────────────────────
    if (!user) {
        return (
            <main className="max-w-2xl mx-auto mt-16 p-6 text-center">
                <div className="bg-white border rounded-lg p-8 shadow-sm">
                    <h1 className="text-xl font-bold text-gray-800 mb-2">
                        Your Feed
                    </h1>
                    <p className="text-gray-500 mb-6">
                        Sign in to see posts, comments, match scores, and threads
                        personalised to you and the teams you follow.
                    </p>
                    <div className="flex justify-center gap-3">
                        <Link
                            href="/login"
                            className="px-5 py-2 bg-orange-500 text-white rounded text-sm font-medium hover:bg-orange-600"
                        >
                            Sign in
                        </Link>
                        <Link
                            href="/register"
                            className="px-5 py-2 border border-gray-300 rounded text-sm font-medium hover:bg-gray-50"
                        >
                            Register
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Render: user IS logged in — show the feed
    // ─────────────────────────────────────────────────────────────────────────
    return (
        <main className="max-w-2xl mx-auto mt-6 px-4 pb-12">

            {/* Page header + filter row */}
            <div className="mb-4 flex items-start justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Your Feed</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Posts, comments, match results, and team threads — all in one place.
                    </p>
                </div>

                {/*
                 * Filter dropdown — mirrors the thread-type selector on /discussions.
                 * Selecting a value:
                 *   1. Resets `page` to 1 (a deep page for "all" has no meaning
                 *      when switching to a specific type).
                 *   2. Updates `filter`, which is in the useEffect dependency array,
                 *      so a fresh API call fires automatically with ?type=<value>.
                 *      The backend only queries the relevant category and returns
                 *      properly paginated results for that type alone.
                 */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    <label
                        htmlFor="feed-filter"
                        className="text-sm font-medium text-gray-600"
                    >
                        Show:
                    </label>
                    <select
                        id="feed-filter"
                        value={filter}
                        onChange={(e) => {
                            setFilter(e.target.value as FeedFilter);
                            setPage(1); // reset pagination when filter changes
                        }}
                        className="border border-gray-300 rounded px-2 py-1 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-orange-400"
                    >
                        {FILTER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* ── Loading skeleton ── */}
            {feedLoading && (
                <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div
                            key={i}
                            className="bg-white border rounded-lg p-4 animate-pulse"
                        >
                            <div className="flex gap-3">
                                {/* Avatar placeholder */}
                                <div className="w-8 h-8 rounded-full bg-gray-200 flex-shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                                    <div className="h-3 bg-gray-200 rounded w-full" />
                                    <div className="h-3 bg-gray-200 rounded w-2/3" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ── Error state ── */}
            {!feedLoading && error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
                    {error}
                </div>
            )}

            {/* ── Empty state ── */}
            {!feedLoading && !error && items.length === 0 && (
                <div className="bg-white border rounded-lg p-8 text-center text-gray-500">
                    {/*
                     * When a type filter is active the backend only returned items of
                     * that type — an empty result means none exist for the user, not
                     * that the whole feed is empty.  Show a contextual message and
                     * offer a one-click reset back to "All".
                     */}
                    {filter === "all" ? (
                        <>
                            <p className="text-lg font-medium mb-2">Nothing here yet</p>
                            <p className="text-sm">
                                Follow other users or set a favourite team to populate your feed.
                            </p>
                            <Link
                                href="/discussions"
                                className="inline-block mt-4 px-4 py-2 bg-orange-500 text-white rounded text-sm hover:bg-orange-600"
                            >
                                Browse discussions
                            </Link>
                        </>
                    ) : (
                        <>
                            <p className="text-lg font-medium mb-2">No results for this filter</p>
                            <p className="text-sm">
                                There are no{" "}
                                <span className="font-medium">
                                    {FILTER_OPTIONS.find((o) => o.value === filter)?.label ?? filter}
                                </span>{" "}
                                in your feed yet. Switch to{" "}
                                <button
                                    onClick={() => { setFilter("all"); setPage(1); }}
                                    className="text-orange-500 hover:underline font-medium"
                                >
                                    All
                                </button>
                                {" "}to see everything.
                            </p>
                        </>
                    )}
                </div>
            )}

            {/* ── Feed item list ── */}
            {!feedLoading && !error && items.length > 0 && (
                <div className="space-y-3">
                    {items.map((item, index) => (
                        /**
                         * Key strategy: combine the item type and its inner id.
                         * The same database post could appear both as a "post" and as
                         * the `parent` inside a "comment", so using index as a
                         * secondary tiebreaker guarantees uniqueness across the page.
                         */
                        <FeedItemCard
                            key={`${item.type}-${(item.data as { id: number }).id}-${index}`}
                            item={item}
                        />
                    ))}
                </div>
            )}

            {/* ── Pagination controls ── */}
            {!feedLoading && !error && (items.length > 0 || page > 1) && (
                <div className="mt-6 flex items-center justify-between">
                    {/* Previous page */}
                    <button
                        onClick={() => {
                            // Scroll back to the top so the user sees the new items
                            window.scrollTo({ top: 0, behavior: "smooth" });
                            setPage((p) => Math.max(1, p - 1));
                        }}
                        disabled={page === 1}
                        className="px-4 py-2 border rounded text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                        ← Previous
                    </button>

                    {/* Current page indicator */}
                    <span className="text-sm text-gray-500">Page {page}</span>

                    {/* Next page */}
                    <button
                        onClick={() => {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                            setPage((p) => p + 1);
                        }}
                        disabled={!hasNextPage}
                        className="px-4 py-2 border rounded text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                        Next →
                    </button>
                </div>
            )}
        </main>
    );
}
