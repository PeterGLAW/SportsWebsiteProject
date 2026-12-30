import { prisma } from "@/prisma/db";
import { NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

export const GET = withAuth(async (_request, user) => {
  try {
    const posts = await prisma.post.findMany({
      where: {
        authorId: user.userId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(posts, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Couldn't fetch your posts" },
      { status: 500 }
    );
  }
});