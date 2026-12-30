import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ username: string }> }
) {
    try {
        const { username } = await params;

        const { searchParams } = new URL(request.url);

        // Default: last 30 days up to today
        const rawEnd = searchParams.get("endDate");
        const rawStart = searchParams.get("startDate");

        const endDate = rawEnd ? new Date(rawEnd) : new Date();
        const startDate = rawStart
            ? new Date(rawStart)
            : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            return NextResponse.json(
                { error: "Invalid date format. Use ISO 8601 (e.g. 2026-01-01)." },
                { status: 400 }
            );
        }

        if (startDate > endDate) {
            return NextResponse.json(
                { error: "startDate must be before or equal to endDate" },
                { status: 400 }
            );
        }

        // Normalise to UTC day boundaries
        const start = new Date(startDate);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(endDate);
        end.setUTCHours(23, 59, 59, 999);

        const user = await prisma.user.findUnique({
            where: { username },
            select: { id: true },
        });

        if (!user) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        // Fetch all non-hidden, non-summary posts by this user in the range.
        // parentId === null  →  top-level post (thread opening post or standalone post)
        // parentId !== null  →  reply / comment
        //
        // NOTE: Prisma serialises Date objects as UTC strings when building
        // SQLite WHERE clauses ("2026-02-06 00:00:00 UTC"), but the SQLite
        // driver stores DateTime columns as integer epoch-milliseconds. An
        // integer-vs-string comparison in SQLite always returns no rows, so we
        // use $queryRaw with BigInt epoch values to force an integer comparison.
        const startMs = BigInt(start.getTime());
        const endMs   = BigInt(end.getTime());
        const userId  = user.id;

        const posts = await prisma.$queryRaw<{ createdAt: Date; parentId: number | null }[]>`
            SELECT createdAt, parentId
            FROM Post
            WHERE authorId   = ${userId}
              AND createdAt  >= ${startMs}
              AND createdAt  <= ${endMs}
              AND isHidden   = 0
              AND (isSummary IS NULL OR isSummary = 0)
        `;

        // Pre-fill every day in the range with zero counts
        const activityMap: Record<string, { posts: number; comments: number }> = {};
        const cursor = new Date(start);
        while (cursor <= end) {
            activityMap[cursor.toISOString().slice(0, 10)] = { posts: 0, comments: 0 };
            cursor.setUTCDate(cursor.getUTCDate() + 1);
        }

        for (const post of posts) {
            const day = post.createdAt.toISOString().slice(0, 10);
            if (!activityMap[day]) continue; // guard against floating-point edge cases
            if (post.parentId === null) {
                activityMap[day].posts++;
            } else {
                activityMap[day].comments++;
            }
        }

        const activity = [];
        for (const [date, counts] of Object.entries(activityMap)) {
            const total = counts.posts + counts.comments;
            activity.push({ date, posts: counts.posts, comments: counts.comments, total });
        }

        return NextResponse.json(
            {
                username,
                startDate: start.toISOString().slice(0, 10),
                endDate: end.toISOString().slice(0, 10),
                activity,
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
}
