import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

const userSelect = { // the data used to represent a follower/followee
    id: true,
    username: true,
    avatarUrl: true,
};

// Get users the current user follows (type=following) or users that follow them (type=followers)
export const GET = withAuth(async (request: NextRequest, user) => {
    try {
        const type = request.nextUrl.searchParams.get("type");

        if (type !== "following" && type !== "followers") {
            return NextResponse.json(
                { error: "Query param 'type' must be 'following' or 'followers'" },
                { status: 400 }
            );
        }

        if (type === "following") {
            const records = await prisma.userFollow.findMany({
                where: { followerId: user.userId },
                orderBy: { createdAt: "asc" },
                select: { createdAt: true, following: { select: userSelect } },
            });
            return NextResponse.json(records.map(r => ({ ...r.following, followedAt: r.createdAt })));
        } else {
            const records = await prisma.userFollow.findMany({
                where: { followingId: user.userId },
                orderBy: { createdAt: "asc" },
                select: { createdAt: true, follower: { select: userSelect } },
            });
            return NextResponse.json(records.map(r => ({ ...r.follower, followedAt: r.createdAt })));
        }
    } catch {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
});

// Remove a follower after checking if they're actually a follower
export const DELETE = withAuth(async (request: NextRequest, user) => {
    try {
        const { followerId } = await request.json();

        if (typeof followerId !== "number") {
            return NextResponse.json({ error: "followerId must be a number" }, { status: 400 });
        }

        const existing = await prisma.userFollow.findUnique({
            where: { followerId_followingId: { followerId, followingId: user.userId } },
        });

        if (!existing) { // also throws an error if there is no user with the given ID
            return NextResponse.json({ error: "Follow relationship not found" }, { status: 404 });
        }

        await prisma.userFollow.delete({
            where: { followerId_followingId: { followerId, followingId: user.userId } },
        });

        return NextResponse.json({ message: "Follower removed successfully" }, { status: 200 });
    } catch {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
});
