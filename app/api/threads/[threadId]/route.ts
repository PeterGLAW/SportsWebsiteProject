import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

//api/threads/[id]
export async function GET(request:NextRequest,{params}: {params: Promise<{ threadId: string }>}) {
    try{
        const {threadId} = await params;
        const threadId_2 = Number(threadId);
        if (isNaN(threadId_2)) {
            return NextResponse.json(
            { error: "Invalid thread ID" },
            { status: 400 }
            );
        }

        const foundThread = await prisma.thread.findUnique({
            where: { id: threadId_2 },
            include:{
              posts: {
                include: {
                  author: true,
                  replies: true,
                },
              },
              author:true,
              tags:true,
              polls:{
                include:{
                  options:true,
                  replies:true,
                  author:true
                }
              },
            },
        });

        // Treat admin-hidden threads as if they don't exist for regular users.
        if (!foundThread || foundThread.isHidden) {
            return NextResponse.json({ error: "Thread not found" }, { status: 404 });
        }

        return NextResponse.json(foundThread);

    }catch(error){
        return NextResponse.json({error:"Failed to find thread",status: 500})
    }
}

export const PATCH = withAuth(async (request: NextRequest, user, context: { params: Promise<{ threadId: string }> }) => {
  type EditThreadBody = {
    title?: string;
    tags?: string[];
  };

  try {
    const { threadId: threadIdParam } = await context.params;
    const threadId = Number(threadIdParam);

    if (isNaN(threadId)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const body: EditThreadBody = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : undefined;

    const tagsInput = Array.isArray(body.tags) ? body.tags : undefined;

    if (!title && !tagsInput) {
      return NextResponse.json(
        { error: "Nothing to update" },
        { status: 400 }
      );
    }

    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      select: { id: true, authorId: true, isHidden: true },
    });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    // Editing a hidden thread is not allowed — the content is locked.
    if (thread.isHidden) {
      return NextResponse.json({ error: "This thread has been hidden by an admin and cannot be edited" }, { status: 403 });
    }

    if (thread.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updateData: any = {};

    if (title) {
      updateData.title = title;
    }

    if (tagsInput) {
      const tags = [...new Set(
        tagsInput
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.toLowerCase().trim())
          .filter(Boolean)
      )];

      updateData.tags = {
        set: [],
        connectOrCreate: tags.map((name) => ({
          where: { name },
          create: { name },
        })),
      };
    }

    const updated = await prisma.thread.update({
      where: { id: threadId },
      data: updateData,
      include: {
        tags: true,
        mainPost: true,
      },
    });

    return NextResponse.json(updated, { status: 200 });

  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { error: "Couldn't update thread" },
      { status: 500 }
    );
  }
});

export const DELETE = withAuth(async (_request, user, context) => {
  try {
    const { threadId: threadIdParam } = await context.params;
    const threadId = Number(threadIdParam);

    if (isNaN(threadId)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const thread = await prisma.thread.findUnique({
      where: { id: threadId },
      select: { id: true, authorId: true, isHidden: true },
    });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    // Deleting a hidden thread is not allowed — only an admin can restore or
    // permanently remove content that has been flagged.
    if (thread.isHidden) {
      return NextResponse.json({ error: "This thread has been hidden by an admin and cannot be deleted" }, { status: 403 });
    }

    if (thread.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.thread.delete({ where: { id: threadId } });

    return NextResponse.json({ message: "Deleted" }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't delete thread" }, { status: 500 });
  }
});