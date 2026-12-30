import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

// api/polls/[pollId]/results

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
      },
    });

    if (!foundPoll) {
      return NextResponse.json({ error: "Poll not found" }, { status: 404 });
    }

    const totalVotes = foundPoll.options.reduce((sum, option) => sum + option.votes, 0);

    const results = {
      id: foundPoll.id,
      question: foundPoll.question,
      deadline: foundPoll.deadline,
      totalVotes: totalVotes,
      options: foundPoll.options.map((option) => ({
        id: option.id,
        option: option.option,
        votes: option.votes,
        percentage:
          totalVotes === 0 ? 0 : Number(((option.votes / totalVotes) * 100).toFixed(2)),
      })),
    };

    return NextResponse.json(results, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ error: "Couldn't fetch results" }, { status: 500 });
  }
}