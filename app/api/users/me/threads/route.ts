import { prisma } from "@/prisma/db";
import { NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

export const GET = withAuth(async (_request, user) => {
  try {
    const threads = await prisma.thread.findMany({
      where: {
        authorId: user.userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        tags: true,      
        mainPost: true,  
      },
    });

    return NextResponse.json(threads, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: "Couldn't fetch your threads" },
      { status: 500 }
    );
  }
});