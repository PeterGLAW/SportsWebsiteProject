import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withBannedAuth } from "@/utils/middleware";

// POST /api/users/me/unban-request
// Body: { "reason": string }
//
// Requires a scoped appeal token from POST /api/users/banned-login.
// withBannedAuth guarantees the caller is banned, so no manual status check
// is needed here. Only one PENDING appeal may exist at a time.
export const POST = withBannedAuth(async (request: NextRequest, user) => {
    try {
        const existingPending = await prisma.unbanRequest.findFirst({
            where: { userId: user.userId, status: "PENDING" },
            select: { id: true },
        });

        if (existingPending) {
            return NextResponse.json(
                { error: "You already have a pending unban request" },
                { status: 409 }
            );
        }

        const body = await request.json();
        const { reason } = body;

        if (!reason || typeof reason !== "string" || reason.trim() === "") {
            return NextResponse.json(
                { error: "reason is required and must be a non-empty string" },
                { status: 400 }
            );
        }

        const unbanRequest = await prisma.unbanRequest.create({
            data: {
                userId: user.userId,
                reason: reason.trim(),
            },
            select: {
                id: true,
                reason: true,
                status: true,
                createdAt: true,
            },
        });

        return NextResponse.json(unbanRequest, { status: 201 });

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});

// GET /api/users/me/unban-request
//
// Requires a scoped appeal token. Returns all of the user's past appeals,
// ordered newest-first, so the portal can display the full history.
export const GET = withBannedAuth(async (_request: NextRequest, user) => {
    try {
        const unbanRequests = await prisma.unbanRequest.findMany({
            where: { userId: user.userId },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                reason: true,
                status: true,
                adminNote: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return NextResponse.json(unbanRequests, { status: 200 });

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
