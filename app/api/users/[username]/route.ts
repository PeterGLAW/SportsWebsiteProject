import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ username: string }> } // Promise is needed to parse dynamic params
) {
    try {
        const { username } = await params; // Await is needed to parse dynamic params

        const profile = await prisma.user.findUnique({ // query the user, essentially
            where: { username },
            select: {
                id: true,
                username: true,
                avatarUrl: true,
                createdAt: true,
                status: true,
                favoriteTeam: {
                    select: {
                        name: true,
                        tla: true,
                        crestUrl: true,
                    },
                },
                _count: {
                    select: {
                        followers: true,
                        following: true,
                    },
                },
                threads: {
                    orderBy: { createdAt: "desc" },
                    take: 10,
                    select: {
                        id: true,
                        title: true,
                        createdAt: true,
                    }
                },
                posts: { // does not discriminate between main posts, and replies of threads
                    orderBy: { createdAt: "desc" },
                    take: 10,
                    select: {
                        id: true,
                        text: true,
                        createdAt: true,
                        threadId: true,
                    }
                }
            },
        });

        if (!profile) { // if there is no user in the database with the given username
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(profile, { status: 200 });

    } catch (err) {
        console.error(err);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}