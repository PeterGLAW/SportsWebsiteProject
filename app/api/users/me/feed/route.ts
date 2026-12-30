import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// Maximum items fetched from each category before merging/paginating.
// Keeps memory bounded while still giving pagination room across many pages.
const CATEGORY_FETCH_LIMIT = 100;

// GET /api/users/me/feed?page=1&limit=20&type=post
//
// Returns a unified, time-ordered feed for the authenticated user containing:
//   1. Recent top-level posts by the user or users they follow
//   2. Comments on the user's own posts, OR comments authored by followed users
//   3. Recent match scores for the user's favourite team   (type: "match_update")
//   4. Recent threads in the favourite team's forum        (type: "team_thread")
//
// Query params:
//   page  – 1-based page number (default: 1)
//   limit – items per page, max 50 (default: 20)
//   type  – optional filter; one of "post" | "comment" | "match_update" | "team_thread"
//           When present, only that category is fetched and paginated.
//           Omitting this param (or passing an unrecognised value) returns all categories.

// The four recognised values for the ?type= filter.
const VALID_FEED_TYPES = ["post", "comment", "match_update", "team_thread"] as const;
type FeedTypeFilter = typeof VALID_FEED_TYPES[number] | null;

export const GET = withAuth(async (request: NextRequest, user) => {
    try {
        const { searchParams } = new URL(request.url);
        const page  = Math.max(1, Number(searchParams.get("page")  ?? 1)  || 1);
        const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") ?? 20) || 20));
        const offset = (page - 1) * limit;

        // Parse the optional type filter.
        // Cast to the union or null; unrecognised strings become null (= no filter).
        const rawType = searchParams.get("type");
        const typeFilter: FeedTypeFilter =
            VALID_FEED_TYPES.includes(rawType as typeof VALID_FEED_TYPES[number])
                ? (rawType as FeedTypeFilter)
                : null;

        // ── 1. Load the current user (following list + favourite team) ──────────
        const me = await prisma.user.findUnique({
            where: { id: user.userId },
            select: {
                favoriteTeamId: true,
                following: { select: { followingId: true } },
            },
        });

        if (!me) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const followingIds   = me.following.map((f) => f.followingId);
        const postAuthorIds  = [user.userId, ...followingIds];
        const favoriteTeamId = me.favoriteTeamId;

        // ── 2. Build where-clause for comments ──────────────────────────────────
        // Show a comment when: it replies to one of my posts  OR  it was written
        // by someone I follow.  When followingIds is empty we skip the second
        // branch to avoid generating an invalid `IN ()` clause in SQLite.
        type CommentWhere =
            | {
                  parentId: { not: null };
                  isHidden: false;
                  OR: (
                      | { parent: { authorId: number } }
                      | { authorId: { in: number[] } }
                  )[];
              }
            | {
                  parentId: { not: null };
                  isHidden: false;
                  parent: { authorId: number };
              };

        const commentWhere: CommentWhere =
            followingIds.length > 0
                ? {
                      parentId: { not: null },
                      isHidden: false,
                      OR: [
                          { parent: { authorId: user.userId } },
                          { authorId: { in: followingIds } },
                      ],
                  }
                : {
                      parentId: { not: null },
                      isHidden: false,
                      parent: { authorId: user.userId },
                  };

        // ── 3. Fetch all four categories in parallel ─────────────────────────────
        // When typeFilter is set, the three irrelevant slots resolve to an empty
        // array immediately — no DB query is issued for them.  This keeps
        // per-type pagination accurate: the merged array contains only items of
        // the requested type, so offset/limit slice exactly the right window.
        const [topLevelPosts, comments, teamMatches, teamThreads] =
            await Promise.all([
                // Category A – top-level posts by me or followed users.
                // Skipped entirely (resolves to []) when typeFilter targets a
                // different category, so those DB round-trips are never made.
                (!typeFilter || typeFilter === "post")
                    ? prisma.post.findMany({
                          where: {
                              parentId: null,
                              isHidden: false,
                              authorId: { in: postAuthorIds },
                              OR: [{ isSummary: null }, { isSummary: false }],
                          },
                          orderBy: { createdAt: "desc" },
                          take: CATEGORY_FETCH_LIMIT,
                          select: {
                              id:        true,
                              text:      true,
                              createdAt: true,
                              author: {
                                  select: {
                                      id: true, username: true, avatarUrl: true,
                                  },
                              },
                              thread: {
                                  select: { id: true, title: true, type: true },
                              },
                          },
                      })
                    : Promise.resolve([]),

                // Category B – comments on my posts, or from followed users.
                (!typeFilter || typeFilter === "comment")
                    ? prisma.post.findMany({
                          where: commentWhere,
                          orderBy: { createdAt: "desc" },
                          take: CATEGORY_FETCH_LIMIT,
                          select: {
                              id:        true,
                              text:      true,
                              createdAt: true,
                              parentId:  true,
                              author: {
                                  select: {
                                      id: true, username: true, avatarUrl: true,
                                  },
                              },
                              parent: {
                                  select: {
                                      id:     true,
                                      text:   true,
                                      author: { select: { id: true, username: true } },
                                  },
                              },
                              thread: {
                                  select: { id: true, title: true, type: true },
                              },
                          },
                      })
                    : Promise.resolve([]),

                // Category C – completed matches for the favourite team.
                (!typeFilter || typeFilter === "match_update") && favoriteTeamId
                    ? prisma.match.findMany({
                          where: {
                              score: { not: null },
                              OR: [
                                  { homeTeamId: favoriteTeamId },
                                  { awayTeamId: favoriteTeamId },
                              ],
                          },
                          orderBy: { updatedAt: "desc" },
                          take: CATEGORY_FETCH_LIMIT,
                          select: {
                              id:        true,
                              score:     true,
                              utcDate:   true,
                              stage:     true,
                              matchday:  true,
                              updatedAt: true,
                              homeTeam: {
                                  select: {
                                      id: true, name: true,
                                      shortName: true, tla: true, crestUrl: true,
                                  },
                              },
                              awayTeam: {
                                  select: {
                                      id: true, name: true,
                                      shortName: true, tla: true, crestUrl: true,
                                  },
                              },
                          },
                      })
                    : Promise.resolve([]),

                // Category D – threads in the favourite team's forum.
                (!typeFilter || typeFilter === "team_thread") && favoriteTeamId
                    ? prisma.thread.findMany({
                          where: {
                              teamId:   favoriteTeamId,
                              isHidden: false,
                          },
                          orderBy: { createdAt: "desc" },
                          take: CATEGORY_FETCH_LIMIT,
                          select: {
                              id:        true,
                              title:     true,
                              type:      true,
                              createdAt: true,
                              author: {
                                  select: {
                                      id: true, username: true, avatarUrl: true,
                                  },
                              },
                              team: {
                                  select: { id: true, name: true, tla: true },
                              },
                              tags: { select: { name: true } },
                          },
                      })
                    : Promise.resolve([]),
            ]);

        // ── 4. Merge into a unified timeline ────────────────────────────────────
        type PostItem = (typeof topLevelPosts)[number];
        type CommentItem = (typeof comments)[number];
        type MatchItem = (typeof teamMatches)[number];
        type ThreadItem = (typeof teamThreads)[number];

        type FeedItem =
            | { type: "post";         createdAt: Date; data: PostItem   }
            | { type: "comment";      createdAt: Date; data: CommentItem }
            | { type: "match_update"; createdAt: Date; data: MatchItem  }
            | { type: "team_thread";  createdAt: Date; data: ThreadItem };

        const feed: FeedItem[] = [];

        for (const p of topLevelPosts) {
            feed.push({ type: "post", createdAt: p.createdAt, data: p });
        }

        for (const c of comments) {
            feed.push({ type: "comment", createdAt: c.createdAt, data: c });
        }

        for (const m of teamMatches) {
            // Use updatedAt as the timeline anchor so score changes
            // surface at the time the score was recorded, not when
            // the match was originally created.
            feed.push({ type: "match_update", createdAt: m.updatedAt, data: m });
        }

        for (const t of teamThreads) {
            feed.push({ type: "team_thread", createdAt: t.createdAt, data: t });
        }

        feed.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

        // ── 5. Paginate ──────────────────────────────────────────────────────────
        const pageItems   = feed.slice(offset, offset + limit);
        const hasNextPage = feed.length > offset + limit;

        return NextResponse.json(
            {
                items:       pageItems,
                page,
                limit,
                hasNextPage,
            },
            { status: 200 }
        );
    } catch (err) {
        console.error(err);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
