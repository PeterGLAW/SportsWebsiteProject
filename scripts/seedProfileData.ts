/**
 * seedProfileData.js
 *
 * Seeds data to test the profile page UI:
 *   - avatarUrl set on one user, absent on others (tests both avatar and initial placeholder)
 *   - favoriteTeam set on each user
 *   - follow relationships that cover every viewer scenario:
 *       • user  → follows admin   (user sees "Unfollow" on admin's profile)
 *       • user2 → follows admin   (admin has 2 followers)
 *       • admin → follows user    (user has 1 follower)
 *       NOTE: user2 does NOT follow user, so user sees "Follow" on user2's profile
 *
 * Run after createUsers.js and fetchTeams.js:
 *   node scripts/seedProfileData.js
 */

import { prisma } from "../prisma/db.js";

async function seed() {
    // ── look up users ────────────────────────────────────────────────────────
    const admin = await prisma.user.findUnique({ where: { username: "admin" } });
    const user  = await prisma.user.findUnique({ where: { username: "user" } });
    const user2 = await prisma.user.findUnique({ where: { username: "user2" } });

    if (!admin || !user || !user2) {
        console.error("Required users not found. Run createUsers.js first.");
        process.exit(1);
    }

    // ── look up teams ────────────────────────────────────────────────────────
    const arsenal   = await prisma.team.findFirst({ where: { tla: "ARS" } });
    const liverpool = await prisma.team.findFirst({ where: { tla: "LIV" } });
    const chelsea   = await prisma.team.findFirst({ where: { tla: "CHE" } });

    // Fallback: any team if a specific TLA isn't loaded
    const fallback  = await prisma.team.findFirst();

    // ── update users: avatar + favourite team ────────────────────────────────

    // admin — has an avatar URL (tests the <img> path on the profile)
    await prisma.user.update({
        where: { id: admin.id },
        data: {
            avatarUrl: "https://api.dicebear.com/7.x/thumbs/svg?seed=admin",
            favoriteTeamId: (arsenal ?? fallback)?.id ?? null,
        },
    });

    // user — no avatar (tests the letter-placeholder path)
    await prisma.user.update({
        where: { id: user.id },
        data: {
            avatarUrl: null,
            favoriteTeamId: (liverpool ?? fallback)?.id ?? null,
        },
    });

    // user2 — also no avatar, different team
    await prisma.user.update({
        where: { id: user2.id },
        data: {
            avatarUrl: null,
            favoriteTeamId: (chelsea ?? fallback)?.id ?? null,
        },
    });

    console.log("User profiles updated (avatar + favourite team).");

    // ── follow relationships ─────────────────────────────────────────────────
    // Helper: create a follow record only if it doesn't exist yet
    async function follow(followerId:number, followingId:number) {
        const exists = await prisma.userFollow.findFirst({
            where: { followerId, followingId },
        });
        if (!exists) {
            await prisma.userFollow.create({ data: { followerId, followingId } });
        }
    }

    await follow(user.id,  admin.id);   // user  → admin
    await follow(user2.id, admin.id);   // user2 → admin
    await follow(admin.id, user.id);    // admin → user
    // user2 does NOT follow user — intentional for "Follow" button test

    console.log("Follow relationships seeded.");
    console.log("\nResulting state:");
    console.log("  admin  — 2 followers (user, user2)   | 1 following (user)   | avatar: yes | team: Arsenal");
    console.log("  user   — 1 follower  (admin)          | 1 following (admin)  | avatar: no  | team: Liverpool");
    console.log("  user2  — 0 followers                  | 1 following (admin)  | avatar: no  | team: Chelsea");
}

seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
