import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAdmin } from "@/utils/middleware";

// GET /api/admin/unban-requests?status=PENDING|APPROVED|DISMISSED
//
// Returns all unban requests, optionally filtered by status. Results are
// ordered newest-first so the most recent appeals surface at the top.
// Defaults to PENDING if no status filter is provided, since that is the
// primary queue admins need to action.
const VALID_STATUSES = ["PENDING", "APPROVED", "DISMISSED"];

export const GET = withAdmin(async (request: NextRequest) => {
    try {
        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");

        // Default to PENDING — the actionable queue.
        const status = statusParam ?? "PENDING";

        if (!VALID_STATUSES.includes(status)) {
            return NextResponse.json(
                { error: `status must be one of: ${VALID_STATUSES.join(", ")}` },
                { status: 400 }
            );
        }

        const requests = await prisma.unbanRequest.findMany({
            where: { status: status as "PENDING" | "APPROVED" | "DISMISSED" },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                reason: true,
                status: true,
                adminNote: true,
                createdAt: true,
                updatedAt: true,
                user: {
                    select: {
                        id: true,
                        username: true,
                        email: true,
                        status: true,
                    },
                },
            },
        });

        return NextResponse.json(requests, { status: 200 });

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
