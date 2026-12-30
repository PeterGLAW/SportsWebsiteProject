/**
 * seedUnbanAppealsData.ts
 *
 * Seeds the database with data for testing the admin Unban Appeals feature.
 *
 * Creates three scenarios:
 *
 *   A — bannedA (username: "banned_user_a")
 *       Has 2 PENDING unban appeals.
 *       Tests: admin can view, expand, approve/dismiss each one.
 *       On approve: user is unbanned, the other PENDING appeal is auto-dismissed.
 *
 *   B — bannedB (username: "banned_user_b")
 *       Has 1 PENDING + 1 already-DISMISSED appeal.
 *       Tests: status filter (switch between PENDING / DISMISSED views).
 *
 *   C — bannedC (username: "banned_user_c")
 *       Has 1 PENDING appeal.
 *       Tests: admin unbans directly from profile page
 *              → all appeals for this user must be deleted.
 *
 * Idempotent — safe to run multiple times; existing records are skipped.
 *
 * Requires createUsers to have run first (needs "admin" account).
 *
 * Run with:
 *   npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/seedUnbanAppealsData.ts
 */

import { prisma } from "../prisma/db.js";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;

async function upsertBannedUser(username: string, email: string) {
    const existing = await prisma.user.findFirst({ where: { username } });
    if (existing) return existing;
    return prisma.user.create({
        data: {
            username,
            email,
            passwordHash: await bcrypt.hash("test123", SALT_ROUNDS),
            role: "USER",
            status: "BANNED",
        },
    });
}

async function upsertUnbanRequest(
    userId: number,
    reason: string,
    status: "PENDING" | "APPROVED" | "DISMISSED",
    adminNote?: string
) {
    const existing = await prisma.unbanRequest.findFirst({
        where: { userId, reason },
    });
    if (existing) return existing;
    return prisma.unbanRequest.create({
        data: { userId, reason, status, adminNote: adminNote ?? null },
    });
}

async function seed() {
    // ── Scenario A: bannedA — 2 PENDING appeals ──────────────────────────────
    const bannedA = await upsertBannedUser("banned_user_a", "banned_a@test.com");

    const appealA1 = await upsertUnbanRequest(
        bannedA.id,
        "I have reflected on my behaviour and I sincerely apologise. I will follow community guidelines going forward. [TEST A1]",
        "PENDING"
    );
    const appealA2 = await upsertUnbanRequest(
        bannedA.id,
        "I believe my ban was a misunderstanding — my account may have been accessed by someone else. [TEST A2]",
        "PENDING"
    );
    console.log(
        `Scenario A: banned_user_a (id ${bannedA.id}) — appeals ${appealA1.id} + ${appealA2.id} (both PENDING)`
    );

    // ── Scenario B: bannedB — 1 PENDING + 1 DISMISSED appeal ─────────────────
    const bannedB = await upsertBannedUser("banned_user_b", "banned_b@test.com");

    const appealB1 = await upsertUnbanRequest(
        bannedB.id,
        "I understand the rules now and promise to keep my comments respectful. [TEST B — PENDING]",
        "PENDING"
    );
    const appealB2 = await upsertUnbanRequest(
        bannedB.id,
        "This was my first offence and I had no idea about the rules. [TEST B — DISMISSED]",
        "DISMISSED",
        "First appeal dismissed — insufficient explanation provided."
    );
    console.log(
        `Scenario B: banned_user_b (id ${bannedB.id}) — appeal ${appealB1.id} (PENDING) + ${appealB2.id} (DISMISSED)`
    );

    // ── Scenario C: bannedC — 1 PENDING appeal (manual unban test) ───────────
    const bannedC = await upsertBannedUser("banned_user_c", "banned_c@test.com");

    const appealC1 = await upsertUnbanRequest(
        bannedC.id,
        "I was banned for a post that was taken out of context. I request a second chance. [TEST C]",
        "PENDING"
    );
    console.log(
        `Scenario C: banned_user_c (id ${bannedC.id}) — appeal ${appealC1.id} (PENDING) [use profile Unban to delete it]`
    );

    console.log("\nAll unban appeal seed data inserted successfully.");
    console.log("Navigate to /admin/unban-appeals while logged in as 'admin' to test.");
}

seed()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
