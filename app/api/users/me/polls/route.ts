import { prisma } from "@/prisma/db";
import { NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

export const GET = withAuth(async (_request, user) => {
  try {
    const polls = await prisma.poll.findMany({
      where: {
        authorId: user.userId,
      },
      include: {
        options: true,
        votes: true,
        thread: true
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(polls, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Couldn't fetch your polls" },
      { status: 500 }
    );
  }
});