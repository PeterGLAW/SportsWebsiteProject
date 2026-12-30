import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";
import { Sentiment } from "@prisma/client";

//api/threads/[id]/posts/[postId]
//Finds posts id under a certain Thread
export async function GET(request:NextRequest,{params}: {params: Promise<{ threadId: string,postId:string }>}) {
    try{
        const {threadId, postId} = await params;
        const id = Number(postId);
        const thread_id = Number(threadId);
        if (isNaN(id) || isNaN(thread_id)) {
            return NextResponse.json(
            { error: "Invalid post ID" },
            { status: 400 }
            );
        }

        const foundPost = await prisma.post.findUnique({
            where: { id: id, threadId: thread_id },
              include: {
                versions: true,
                author: true,
                thread: { select: { isHidden: true } },
                replies: {
                    include: {
                        author: true,
                    }
                }
            }
        });

        // Treat admin-hidden posts (or posts inside a hidden thread) as non-existent.
        if (!foundPost || foundPost.isHidden || foundPost.thread?.isHidden) {
            return NextResponse.json({ error: "Post not found" }, { status: 404 });
        }

        return NextResponse.json(foundPost);

    }catch(error){
        return NextResponse.json({error:"Failed to find Post",status: 500})
    }
}

type EditPostBody = {
  text: string;
};

export const PATCH = withAuth(async (request: NextRequest, user, context) => {
  try {
    const { postId } = await context.params
    const id = Number(postId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid postId" }, { status: 400 });
    }

    const body: EditPostBody = await request.json();
    const newText = typeof body.text === "string" ? body.text.trim() : "";

    if (!newText) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
        where: { id: id },
        select: { id: true, text: true, authorId: true, isHidden: true, threadId: true }, 
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Editing a hidden post is not allowed — the content is locked by admin.
    if (post.isHidden) {
      return NextResponse.json({ error: "This post has been hidden by an admin and cannot be edited" }, { status: 403 });
    }

    if (post.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.postVersion.create({
      data: {
        postId: post.id,
        text: post.text,
        editorId: user.userId,
      },
    });

    // Ensure we set translated text to ""
    const updated = await prisma.post.update({
      where: { id: id },
      data: { 
        text: newText,
        translatedText: "",
       },
    });

    // Reset sentiment on edit
    if (post.threadId) {
        await prisma.thread.update({
            where: { id: post.threadId },
            data: { sentiment: null },
        });
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't edit post" }, { status: 500 });
  }
});

export const DELETE = withAuth(async (_request, user, context) => {
  try {
    const { postId } = await context.params
    const id = Number(postId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid postId" }, { status: 400 });
    }

    const post = await prisma.post.findUnique({
        where: { id: id },
        select: { id: true, authorId: true, isHidden: true, threadId: true }, 
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    // Deleting a hidden post is not allowed — only an admin can restore or
    // permanently remove content that has been flagged.
    if (post.isHidden) {
      return NextResponse.json({ error: "This post has been hidden by an admin and cannot be deleted" }, { status: 403 });
    }

    if (post.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.post.delete({ where: { id: id } });

    // Reset sentiment on delete
    if (post.threadId) {
        await prisma.thread.update({
            where: { id: post.threadId },
            data: { sentiment: null },
        });
    }

    return NextResponse.json({ message: "Deleted" }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't delete post" }, { status: 500 });
  }
});