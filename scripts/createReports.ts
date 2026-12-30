import { prisma } from "../prisma/db.js";
import {ReportReason} from "@prisma/client";
type createReport = {
    name:string,
    reason: ReportReason,
    explanation:string,
    reportedById:number,
    threadTargetId:number | null,
    postTargetId:number | null
}

async function createReportIfNotExists({
    name,
    reason,
    explanation,
    reportedById,
    threadTargetId,
    postTargetId
}:createReport) {
    const existingReport = await prisma.report.findFirst({
        where: {
            name,
            reportedById,
            threadTargetId: threadTargetId ?? null,
            postTargetId: postTargetId ?? null
        }
    });

    if (existingReport) return;

    await prisma.report.create({
        data: {
            name,
            reason,
            explanation,
            reportedById,
            threadTargetId,
            postTargetId
        }
    });
}

async function createReports() {

    const user = await prisma.user.findFirst({
        where: { role: "USER" }
    });

    if (!user) {
        console.log("No user found. Run createUsers first.");
        return;
    }

    const reports = [
        {
            name: "Report 1",
            reason: ReportReason.TOXICITY,
            explanation: "Thread contains hostile comments.",
            threadTargetId: 1,
            postTargetId: null
        },
        {
            name: "Report 2",
            reason: ReportReason.SPAM,
            explanation: "Thread appears to be spam.",
            threadTargetId: 2,
            postTargetId: null
        },
        {
            name: "Report 3",
            reason: ReportReason.INAPPROPRIATE,
            explanation: "Post contains inappropriate language.",
            threadTargetId: null,
            postTargetId: 1
        },
        {
            name: "Report 4",
            reason: ReportReason.COPYRIGHT,
            explanation: "Post may contain copied content.",
            threadTargetId: null,
            postTargetId: 2
        },
        {
            name: "Report 5",
            reason: ReportReason.OTHER,
            explanation: "Post requires moderator review.",
            threadTargetId: null,
            postTargetId: 3
        }
    ];

    for (const report of reports) {
        await createReportIfNotExists({
            name: report.name,
            reason: report.reason,
            explanation: report.explanation,
            reportedById: user.id,
            threadTargetId: report.threadTargetId,
            postTargetId: report.postTargetId
        });
    }
}

async function startUp() {
    await createReports();
}

startUp()
