import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";
import { autoFlagPost } from "@/utils/moderation"; // adjust import if needed

type CreateReplyBody = {
    text: string;
    parentId?: number;
};

export const POST = withAuth(async (request: NextRequest, user, context) => {
    try {
        const { pollId } = await context.params;
        const id = Number(pollId);

        if (isNaN(id)) {
            return NextResponse.json({ error: "Invalid pollId" }, { status: 400 });
        }

        const body: CreateReplyBody = await request.json();
        const text = typeof body.text === "string" ? body.text.trim() : "";
        const parentId = typeof body.parentId === "number" ? body.parentId : null;

        if (!text) {
            return NextResponse.json({ error: "Text is required" }, { status: 400 });
        }

        // Ensure poll exists and deadline hasn't passed
        const poll = await prisma.poll.findUnique({
            where: { id },
            select: { id: true, deadline: true, threadId: true },
        });

        if (!poll) {
            return NextResponse.json({ error: "Poll not found" }, { status: 404 });
        }

        if (new Date() > poll.deadline) {
            return NextResponse.json({ error: "Poll is closed" }, { status: 403 });
        }

        const created = await prisma.post.create({
            data: {
                text,
                authorId: user.userId,
                pollId: parentId ? null : id,          // links to poll instead of thread
                parentId: parentId ?? null,
                ...(poll.threadId != null && { threadId: poll.threadId }),
            },
            include: {
                author: { select: { id: true, username: true, avatarUrl: true } },
            },
        });

        const adminUser = await prisma.user.findFirst({
            where: { role: "ADMIN" },
            select: { id: true },
        });

        const moderationResult = autoFlagPost(created.text);

        if (moderationResult.shouldFlag && adminUser) {
            await prisma.report.create({
                data: {
                    reason: moderationResult.reason!,
                    explanation: moderationResult.explanation,
                    reportedById: adminUser.id,
                    postTargetId: created.id,
                },
            });
        }

        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: "Couldn't create reply" }, { status: 500 });
    }
});