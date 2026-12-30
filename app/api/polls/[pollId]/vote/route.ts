import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// api/polls/[pollId]/vote

type VoteBody = {
  optionId: number;
};

export const POST = withAuth(async (request: NextRequest, user, context) => {
  try {
    const { pollId } = await context.params;
    const id = Number(pollId);

    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid pollId" }, { status: 400 });
    }

    const body: VoteBody = await request.json();
    const optionId = Number(body.optionId);

    if (isNaN(optionId)) {
      return NextResponse.json({ error: "Invalid optionId" }, { status: 400 });
    }

    const poll = await prisma.poll.findUnique({
      where: { id: id },
      select: {
        id: true,
        deadline: true,
      },
    });

    if (!poll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    if (new Date() > poll.deadline) {
      return NextResponse.json(
        { error: "Voting is closed for this poll" },
        { status: 400 }
      );
    }

    const foundOption = await prisma.pollOption.findFirst({
      where: {
        id: optionId,
        pollId: id,
      },
      select: {
        id: true,
      },
    });

    if (!foundOption) {
      return NextResponse.json(
        { error: "Option does not belong to this poll" },
        { status: 400 }
      );
    }

    const existingVote = await prisma.pollVote.findUnique({
      where: {
        pollId_userId: {
          pollId: id,
          userId: user.userId,
        },
      },
    });

    if (existingVote) {
      return NextResponse.json(
        { error: "You have already voted in this poll" },
        { status: 400 }
      );
    }

    await prisma.pollVote.create({
      data: {
        pollId: id,
        optionId: optionId,
        userId: user.userId,
      },
    });

    await prisma.pollOption.update({
      where: { id: optionId },
      data: {
        votes: {
          increment: 1,
        },
      },
    });

    return NextResponse.json({ message: "Vote submitted" }, { status: 201 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't submit vote" }, { status: 500 });
  }
});