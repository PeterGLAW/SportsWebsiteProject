import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { InferenceClient } from "@huggingface/inference";
import { withAdmin } from "@/utils/middleware";

const AI_TOKEN = process.env.HUGGING_FACE_TOKEN;

const client = new InferenceClient(AI_TOKEN);

function mapScoreToToxicity(score: number) {
    if (score >= 0.9) return "T5";
    if (score >= 0.75) return "T4";
    if (score >= 0.5) return "T3";
    if (score >= 0.25) return "T2";
    return "T1";
}

function getVerdictLabel(score: number) {
    if (score >= 0.75) return "INAPPROPRIATE";
    if (score >= 0.4) return "UNSURE";
    return "APPROPRIATE";
}

function getExplanation(score: number) {
    if (score >= 0.75) {
        return "The AI detected strongly toxic or abusive language.";
    }
    if (score >= 0.4) {
        return "The AI detected potentially inappropriate language that should be reviewed by an admin.";
    }
    return "The AI did not detect strong signs of inappropriate language.";
}

export const POST = withAdmin(async (request: NextRequest, _admin, context) => {
    try {
        const { reportId } = await context.params;
        const id = Number(reportId);

        if (isNaN(id)) {
            return NextResponse.json(
                { error: "Invalid report id" },
                { status: 400 }
            );
        }

        const report = await prisma.report.findUnique({
            where: { id },
            include: {
                postTarget: {
                    include: {
                        author: true
                    }
                },
                threadTarget: {
                    include: {
                        author: true,
                        mainPost: true
                    }
                },
                verdict: true
            }
        });

        if (!report) {
            return NextResponse.json(
                { error: "Report not found" },
                { status: 404 }
            );
        }

        let targetText = "";
        let targetedUserId: number | null = null;
        let targetType = "";
        // Whether the reported content is currently hidden from regular users.
        // Admins see this to understand the content's current visibility state
        // (e.g. already hidden after a prior approval, or still live).
        let contentIsHidden = false;

        if (report.postTarget) {
            targetText = report.postTarget.text;
            targetedUserId = report.postTarget.authorId;
            targetType = "POST";
            contentIsHidden = report.postTarget.isHidden;
        } else if (report.threadTarget) {
            targetText =
                `${report.threadTarget.title}\n\n${report.threadTarget.mainPost?.text ?? ""}`.trim();
            targetedUserId = report.threadTarget.authorId;
            targetType = "THREAD";
            contentIsHidden = report.threadTarget.isHidden;
        } else {
            return NextResponse.json(
                { error: "Report has no valid target" },
                { status: 400 }
            );
        }

        const output = await client.textClassification({
            model: "unitary/toxic-bert",
            inputs: targetText,
            provider: "hf-inference"
        });

        const toxicResult = output.find(
            (item) => item.label.toLowerCase() === "toxic"
        );

        const score = toxicResult?.score ?? 0;
        const toxicity = mapScoreToToxicity(score);
        const verdictLabel = getVerdictLabel(score);
        const explanation = getExplanation(score);

        const savedVerdict = await prisma.verdict.upsert({
            where: { reportId: id },
            update: {
                reason: `${verdictLabel}: ${explanation} Score: ${score.toFixed(3)}`,
                toxicity,
                targetedUserId
            },
            create: {
                reportId: id,
                reason: `${verdictLabel}: ${explanation} Score: ${score.toFixed(3)}`,
                toxicity,
                targetedUserId: targetedUserId ?? undefined
            }
        });

        return NextResponse.json({
            reportId: report.id,
            status: report.status,
            targetType,
            targetText,
            // Lets the admin know whether the content is currently hidden
            // (e.g. already approved) or still visible to regular users.
            contentIsHidden,
            aiVerdict: verdictLabel,
            explanation,
            toxicity,
            score,
            verdict: savedVerdict
        });
    } catch (error) {
        console.log(error);
        return NextResponse.json(
            { error: "Failed to generate AI verdict" },
            { status: 500 }
        );
    }
})
