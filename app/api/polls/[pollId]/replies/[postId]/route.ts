import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// PATCH /api/polls/[pollId]/replies/[postId]
export const PATCH = withAuth(async (request: NextRequest, user, context) => {
    try {
        const { postId } = await context.params;
        const id = Number(postId);

        if (isNaN(id)) {
            return NextResponse.json({ error: "Invalid postId" }, { status: 400 });
        }

        const body = await request.json();
        const newText = typeof body.text === "string" ? body.text.trim() : "";

        if (!newText) {
            return NextResponse.json({ error: "Text is required" }, { status: 400 });
        }

        const post = await prisma.post.findUnique({
            where: { id },
            select: { id: true, text: true, authorId: true, isHidden: true },
        });

        if (!post) {
            return NextResponse.json({ error: "Post not found" }, { status: 404 });
        }

        if (post.isHidden) {
            return NextResponse.json({ error: "This post has been hidden by an admin and cannot be edited" }, { status: 403 });
        }

        if (post.authorId !== user.userId) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        // Save version before editing
        await prisma.postVersion.create({
            data: {
                postId: post.id,
                text: post.text,
                editorId: user.userId,
            },
        });

        const updated = await prisma.post.update({
            where: { id },
            data: {
                text: newText,
                translatedText: "",
            },
        });

        return NextResponse.json(updated, { status: 200 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: "Couldn't edit reply" }, { status: 500 });
    }
});

// DELETE /api/polls/[pollId]/replies/[postId]
export const DELETE = withAuth(async (_request, user, context) => {
    try {
        const { postId } = await context.params;
        const id = Number(postId);

        if (isNaN(id)) {
            return NextResponse.json({ error: "Invalid postId" }, { status: 400 });
        }

        const post = await prisma.post.findUnique({
            where: { id },
            select: { id: true, authorId: true, isHidden: true },
        });

        if (!post) {
            return NextResponse.json({ error: "Post not found" }, { status: 404 });
        }

        if (post.isHidden) {
            return NextResponse.json({ error: "This post has been hidden by an admin and cannot be deleted" }, { status: 403 });
        }

        if (post.authorId !== user.userId) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }

        await prisma.post.delete({ where: { id } });

        return NextResponse.json({ message: "Deleted" }, { status: 200 });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ error: "Couldn't delete reply" }, { status: 500 });
    }
});