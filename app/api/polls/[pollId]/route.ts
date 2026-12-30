import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// api/polls/[pollId]

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ pollId: string }> }
) {
  try {
    const { pollId } = await params;
    const id = Number(pollId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid pollId" }, { status: 400 });
    }

    const foundPoll = await prisma.poll.findUnique({
      where: { id: id },
      include: {
        options: true,
        author: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (!foundPoll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    return NextResponse.json(foundPoll, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't fetch poll" }, { status: 500 });
  }
}

type EditPollBody = {
  question?: string;
  deadline?: string;
  options?: string[];
};

export const PATCH = withAuth(async (request: NextRequest, user, context) => {
  try {
    const { pollId } = await context.params;
    const id = Number(pollId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid pollId" }, { status: 400 });
    }

    const body: EditPollBody = await request.json();

    const poll = await prisma.poll.findUnique({
      where: { id: id },
      include: {
        options: true,
      },
    });

    if (!poll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    if (poll.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const voteCount = await prisma.pollVote.count({
      where: { pollId: id },
    });

    const updateData: {
      question?: string;
      deadline?: Date;
    } = {};

    if (body.question !== undefined) {
      const newQuestion =
        typeof body.question === "string" ? body.question.trim() : "";

      if (!newQuestion) {
        return NextResponse.json({ error: "Question is required" }, { status: 400 });
      }

      updateData.question = newQuestion;
    }

    if (body.deadline !== undefined) {
      const newDeadline = new Date(body.deadline);

      if (isNaN(newDeadline.getTime())) {
        return NextResponse.json({ error: "Invalid deadline" }, { status: 400 });
      }

      updateData.deadline = newDeadline;
    }

    if (body.options !== undefined) {
      if (voteCount > 0) {
        return NextResponse.json(
          { error: "Cannot edit options after voting has started" },
          { status: 400 }
        );
      }

      const cleanedOptions = Array.isArray(body.options)
        ? body.options
            .map((option) => (typeof option === "string" ? option.trim() : ""))
            .filter((option) => option.length > 0)
        : [];

      if (cleanedOptions.length < 2) {
        return NextResponse.json(
          { error: "At least 2 valid options are required" },
          { status: 400 }
        );
      }

      await prisma.poll.update({
        where: { id: id },
        data: updateData,
      });

      await prisma.pollOption.deleteMany({
        where: { pollId: id },
      });

      await prisma.pollOption.createMany({
        data: cleanedOptions.map((option) => ({
          option: option,
          pollId: id,
        })),
      });

      const updatedPoll = await prisma.poll.findUnique({
        where: { id: id },
        include: {
          options: true,
          author: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
      });

      return NextResponse.json(updatedPoll, { status: 200 });
    }

    const updatedPoll = await prisma.poll.update({
      where: { id: id },
      data: updateData,
      include: {
        options: true,
        author: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    return NextResponse.json(updatedPoll, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't edit poll" }, { status: 500 });
  }
});

export const DELETE = withAuth(async (_request, user, context) => {
  try {
    const { pollId } = await context.params;
    const id = Number(pollId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid pollId" }, { status: 400 });
    }

    const poll = await prisma.poll.findUnique({
      where: { id: id },
      select: {
        id: true,
        authorId: true,
      },
    });

    if (!poll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    if (poll.authorId !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.poll.delete({
      where: { id: id },
    });

    return NextResponse.json({ message: "Deleted" }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't delete poll" }, { status: 500 });
  }
});