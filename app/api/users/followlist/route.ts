import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

const userSelect = { // the data used to represent a follower/followee
    id: true,
    username: true,
    avatarUrl: true,
};

// Get users the selected follows (type=following) or users that follow them (type=followers)
export const GET = withAuth(async (request: NextRequest, user) => {
    try {
        const type = request.nextUrl.searchParams.get("type");
        const username = request.nextUrl.searchParams.get("username"); // user to view

        if (!username) {
        return NextResponse.json({ error: "Missing username" }, { status: 400 });
        }
        const profile = await prisma.user.findUnique({
            where: { username },
            select: { id: true },
        });

        if (!profile) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }
        if (type !== "following" && type !== "followers") {
            return NextResponse.json(
                { error: "Query param 'type' must be 'following' or 'followers'" },
                { status: 400 }
            );
        }

        if (type === "following") {
            const records = await prisma.userFollow.findMany({
                where: { followerId: profile.id },
                orderBy: { createdAt: "asc" },
                select: { createdAt: true, following: { select: userSelect } },
            });
            return NextResponse.json(records.map(r => ({ ...r.following, followedAt: r.createdAt })));
        } else {
            const records = await prisma.userFollow.findMany({
                where: { followingId: profile.id },
                orderBy: { createdAt: "asc" },
                select: { createdAt: true, follower: { select: userSelect } },
            });
            return NextResponse.json(records.map(r => ({ ...r.follower, followedAt: r.createdAt })));
        }
    } catch {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
});

