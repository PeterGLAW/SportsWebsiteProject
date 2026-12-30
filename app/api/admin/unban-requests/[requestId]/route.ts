import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAdmin } from "@/utils/middleware";

// PATCH /api/admin/unban-requests/[requestId]
// Body: { "action": "approve" | "dismiss", "adminNote"?: string }
//
// approve  – Sets the unban request to APPROVED and restores the user's status
//            to ACTIVE in the same transaction, so the user can post again
//            immediately. Any other PENDING appeals from that user are also
//            closed to keep the queue tidy.
//
// dismiss  – Sets the unban request to DISMISSED. The user remains banned and
//            is free to submit a new appeal later.
//
// adminNote is optional in both cases but strongly recommended — it lets the
// user understand why their appeal was accepted or rejected.
export const PATCH = withAdmin(async (request: NextRequest, _admin, context) => {
    try {
        const { requestId: requestIdParam } = await context.params;
        const requestId = Number(requestIdParam);

        if (!Number.isInteger(requestId) || requestId <= 0) {
            return NextResponse.json(
                { error: "Invalid request id" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const { action, adminNote } = body;

        if (action !== "approve" && action !== "dismiss") {
            return NextResponse.json(
                { error: "action must be 'approve' or 'dismiss'" },
                { status: 400 }
            );
        }

        if (adminNote !== undefined && typeof adminNote !== "string") {
            return NextResponse.json(
                { error: "adminNote must be a string" },
                { status: 400 }
            );
        }

        const unbanRequest = await prisma.unbanRequest.findUnique({
            where: { id: requestId },
            select: { id: true, status: true, userId: true },
        });

        if (!unbanRequest) {
            return NextResponse.json(
                { error: "Unban request not found" },
                { status: 404 }
            );
        }

        if (unbanRequest.status !== "PENDING") {
            return NextResponse.json(
                {
                    error: `Cannot ${action} an unban request that is not PENDING (current status: ${unbanRequest.status})`,
                },
                { status: 409 }
            );
        }

        // ── APPROVE ──────────────────────────────────────────────────────────
        if (action === "approve") {
            // Run both updates atomically: restoring the user and closing all
            // their pending appeals must either both succeed or both fail.
            await prisma.$transaction(async (tx) => {
                // Restore the user's account.
                await tx.user.update({
                    where: { id: unbanRequest.userId },
                    data: { status: "ACTIVE" },
                });

                // Approve the actioned appeal.
                await tx.unbanRequest.update({
                    where: { id: requestId },
                    data: {
                        status: "APPROVED",
                        adminNote: adminNote ?? null,
                    },
                });

                // Dismiss any other PENDING appeals from the same user so the
                // queue stays clean after their account is restored.
                await tx.unbanRequest.updateMany({
                    where: {
                        userId: unbanRequest.userId,
                        status: "PENDING",
                        NOT: { id: requestId },
                    },
                    data: { status: "DISMISSED" },
                });
            });

            return NextResponse.json(
                { message: "Unban request approved — user account has been restored" },
                { status: 200 }
            );
        }

        // ── DISMISS ───────────────────────────────────────────────────────────
        await prisma.unbanRequest.update({
            where: { id: requestId },
            data: {
                status: "DISMISSED",
                adminNote: adminNote ?? null,
            },
        });

        return NextResponse.json(
            { message: "Unban request dismissed — user remains banned" },
            { status: 200 }
        );

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
