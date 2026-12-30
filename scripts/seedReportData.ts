/**
 * seedReportData.ts
 *
 * Seeds the database with content specifically for testing the report feature.
 *
 * Creates:
 *   - A thread authored by user2 that is openly reportable (GENERAL, visible)
 *   - A thread authored by user  that has posts from user2 (reportable posts)
 *   - A thread with nested replies so inline-post reporting can be tested
 *   - Several pre-existing reports in PENDING state so the admin queue is non-empty
 *
 * Requires users "admin", "user", "user2" to already exist (run createUsers first).
 *
 * Run with:
 *   npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seedReportData.ts
 */

import { prisma } from "../prisma/db.js";

function futureDate(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
}

async function seed() {
    // ── look up existing users ────────────────────────────────────────────────
    const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
    const user1 = await prisma.user.findFirst({ where: { username: "user" } });
    const user2 = await prisma.user.findFirst({ where: { username: "user2" } });

    if (!admin || !user1 || !user2) {
        console.error("Required users not found. Run createUsers.js first.");
        process.exit(1);
    }

    // ════════════════════════════════════════════════════════════════════════
    //  THREAD 1 — reportable thread (authored by user2)
    //  Test: log in as user1 or admin and click Report on this thread from the
    //        discussions list OR from inside the thread view.
    // ════════════════════════════════════════════════════════════════════════

    let spamThread = await prisma.thread.findFirst({
        where: { title: "[REPORT TEST] Spam Predictions — Click Report on This Thread" },
    });
    if (!spamThread) {
        spamThread = await prisma.thread.create({
            data: {
                title: "[REPORT TEST] Spam Predictions — Click Report on This Thread",
                authorId: user2.id,
                type: "GENERAL",
                closeAt: futureDate(30),
                isHidden: false,
            },
        });
    }

    // Posts on this thread that are also individually reportable
    const spamPosts = [
        { text: "Buy cheap match tickets here → totally-not-a-scam.com [REPORT THIS POST - SPAM]", authorId: user2.id },
        { text: "Great odds on tonight's game, click my profile link [REPORT THIS POST - SPAM]", authorId: user2.id },
        { text: "I've been tracking every match this season and the fix is obvious [REPORT THIS POST - INAPPROPRIATE]", authorId: user2.id },
    ];
    for (const p of spamPosts) {
        const existing = await prisma.post.findFirst({
            where: { text: p.text, threadId: spamThread.id },
        });
        if (!existing) {
            await prisma.post.create({
                data: { text: p.text, authorId: p.authorId, threadId: spamThread.id },
            });
        }
    }

    // ════════════════════════════════════════════════════════════════════════
    //  THREAD 2 — normal thread with a toxic post inside it
    //  Test: open this thread, find the toxic post in the list and click Report
    //        directly on it (tests the inline-post report button via PostsWrapper).
    // ════════════════════════════════════════════════════════════════════════

    let normalThread = await prisma.thread.findFirst({
        where: { title: "[REPORT TEST] PL Discussion — Contains a Toxic Post Inside" },
    });
    if (!normalThread) {
        normalThread = await prisma.thread.create({
            data: {
                title: "[REPORT TEST] PL Discussion — Contains a Toxic Post Inside",
                authorId: user1.id,
                type: "GENERAL",
                closeAt: futureDate(30),
                isHidden: false,
            },
        });
    }

    const normalPosts = [
        { text: "Arsenal have been really impressive this season — solid at the back and quick on the break.", authorId: user1.id },
        { text: "Totally agree. Their midfield balance has improved massively.", authorId: admin.id },
        { text: "This referee is an absolute disgrace and should be banned for life. Corrupt piece of garbage. [REPORT THIS POST - TOXICITY]", authorId: user2.id },
        { text: "Let's keep it civil — I do think the decision was wrong but these things happen.", authorId: user1.id },
        { text: "VAR should have overturned it regardless. The angle they showed was misleading.", authorId: admin.id },
    ];
    let prevPost: { id: number } | null = null;
    for (const p of normalPosts) {
        const existing = await prisma.post.findFirst({
            where: { text: p.text, threadId: normalThread.id },
        });
        if (!existing) {
            prevPost = await prisma.post.create({
                data: { text: p.text, authorId: p.authorId, threadId: normalThread.id },
            });
        } else {
            prevPost = existing;
        }
    }

    // ════════════════════════════════════════════════════════════════════════
    //  THREAD 3 — thread with nested replies
    //  Test: open this thread and use the Report button on a nested reply
    //        (tests that threadId is correctly forwarded through renderPostsAndReplies).
    // ════════════════════════════════════════════════════════════════════════

    let nestedThread = await prisma.thread.findFirst({
        where: { title: "[REPORT TEST] Nested Reply Thread — Report a Reply Inside" },
    });
    if (!nestedThread) {
        nestedThread = await prisma.thread.create({
            data: {
                title: "[REPORT TEST] Nested Reply Thread — Report a Reply Inside",
                authorId: admin.id,
                type: "GENERAL",
                closeAt: futureDate(30),
                isHidden: false,
            },
        });
    }

    // Top-level post
    let topPost = await prisma.post.findFirst({
        where: { text: "Which team has the best chance in the Champions League this season?", threadId: nestedThread.id },
    });
    if (!topPost) {
        topPost = await prisma.post.create({
            data: {
                text: "Which team has the best chance in the Champions League this season?",
                authorId: user1.id,
                threadId: nestedThread.id,
            },
        });
    }

    // Direct reply to the top-level post
    let reply1 = await prisma.post.findFirst({
        where: { text: "Real Madrid. They always find a way in this competition.", threadId: nestedThread.id },
    });
    if (!reply1) {
        reply1 = await prisma.post.create({
            data: {
                text: "Real Madrid. They always find a way in this competition.",
                authorId: user2.id,
                threadId: nestedThread.id,
                parentId: topPost.id,
            },
        });
    }

    // Nested reply (a reply to the reply) — this is the one to report
    const nestedReplyText = "Anyone who picks Real is a deluded glory-hunting clown. [REPORT THIS NESTED REPLY - TOXICITY]";
    const existingNestedReply = await prisma.post.findFirst({
        where: { text: nestedReplyText, threadId: nestedThread.id },
    });
    if (!existingNestedReply) {
        await prisma.post.create({
            data: {
                text: nestedReplyText,
                authorId: user2.id,
                threadId: nestedThread.id,
                parentId: reply1.id,
            },
        });
    }

    console.log("Report-test threads and posts seeded.");

    // ════════════════════════════════════════════════════════════════════════
    //  PRE-EXISTING REPORTS — populate the admin queue so it is non-empty
    //  These let you verify the admin dashboard works without having to submit
    //  reports yourself first.
    // ════════════════════════════════════════════════════════════════════════

    // Pick one post from the spam thread to pre-report
    const spamPostForReport = await prisma.post.findFirst({
        where: { threadId: spamThread.id, authorId: user2.id },
    });

    if (spamPostForReport) {
        const existingPostReport = await prisma.report.findFirst({
            where: { postTargetId: spamPostForReport.id, reportedById: admin.id },
        });
        if (!existingPostReport) {
            await prisma.report.create({
                data: {
                    reason: "SPAM",
                    explanation: "This post is advertising a third-party ticket site.",
                    reportedById: admin.id,
                    postTargetId: spamPostForReport.id,
                },
            });
        }
    }

    // Pre-report the spam thread itself (reported by user1)
    const existingThreadReport = await prisma.report.findFirst({
        where: { threadTargetId: spamThread.id, reportedById: user1.id },
    });
    if (!existingThreadReport) {
        await prisma.report.create({
            data: {
                reason: "SPAM",
                explanation: "The entire thread is a spam campaign.",
                reportedById: user1.id,
                threadTargetId: spamThread.id,
            },
        });
    }

    // Pre-report the toxic post in Thread 2 (reported by user1)
    const toxicPost = await prisma.post.findFirst({
        where: {
            threadId: normalThread.id,
            text: { contains: "REPORT THIS POST - TOXICITY" },
        },
    });
    if (toxicPost) {
        const existingToxicReport = await prisma.report.findFirst({
            where: { postTargetId: toxicPost.id, reportedById: user1.id },
        });
        if (!existingToxicReport) {
            await prisma.report.create({
                data: {
                    reason: "TOXICITY",
                    explanation: "Insulting and abusive language directed at a match official.",
                    reportedById: user1.id,
                    postTargetId: toxicPost.id,
                },
            });
        }
    }

    console.log("Pre-existing reports seeded (admin queue populated).");
    console.log("\nAll report seed data inserted successfully.");
    console.log("\nTest accounts:");
    console.log("  Username: user    (report content as this user)");
    console.log("  Username: user2   (owns the reportable content)");
    console.log("  Username: admin   (view/action the admin report queue)");
}

seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
