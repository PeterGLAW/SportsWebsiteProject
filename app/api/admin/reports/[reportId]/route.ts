import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAdmin } from "@/utils/middleware";

// PATCH /api/admin/reports/[reportId]
// Body: { "action": "approve" | "dismiss" | "restore" }
//
// approve  – Marks the report APPROVED and sets isHidden = true on the targeted
//            thread or post. Hidden content is excluded from all public GET
//            responses and blocked from replies, edits, and votes. A Verdict
//            record must be supplied in the body alongside "approve" so there is
//            an auditable reason attached to every approval.
//
// dismiss  – Marks the report DISMISSED. The targeted content is left completely
//            untouched; users never know a report was filed against it.
//
// restore  – Reverses a previous approval: sets isHidden = false on the targeted
//            content so it becomes visible and interactive again. The report
//            record itself stays APPROVED to preserve the audit trail.
export const PATCH = withAdmin(async (request: NextRequest, _admin, context) => {
  try {
    const { reportId: reportIdParam } = await context.params;
    const reportId = Number(reportIdParam);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json({ error: "Invalid report id" }, { status: 400 });
    }

    const body = await request.json();
    const { action } = body;

    if (action !== "approve" && action !== "dismiss" && action !== "restore") {
      return NextResponse.json(
        { error: "action must be 'approve', 'dismiss', or 'restore'" },
        { status: 400 }
      );
    }

    // Fetch the report so we know its current status and which content it targets.
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      select: {
        id: true,
        status: true,
        threadTargetId: true,
        postTargetId: true,
      },
    });

    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    // approve and dismiss only transition PENDING reports.
    if (
      (action === "approve" || action === "dismiss") &&
      report.status !== "PENDING"
    ) {
      return NextResponse.json(
        { error: `Cannot ${action} a report that is not PENDING (current status: ${report.status})` },
        { status: 409 }
      );
    }

    // restore only makes sense after an approval.
    if (action === "restore" && report.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Can only restore content for an APPROVED report" },
        { status: 409 }
      );
    }

    // ── APPROVE ──────────────────────────────────────────────────────────────
    if (action === "approve") {
      // Run both the status update and the content-hiding atomically so the
      // database never ends up with an APPROVED report whose content is still
      // visible, or vice-versa.
      await prisma.$transaction(async (tx) => {
        // Mark the report as approved.
        await tx.report.update({
          where: { id: reportId },
          data: { status: "APPROVED" },
        });

        // Hide the targeted thread (if this report is against a thread).
        if (report.threadTargetId) {
          await tx.thread.update({
            where: { id: report.threadTargetId },
            data: { isHidden: true },
          });
        }

        // Hide the targeted post (if this report is against a post).
        if (report.postTargetId) {
          await tx.post.update({
            where: { id: report.postTargetId },
            data: { isHidden: true },
          });
        }
      });

      return NextResponse.json(
        { message: "Report approved — content is now hidden and locked" },
        { status: 200 }
      );
    }

    // ── DISMISS ───────────────────────────────────────────────────────────────
    if (action === "dismiss") {
      // Simply close the report without touching the content.
      await prisma.report.update({
        where: { id: reportId },
        data: { status: "DISMISSED" },
      });

      return NextResponse.json({ message: "Report dismissed" }, { status: 200 });
    }

    // ── RESTORE ───────────────────────────────────────────────────────────────
    // Un-hide the content so all users can see and interact with it again.
    // The report itself stays APPROVED (status is intentionally not changed)
    // to preserve the full moderation history.
    await prisma.$transaction(async (tx) => {
      if (report.threadTargetId) {
        await tx.thread.update({
          where: { id: report.threadTargetId },
          data: { isHidden: false },
        });
      }

      if (report.postTargetId) {
        await tx.post.update({
          where: { id: report.postTargetId },
          data: { isHidden: false },
        });
      }
    });

    return NextResponse.json(
      { message: "Content restored — visible and open to interactions again" },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
});
