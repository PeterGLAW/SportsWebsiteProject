import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";
import { autoFlagPost } from "@/utils/moderation";

type CreateReplyBody = {
  text: string;
  parentId?: number;
};

// GET /api/threads/[threadId]/posts
export async function GET(_request: NextRequest, context: any) {
  try {
    const { threadId } = await context.params;
    const id = Number(threadId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const posts = await prisma.post.findMany({
      where: { threadId: id, isHidden: false }, // exclude admin-hidden posts
      orderBy: { createdAt: "asc" },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } },
        replies: true,
      },
    });

    return NextResponse.json(posts, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't fetch posts" }, { status: 500 });
  }
}

// POST /api/threads/[threadId]/posts
export const POST = withAuth(async (request, user, context) => {
  try {
    const { threadId } = await context.params;
    const id = Number(threadId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const body: CreateReplyBody = await request.json();

    const text = typeof body.text === "string" ? body.text.trim() : "";

    const parentId = typeof body.parentId === "number" ? body.parentId : null;


    if (!text) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    // Ensure thread exists, is not hidden, and is still open.
    const thread = await prisma.thread.findUnique({
      where: { id: id },
      select: { id: true, closeAt: true, isHidden: true },
    });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    // Posting into a hidden thread is not allowed — the content is locked.
    if (thread.isHidden) {
      return NextResponse.json(
        { error: "This thread has been hidden by an admin and is not accepting new posts" },
        { status: 403 }
      );
    }

    const now = new Date();
    if (now > thread.closeAt) {
      return NextResponse.json(
        { error: "Thread is closed" },
        { status: 403 }
      );
    }

    const created = await prisma.post.create({
      data: {
        text,
        authorId: user.userId,  
        threadId: id,
        parentId: parentId ?? null
      },
      include: {
        author: { select: { id: true, username: true, avatarUrl: true } },
      },
    });

    const adminUser = await prisma.user.findFirst({
      where: { role: "ADMIN" },
      select: { id: true }
  });

    const moderationResult = autoFlagPost(created.text);

    if (moderationResult.shouldFlag) {
      await prisma.report.create({
          data: {
              reason: moderationResult.reason!,
              explanation: moderationResult.explanation,
              reportedById: adminUser!.id,
              postTargetId: created.id
          }
    });
}

    // Reset thread sentiment when new post is added
    await prisma.thread.update({
      where: { id: id },
      data: { sentiment: null },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Couldn't create reply" }, { status: 500 });
  }
});
