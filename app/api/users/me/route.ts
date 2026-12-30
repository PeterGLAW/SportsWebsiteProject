import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

export const GET = withAuth(async (_request: NextRequest, user) => {
    try {
        const dbUser = await prisma.user.findUnique({
            where: { id: user.userId },
            select: {
                id: true,
                username: true,
                email: true,
                avatarUrl: true,
                role: true,
                status: true,
                createdAt: true,

                favoriteTeam: {
                    select: {
                        id: true,
                        name: true,
                        shortName: true,
                        tla: true,
                        crestUrl: true,
                        leagueRank: true
                    }
                }
            },
        });

        if (!dbUser) {
            return NextResponse.json(
                { error: "User not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(dbUser, { status: 200 });

    } catch (err) {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});


export const PATCH = withAuth(async (request: NextRequest, user) => {
    try {
        const { username, avatarUrl, favoriteTeamId } = await request.json();

        // Ensure at least one field exists
        if (
            username === undefined &&
            avatarUrl === undefined &&
            favoriteTeamId === undefined
        ) {
            return NextResponse.json(
                { error: "No fields provided" },
                { status: 400 }
            );
        }

        // Validations
        if (
            (username !== undefined && typeof username !== "string") ||
            (avatarUrl !== undefined && typeof avatarUrl !== "string") ||
            (favoriteTeamId !== undefined && typeof favoriteTeamId !== "number")
        ) {
            return NextResponse.json(
                { error: "Invalid field format" },
                { status: 400 }
            );
        }

        // Username uniqueness check
        if (username) {
            const existingUser = await prisma.user.findFirst({
                where: {
                    username,
                    NOT: { id: user.userId }
                },
                select: { id: true }
            });

            if (existingUser) {
                return NextResponse.json(
                    { error: "Username already taken" },
                    { status: 409 }
                );
            }
        }

        // Team existence check
        if (favoriteTeamId !== undefined) {
            const team = await prisma.team.findUnique({
                where: { id: favoriteTeamId },
                select: { id: true }
            });

            if (!team) {
                return NextResponse.json(
                    { error: "Invalid favorite team" },
                    { status: 400 }
                );
            }
        }

        const updatedUser = await prisma.user.update({
            where: { id: user.userId },
            data: {
                ...(username !== undefined && { username }),
                ...(avatarUrl !== undefined && { avatarUrl }),
                ...(favoriteTeamId !== undefined && { favoriteTeamId }),
            },
            select: {
                id: true,
                username: true,
                email: true,
                avatarUrl: true,
                role: true,
                status: true,

                favoriteTeam: {
                    select: {
                        id: true,
                        name: true,
                        shortName: true,
                        tla: true,
                        crestUrl: true,
                        leagueRank: true
                    }
                }
            },
        });

        return NextResponse.json(updatedUser, { status: 200 });

    } catch (err) {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});