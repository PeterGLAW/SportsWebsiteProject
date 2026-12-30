import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAdmin } from "@/utils/middleware";

// Converts toxicity label to a numeric rank for sorting (higher = more severe)
function toxicityRank(toxicity: string | null | undefined) {
    switch (toxicity) {
        case "T5": return 5;
        case "T4": return 4;
        case "T3": return 3;
        case "T2": return 2;
        case "T1": return 1;
        default:   return 0;
    }
}

export const GET = withAdmin(async (request: NextRequest, _admin, context) => {
    try {
        // Fetch all pending reports, including who reported, what was reported, and the AI verdict
        const reports = await prisma.report.findMany({
            include: {
                reportedBy: true,
                postTarget: {
                    include: { author: true }
                },
                threadTarget: {
                    include: {
                        author: true,
                        mainPost: true
                    }
                },
                verdict: true
            },
            where: { status: "PENDING" }
        });

        // Group reports by their target (post or thread) so each target appears once in the queue
        const groupedMap = new Map();

        for (const report of reports) {
            const targetType = report.postTarget ? "POST" : report.threadTarget ? "THREAD" : null;
            const targetId = report.postTargetId ?? report.threadTargetId;

            if (!targetType || !targetId) continue;

            const key = `${targetType}-${targetId}`;

            // First time seeing this target — create a new group entry
            if (!groupedMap.has(key)) {
                groupedMap.set(key, {
                    targetType,
                    targetId,
                    reportCount: 0,
                    reports: [],
                    verdict: report.verdict,
                    toxicityRank: toxicityRank(report.verdict?.toxicity),
                    // Extract just the relevant content fields for display
                    content: report.postTarget
                        ? {
                              id: report.postTarget.id,
                              text: report.postTarget.text,
                              author: report.postTarget.author.username
                          }
                        : {
                              id: report.threadTarget!.id,
                              title: report.threadTarget!.title,
                              text: report.threadTarget!.mainPost?.text ?? "",
                              author: report.threadTarget!.author.username
                          }
                });
            }

            const existing = groupedMap.get(key);
            existing.reportCount += 1;
            existing.reports.push(report);

            // Keep the highest toxicity verdict across all reports for this target
            const currentRank = toxicityRank(report.verdict?.toxicity);
            if (currentRank > existing.toxicityRank) {
                existing.toxicityRank = currentRank;
                existing.verdict = report.verdict;
            }
        }

        // Sort queue: highest toxicity first, then by most reports as a tiebreaker
        const queue = Array.from(groupedMap.values()).sort((a, b) => {
            if (b.toxicityRank !== a.toxicityRank) {
                return b.toxicityRank - a.toxicityRank;
            }
            return b.reportCount - a.reportCount;
        });

        return NextResponse.json(queue);
    } catch (error) {
        console.log(error);
        return NextResponse.json(
            { error: "Failed to fetch report queue" },
            { status: 500 }
        );
    }
});