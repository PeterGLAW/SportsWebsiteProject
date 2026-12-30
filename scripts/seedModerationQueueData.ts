/**
 * seedModerationQueueData.ts
 *
 * Seeds the database with content specifically for testing the admin
 * Dismiss and Approve report moderation buttons.
 *
 * Creates five scenarios that together cover every meaningful code path:
 *
 *   A — Multi-report post (2 reporters)
 *       Tests that Approve/Dismiss fires a PATCH for every report in the
 *       group via Promise.all, not just the first one.
 *
 *   B — Multi-report thread (2 reporters)
 *       Tests the threadTarget code path in the PATCH handler
 *       (sets Thread.isHidden instead of Post.isHidden).
 *
 *   C — Single-report post, pre-seeded AI verdict (T1 / APPROPRIATE)
 *       The admin queue pre-populates the verdict panel from the DB without
 *       needing a live Hugging Face call.
 *
 *   D — Single-report post, no verdict
 *       Clean baseline: dismiss without touching content.
 *
 *   E — Single-report post, pre-seeded AI verdict (T5 / INAPPROPRIATE)
 *       High toxicity score causes this item to sort to the TOP of the
 *       queue (queue is ordered by toxicityRank descending).
 *
 * Idempotent — safe to run multiple times; existing records are skipped.
 *
 * Requires createUsers to have run first (needs "admin", "user", "user2").
 *
 * Run with:
 *   npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seedModerationQueueData.ts
 */

import { prisma } from "../prisma/db.js";
import { ReportReason, ToxicityScore } from "@prisma/client";

// ── helpers ──────────────────────────────────────────────────────────────────

function futureDate(days: number): Date {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
}

/** Returns an existing thread or creates a new one. */
async function upsertThread(title: string, authorId: number) {
    const existing = await prisma.thread.findFirst({ where: { title } });
    if (existing) return existing;
    return prisma.thread.create({
        data: { title, authorId, type: "GENERAL", closeAt: futureDate(60), isHidden: false },
    });
}

/** Returns an existing post (matched by text + threadId) or creates a new one. */
async function upsertPost(text: string, authorId: number, threadId: number, parentId?: number) {
    const existing = await prisma.post.findFirst({ where: { text, threadId } });
    if (existing) return existing;
    return prisma.post.create({
        data: { text, authorId, threadId, ...(parentId ? { parentId } : {}) },
    });
}

/** Creates a PENDING report only if one from this reporter for this target does not already exist. */
async function upsertReport({
    name,
    reason,
    explanation,
    reportedById,
    postTargetId,
    threadTargetId,
}: {
    name: string;
    reason: ReportReason;
    explanation: string;
    reportedById: number;
    postTargetId?: number;
    threadTargetId?: number;
}) {
    const existing = await prisma.report.findFirst({
        where: {
            name,
            reportedById,
            postTargetId: postTargetId ?? null,
            threadTargetId: threadTargetId ?? null,
        },
    });
    if (existing) return existing;
    return prisma.report.create({
        data: {
            name,
            reason,
            explanation,
            reportedById,
            postTargetId,
            threadTargetId,
        },
    });
}

/** Upserts a Verdict for a given reportId (keyed by reportId which is the PK). */
async function upsertVerdict(
    reportId: number,
    toxicity: ToxicityScore,
    reason: string,
    targetedUserId: number
) {
    await prisma.verdict.upsert({
        where: { reportId },
        update: { toxicity, reason, targetedUserId },
        create: { reportId, toxicity, reason, targetedUserId },
    });
}

// ── main seed ─────────────────────────────────────────────────────────────────

async function seed() {
    const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
    const user1 = await prisma.user.findFirst({ where: { username: "user" } });
    const user2 = await prisma.user.findFirst({ where: { username: "user2" } });

    if (!admin || !user1 || !user2) {
        console.error("Required users not found. Run createUsers first.");
        process.exit(1);
    }

    // ── Shared thread that hosts Scenarios A, C, D, E ────────────────────────
    const mainThread = await upsertThread(
        "[MODERATION TEST] Match Discussion — Contains Reportable Posts",
        user1.id
    );

    // ═══════════════════════════════════════════════════════════════════════
    // SCENARIO A — Multi-report toxic post (2 reporters → tests Promise.all)
    // ═══════════════════════════════════════════════════════════════════════
    const scenarioAPost = await upsertPost(
        "This is disgraceful officiating. The ref should be fired and banned for life. Absolute clown. [MODERATION TEST A]",
        user2.id,
        mainThread.id
    );

    const reportA1 = await upsertReport({
        name: "[MOD TEST] A1 — Toxic post (admin reporter)",
        reason: ReportReason.TOXICITY,
        explanation: "This comment is hostile and attacking a match official.",
        reportedById: admin.id,
        postTargetId: scenarioAPost.id,
    });

    const reportA2 = await upsertReport({
        name: "[MOD TEST] A2 — Toxic post (user2 reporter)",
        reason: ReportReason.INAPPROPRIATE,
        explanation: "Aggressive language not appropriate for a fan forum.",
        reportedById: user1.id,
        postTargetId: scenarioAPost.id,
    });

    console.log(`Scenario A seeded — post ${scenarioAPost.id}, reports ${reportA1.id} + ${reportA2.id}`);

    // ═══════════════════════════════════════════════════════════════════════
    // SCENARIO B — Multi-report spam thread (2 reporters → tests thread hiding)
    // ═══════════════════════════════════════════════════════════════════════
    const scenarioBThread = await upsertThread(
        "[MODERATION TEST B] Spam Thread — 2 Reports — Approve Hides Thread",
        user2.id
    );

    const reportB1 = await upsertReport({
        name: "[MOD TEST] B1 — Spam thread (user reporter)",
        reason: ReportReason.SPAM,
        explanation: "Thread appears to contain repeated spam links.",
        reportedById: user1.id,
        threadTargetId: scenarioBThread.id,
    });

    const reportB2 = await upsertReport({
        name: "[MOD TEST] B2 — Spam thread (admin reporter)",
        reason: ReportReason.OTHER,
        explanation: "Repeated off-topic posts, needs moderator review.",
        reportedById: admin.id,
        threadTargetId: scenarioBThread.id,
    });

    console.log(`Scenario B seeded — thread ${scenarioBThread.id}, reports ${reportB1.id} + ${reportB2.id}`);

    // ═══════════════════════════════════════════════════════════════════════
    // SCENARIO C — Single report + pre-seeded T1 verdict (APPROPRIATE)
    // Verdict panel should pre-populate from DB without a live AI call.
    // ═══════════════════════════════════════════════════════════════════════
    const scenarioCPost = await upsertPost(
        "Arsenal are looking strong this season, could easily win the league. [MODERATION TEST C]",
        user2.id,
        mainThread.id
    );

    const reportC1 = await upsertReport({
        name: "[MOD TEST] C1 — Low toxicity post (user reporter)",
        reason: ReportReason.TOXICITY,
        explanation: "Feels like provocative content targeting rival fans.",
        reportedById: user1.id,
        postTargetId: scenarioCPost.id,
    });

    await upsertVerdict(
        reportC1.id,
        ToxicityScore.T1,
        "APPROPRIATE: The AI did not detect strong signs of inappropriate language. Score: 0.041",
        user2.id
    );

    console.log(`Scenario C seeded — post ${scenarioCPost.id}, report ${reportC1.id}, verdict T1`);

    // ═══════════════════════════════════════════════════════════════════════
    // SCENARIO D — Single report, no verdict (clean dismiss test)
    // ═══════════════════════════════════════════════════════════════════════
    const scenarioDPost = await upsertPost(
        "City always bottles it in the second half of the season, never write them off though. [MODERATION TEST D]",
        user2.id,
        mainThread.id
    );

    const reportD1 = await upsertReport({
        name: "[MOD TEST] D1 — Off-topic post (user reporter)",
        reason: ReportReason.OTHER,
        explanation: "This post appears off-topic for the current thread.",
        reportedById: user1.id,
        postTargetId: scenarioDPost.id,
    });

    console.log(`Scenario D seeded — post ${scenarioDPost.id}, report ${reportD1.id}, no verdict`);

    // ═══════════════════════════════════════════════════════════════════════
    // SCENARIO E — Single report + pre-seeded T5 verdict (INAPPROPRIATE)
    // High toxicity rank causes this item to sort to the TOP of the queue.
    // ═══════════════════════════════════════════════════════════════════════
    const scenarioEPost = await upsertPost(
        "Tottenham supporters are deluded idiots who deserve every bit of misery they get. [MODERATION TEST E]",
        user2.id,
        mainThread.id
    );

    const reportE1 = await upsertReport({
        name: "[MOD TEST] E1 — Highly toxic post (user reporter)",
        reason: ReportReason.TOXICITY,
        explanation: "Targeted harassment toward a specific fan group.",
        reportedById: user1.id,
        postTargetId: scenarioEPost.id,
    });

    await upsertVerdict(
        reportE1.id,
        ToxicityScore.T5,
        "INAPPROPRIATE: The AI detected strongly toxic or abusive language. Score: 0.923",
        user2.id
    );

    console.log(`Scenario E seeded — post ${scenarioEPost.id}, report ${reportE1.id}, verdict T5`);

    // ─────────────────────────────────────────────────────────────────────
    console.log("\nAll moderation queue seed data inserted successfully.");
    console.log("Navigate to /admin/reports while logged in as 'admin' to test.");
}

seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
