import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

// Return whether or not the user already follows the requested user
export const GET = withAuth(
  async (
    _request: NextRequest,
    user,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const { id } = await context.params;
      const targetId = Number(id);

      if (Number.isNaN(targetId)) {
        return NextResponse.json(
          { error: "Invalid target user id" },
          { status: 400 }
        );
      }

      const target = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true }
      });

      if (!target) {
        return NextResponse.json(
          { error: "Target user not found" },
          { status: 404 }
        );
      }

      const follow = await prisma.userFollow.findFirst({
        where: {
          followerId: user.userId,
          followingId: targetId
        }
      });

      return NextResponse.json(
        { following: !!follow },
        { status: 200 }
      );

    } catch {
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);

// Make the user follow the requested user
export const POST = withAuth(
  async (
    _request: NextRequest,
    user,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const { id } = await context.params;
      const targetId = Number(id);

      if (Number.isNaN(targetId)) {
        return NextResponse.json(
          { error: "Invalid target user id" },
          { status: 400 }
        );
      }

      if (targetId === user.userId) {
        return NextResponse.json(
          { error: "Cannot follow yourself" },
          { status: 400 }
        );
      }

      const target = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true }
      });

      if (!target) {
        return NextResponse.json(
          { error: "Target user not found" },
          { status: 404 }
        );
      }

      const existing = await prisma.userFollow.findFirst({
        where: {
          followerId: user.userId,
          followingId: targetId
        }
      });

      if (existing) {
        return NextResponse.json(
          { error: "Already following" },
          { status: 409 }
        );
      }

      const created = await prisma.userFollow.create({
        data: {
          followerId: user.userId,
          followingId: targetId
        }
      });

      return NextResponse.json(created, { status: 201 });

    } catch {
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);

// Make the user unfollow the requested user
export const DELETE = withAuth(
  async (
    _request: NextRequest,
    user,
    context: { params: Promise<{ id: string }> }
  ) => {
    try {
      const { id } = await context.params;
      const targetId = Number(id);

      if (Number.isNaN(targetId)) {
        return NextResponse.json(
          { error: "Invalid target user id" },
          { status: 400 }
        );
      }

      if (targetId === user.userId) {
        return NextResponse.json(
          { error: "Cannot unfollow yourself" },
          { status: 400 }
        );
      }

      const existing = await prisma.userFollow.findFirst({
        where: {
          followerId: user.userId,
          followingId: targetId
        }
      });

      if (!existing) {
        return NextResponse.json(
          { error: "Follow relationship not found" },
          { status: 404 }
        );
      }

      await prisma.userFollow.deleteMany({
        where: {
          followerId: user.userId,
          followingId: targetId
        }
      });

      return NextResponse.json(
        { message: "Unfollowed successfully" },
        { status: 200 }
      );

    } catch {
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
    }
  }
);