import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withActiveUser } from "@/utils/middleware";

const VALID_REASONS = ["TOXICITY", "INAPPROPRIATE", "SPAM", "COPYRIGHT", "OTHER"];

// POST /api/threads/[threadId]/posts/[postId]/reports
// Body: { "reason": ReportReason, "explanation"?: string }
//
// Creates a report against the specified post. The post must belong to the
// given thread. The report starts with PENDING status and is visible to
// admins in the reports queue.
// Hidden (already-actioned) posts are treated as non-existent.
export const POST = withActiveUser(async (request: NextRequest, user, context) => {
    try {
        const { threadId: threadIdParam, postId: postIdParam } = await context.params;
        const threadId = Number(threadIdParam);
        const postId = Number(postIdParam);

        if (!Number.isInteger(threadId) || threadId <= 0 || !Number.isInteger(postId) || postId <= 0) {
            return NextResponse.json(
                { error: "Invalid thread or post ID" },
                { status: 400 }
            );
        }

        const body = await request.json();
        const { reason, explanation } = body;

        if (!reason) {
            return NextResponse.json(
                { error: "reason is required" },
                { status: 400 }
            );
        }

        if (!VALID_REASONS.includes(reason)) {
            return NextResponse.json(
                { error: `reason must be one of: ${VALID_REASONS.join(", ")}` },
                { status: 400 }
            );
        }

        if (explanation !== undefined && typeof explanation !== "string") {
            return NextResponse.json(
                { error: "explanation must be a string" },
                { status: 400 }
            );
        }

        const post = await prisma.post.findFirst({
            where: { id: postId, threadId },
            select: { id: true, isHidden: true },
        });

        if (!post || post.isHidden) {
            return NextResponse.json(
                { error: "Post not found" },
                { status: 404 }
            );
        }

        const report = await prisma.report.create({
            data: {
                reason,
                explanation: explanation ?? null,
                reportedById: user.userId,
                postTargetId: postId,
            },
            select: {
                id: true,
                reason: true,
                explanation: true,
                status: true,
                createdAt: true,
            },
        });

        return NextResponse.json(report, { status: 201 });

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
