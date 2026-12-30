import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// api/threads/[threadId]/polls

type CreatePollBody = {
  question: string;
  deadline: string;
  options: string[];
};

// List polls under a thread
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const id = Number(threadId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const polls = await prisma.poll.findMany({
      where: { threadId: id },
      include: {
        options: true,
        replies: true,
        author: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(polls, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't fetch polls" }, { status: 500 });
  }
}

export const POST = withAuth(async (request: NextRequest, user, context) => {
  try {
    const { threadId } = await context.params;
    const id = Number(threadId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
    }

    const body: CreatePollBody = await request.json();
    const question = typeof body.question === "string" ? body.question.trim() : "";
    const deadline = new Date(body.deadline);
    const options = Array.isArray(body.options)
      ? body.options
          .map((option) => (typeof option === "string" ? option.trim() : ""))
          .filter((option) => option.length > 0)
      : [];

    if (!question) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    if (isNaN(deadline.getTime())) {
      return NextResponse.json({ error: "Invalid deadline" }, { status: 400 });
    }

    if (deadline <= new Date()) {
      return NextResponse.json(
        { error: "Deadline must be in the future" },
        { status: 400 }
      );
    }

    if (options.length < 2) {
      return NextResponse.json(
        { error: "At least 2 options are required" },
        { status: 400 }
      );
    }

    const foundThread = await prisma.thread.findUnique({
      where: { id: id },
      select: { id: true },
    });

    if (!foundThread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    const createdPoll = await prisma.poll.create({
      data: {
        question: question,
        deadline: deadline,
        authorId: user.userId,
        threadId: id,
        options: {
          create: options.map((option) => ({
            option: option,
          })),
        },
      },
      include: {
        options: true,
      },
    });

    return NextResponse.json(createdPoll, { status: 201 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't create poll" }, { status: 500 });
  }
});