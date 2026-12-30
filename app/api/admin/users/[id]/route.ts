import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAdmin } from "@/utils/middleware";

// PATCH /api/admin/users/[id]
// Body: { "action": "ban" | "unban" }
//
// Banning requires at least one PENDING report on content authored by the target
// user (a thread or post they wrote). This ensures bans are not arbitrary.
export const PATCH = withAdmin(async (request: NextRequest, _admin, context) => {
  try {
    const { id } = await context.params; // due to the version of Next used here
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }

    const body = await request.json();
    const { action } = body;

    if (action !== "ban" && action !== "unban") { // invalid action has been requested
      return NextResponse.json(
        { error: "action must be 'ban' or 'unban'" },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true, role: true, status: true, username: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Admins cannot be banned
    // (perhaps later, there'll be a condition that to ban an admin,
    // an admin needs the approval or at least 3/5/... other admins)
    if (target.role === "ADMIN") {
      return NextResponse.json(
        { error: "Cannot ban an admin account" },
        { status: 403 }
      );
    }

    if (action === "ban") {
      if (target.status === "BANNED") {
        return NextResponse.json(
          { error: "User is already banned" },
          { status: 409 }
        );
      }

      // Require at least one PENDING report on the user's own threads or posts.
      // Reports reference content (threads/posts), not users directly, so we
      // traverse via the author relationship.
      const pendingReportCount = await prisma.report.count({
        where: {
          status: "PENDING",
          OR: [
            { threadTarget: { authorId: targetId } },
            { postTarget: { authorId: targetId } },
          ],
        },
      });

      if (pendingReportCount === 0) {
        return NextResponse.json(
          { error: "Cannot ban a user with no pending reports" },
          { status: 422 }
        );
      }
    } else {
      // action === "unban"
      if (target.status === "ACTIVE") {
        return NextResponse.json(
          { error: "User is not banned" },
          { status: 409 }
        );
      }
    }

    let updated;

    if (action === "unban") {
      // Unban and delete all unban requests atomically so the queue
      // stays clean after a direct admin unban from the profile page.
      const result = await prisma.$transaction(async (tx) => {
        const u = await tx.user.update({
          where: { id: targetId },
          data: { status: "ACTIVE" },
          select: { id: true, username: true, email: true, role: true, status: true },
        });
        await tx.unbanRequest.updateMany({
          where: { userId: targetId },
          data: { status: "APPROVED" },
        });
        return u;
      });
      updated = result;
    } else {
      updated = await prisma.user.update({
        where: { id: targetId },
        data: { status: "BANNED" },
        select: { id: true, username: true, email: true, role: true, status: true },
      });
    }

    return NextResponse.json(updated, { status: 200 });
  } catch {
      return NextResponse.json(
        { error: "Internal Server Error" },
        { status: 500 }
      );
  }
});
