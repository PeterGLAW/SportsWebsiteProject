/**
 * seedFeedData.ts
 *
 * Seeds rich, relevant data to exercise every category of the
 * GET /api/users/me/feed endpoint.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * What the feed aggregates (4 categories)
 * ════════════════════════════════════════════════════════════════════════════
 *
 *  A. "post"         – Top-level posts (parentId IS NULL) by the viewer
 *                      or users they follow, ordered by createdAt DESC.
 *
 *  B. "comment"      – Replies (parentId IS NOT NULL) where either:
 *                        • the parent post belongs to the viewer, OR
 *                        • the comment author is someone the viewer follows.
 *
 *  C. "match_update" – Completed matches (score IS NOT NULL) involving the
 *                      viewer's favouriteTeamId, ordered by updatedAt DESC.
 *
 *  D. "team_thread"  – Forum threads whose teamId equals the viewer's
 *                      favouriteTeamId, ordered by createdAt DESC.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * Pre-conditions (run these scripts first via startup.sh)
 * ════════════════════════════════════════════════════════════════════════════
 *
 *   1. createUsers.ts   – creates "admin", "user", "user2"
 *   2. fetchTeams.ts    – imports team rows (Arsenal ARS, Liverpool LIV, Chelsea CHE …)
 *   3. seedProfileData.ts – sets favouriteTeamId and follow relationships:
 *        admin (ARS) ← followed by user, user2
 *        user  (LIV) ← followed by admin
 *        user2 (CHE) ← not followed by anyone (yet; we add user2→user below)
 *
 * ════════════════════════════════════════════════════════════════════════════
 * After this script, the expected feed per user
 * ════════════════════════════════════════════════════════════════════════════
 *
 *  user (Liverpool fan, follows admin)
 *    A. admin's top-level posts  + user's own top-level posts
 *    B. Comments on user's posts + admin's comments on anything
 *    C. Liverpool match results
 *    D. Liverpool team threads
 *
 *  admin (Arsenal fan, follows user)
 *    A. user's top-level posts   + admin's own top-level posts
 *    B. Comments on admin's posts + user's comments on anything
 *    C. Arsenal match results
 *    D. Arsenal team threads
 *
 *  user2 (Chelsea fan, follows user after this script)
 *    A. user's top-level posts   + user2's own top-level posts
 *    B. Comments on user2's posts + user's comments on anything
 *    C. Chelsea match results
 *    D. Chelsea team threads
 *
 * ════════════════════════════════════════════════════════════════════════════
 * Idempotency
 * ════════════════════════════════════════════════════════════════════════════
 * Every create is guarded by a findFirst / upsert check, so re-running the
 * script after startup.sh will not insert duplicates.
 */

import { prisma } from "../prisma/db.js";
import { StageType } from "@prisma/client";

// ─── Date helpers ─────────────────────────────────────────────────────────────

/** Returns a Date N days before now (used for past match dates / post ages). */
function daysAgo(n: number): Date {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
}

/** Returns a Date N days after now (used for thread closeAt timestamps). */
function daysFromNow(n: number): Date {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d;
}

// ─── DB helpers ───────────────────────────────────────────────────────────────

/**
 * ensureFollow
 * Idempotently creates a follow relationship between two users.
 * Uses upsert so duplicate rows are never inserted.
 */
async function ensureFollow(followerId: number, followingId: number) {
    await prisma.userFollow.upsert({
        where: { followerId_followingId: { followerId, followingId } },
        update: {},
        create: { followerId, followingId },
    });
}

/**
 * getOrCreateThread
 * Returns the first thread matching the given title + authorId, or creates a
 * new one. This prevents duplicate threads when the script is re-run.
 *
 * @param title      – thread title (unique per author for our seed data)
 * @param authorId   – user who creates the thread
 * @param teamId     – links thread to a team (Category D data source)
 */
async function getOrCreateThread(
    title: string,
    authorId: number,
    teamId: number | null
) {
    const existing = await prisma.thread.findFirst({ where: { title, authorId } });
    if (existing) return existing;

    return prisma.thread.create({
        data: {
            title,
            authorId,
            // TEAM type when a teamId is provided, GENERAL otherwise
            type: teamId ? "TEAM" : "GENERAL",
            teamId,
            // Keep these threads open well into the future
            closeAt: daysFromNow(90),
            isHidden: false,
        },
    });
}

/**
 * createPostIfAbsent
 * Idempotently creates a post (top-level or reply).
 * Checks for an exact match on (text, authorId, threadId) before inserting.
 *
 * @param text      – post body
 * @param authorId  – author
 * @param threadId  – the thread this post belongs to
 * @param parentId  – if set, this is a reply (comment); otherwise top-level
 */
async function createPostIfAbsent(data: {
    text: string;
    authorId: number;
    threadId: number;
    parentId?: number | null;
}) {
    const existing = await prisma.post.findFirst({
        where: {
            text:     data.text,
            authorId: data.authorId,
            threadId: data.threadId,
        },
    });
    if (existing) return existing;

    return prisma.post.create({
        data: { ...data, parentId: data.parentId ?? null },
    });
}

/**
 * createMatchIfAbsent
 * Idempotently creates a completed match row (score IS NOT NULL).
 * Matches on homeTeamId + awayTeamId + utcDate to avoid duplicates.
 *
 * @param homeTeamId – id of the home team
 * @param awayTeamId – id of the away team
 * @param utcDate    – kick-off date (used as a natural unique key here)
 * @param score      – final score string, e.g. "2 - 1"
 * @param stage      – competition stage enum value
 * @param matchday   – matchday number (optional)
 */
async function createMatchIfAbsent(data: {
    homeTeamId: number;
    awayTeamId: number;
    utcDate: Date;
    score: string;
    stage: StageType;
    matchday?: number;
}) {
    const existing = await prisma.match.findFirst({
        where: {
            homeTeamId: data.homeTeamId,
            awayTeamId: data.awayTeamId,
            utcDate:    data.utcDate,
        },
    });
    if (existing) return existing;

    return prisma.match.create({ data });
}

// ─── Main seed function ───────────────────────────────────────────────────────

async function seed() {
    // ══════════════════════════════════════════════════════════════════════════
    // 0. Resolve required DB rows
    // ══════════════════════════════════════════════════════════════════════════

    // Users — these must already exist (created by createUsers.ts)
    const admin = await prisma.user.findUnique({ where: { username: "admin" } });
    const user  = await prisma.user.findUnique({ where: { username: "user"  } });
    const user2 = await prisma.user.findUnique({ where: { username: "user2" } });

    if (!admin || !user || !user2) {
        console.error("Required users not found. Run createUsers.ts first.");
        process.exit(1);
    }

    // Teams — these must already exist (imported by fetchTeams.ts)
    const arsenal   = await prisma.team.findFirst({ where: { tla: "ARS" } });
    const liverpool = await prisma.team.findFirst({ where: { tla: "LIV" } });
    const chelsea   = await prisma.team.findFirst({ where: { tla: "CHE" } });
    const mancity   = await prisma.team.findFirst({ where: { tla: "MCI" } });
    const manutd    = await prisma.team.findFirst({ where: { tla: "MUN" } });

    if (!arsenal || !liverpool || !chelsea) {
        console.error("Arsenal, Liverpool, or Chelsea not found. Run fetchTeams.ts first.");
        process.exit(1);
    }

    // Opponent fallbacks — if Man City / Man Utd weren't fetched, use Chelsea/Liverpool
    const oppForArsenal   = mancity   ?? chelsea;   // Arsenal opponent
    const oppForLiverpool = manutd    ?? mancity ?? chelsea; // Liverpool opponent
    const oppForChelsea   = mancity   ?? arsenal;   // Chelsea opponent

    console.log("Users and teams resolved.");

    // ══════════════════════════════════════════════════════════════════════════
    // 1. Ensure follow relationships and favourite teams
    //    (seedProfileData.ts sets most of these; we guard them here too so
    //     this script can be run standalone in test environments.)
    // ══════════════════════════════════════════════════════════════════════════

    // user  → follows admin  (user sees admin's content in their feed)
    // admin → follows user   (admin sees user's content in their feed)
    // user2 → follows user   (user2 sees user's content in their feed)
    await ensureFollow(user.id,  admin.id);
    await ensureFollow(admin.id, user.id);
    await ensureFollow(user2.id, user.id);

    // Favourite teams drive Categories C and D
    await prisma.user.update({ where: { id: admin.id }, data: { favoriteTeamId: arsenal.id   } });
    await prisma.user.update({ where: { id: user.id  }, data: { favoriteTeamId: liverpool.id } });
    await prisma.user.update({ where: { id: user2.id }, data: { favoriteTeamId: chelsea.id   } });

    console.log("Follow relationships and favourite teams confirmed.");

    // ══════════════════════════════════════════════════════════════════════════
    // 2. CATEGORY A — Top-level posts
    //    Posts where parentId IS NULL, by the viewer or a followed user.
    //
    //    • admin's posts → appear in user's feed  (user follows admin)
    //    • user's posts  → appear in admin's feed (admin follows user)
    //                   → appear in user2's feed  (user2 follows user)
    //    • user2's posts → appear in user2's own feed
    // ══════════════════════════════════════════════════════════════════════════

    // Shared general thread that hosts the Category A posts
    const generalThread = await getOrCreateThread(
        "Feed Test: General Football Discussion",
        admin.id,
        null  // no team → GENERAL type
    );

    // --- admin's top-level posts (show in "user"'s feed) ---------------------
    const adminPostTexts = [
        "Hot take: the Premier League is the most consistently entertaining league on the planet right now.",
        "Watching two top-six clubs go at it tonight. Should be an absolute cracker — both desperate for points.",
        "Players are playing way too many games this season. Fatigue is genuinely affecting the quality of football.",
        "My prediction: Arsenal clinch the title on the final day, edging out Liverpool on goal difference.",
        "Referee performance has to improve. Too many crucial decisions are going wrong at the worst possible moments.",
    ];

    const adminPosts = [];
    for (const text of adminPostTexts) {
        const p = await createPostIfAbsent({ text, authorId: admin.id, threadId: generalThread.id });
        adminPosts.push(p);
    }

    // --- user's top-level posts (show in "admin"'s and "user2"'s feeds) ------
    const userPostTexts = [
        "Liverpool's pressing intensity has been completely off the charts this month — teams can't handle it.",
        "Slot has taken this squad to a whole new level. The tactical evolution from last season is night and day.",
        "I still think Trent is the best right-back in world football. Change my mind.",
        "Anfield in a European knockout tie is genuinely one of the greatest experiences in sport.",
        "The squad depth Liverpool built this summer is absolutely paying dividends now — rotation is seamless.",
    ];

    const userPosts = [];
    for (const text of userPostTexts) {
        const p = await createPostIfAbsent({ text, authorId: user.id, threadId: generalThread.id });
        userPosts.push(p);
    }

    // --- user2's top-level posts (show in user2's own feed) ------------------
    const user2PostTexts = [
        "Chelsea's squad is far deeper than pundits give them credit for — the bench alone could win most leagues.",
        "Palmer is playing at a level that very few players in Europe can match right now. Generational talent.",
        "The ownership model is unusual but you simply cannot argue with the ambition behind it.",
    ];

    for (const text of user2PostTexts) {
        await createPostIfAbsent({ text, authorId: user2.id, threadId: generalThread.id });
    }

    console.log("Category A (top-level posts) seeded.");

    // ══════════════════════════════════════════════════════════════════════════
    // 3. CATEGORY B — Comments / replies
    //    Replies appear in the viewer's feed when either:
    //      B-1. The reply is on a post the viewer authored (parent.authorId = viewer)
    //      B-2. The reply was authored by someone the viewer follows
    //
    //    We seed both sub-cases for each test user.
    // ══════════════════════════════════════════════════════════════════════════

    // ── B-1 for "user" ── Comments ON user's posts (by user2 or admin)
    //    These appear in user's feed because user owns the parent posts.
    if (userPosts.length >= 4) {
        // user2 replies to user's post about pressing
        await createPostIfAbsent({
            text:     "Completely agree — Slot's pressing triggers are so well drilled. Opposition midfielders have nowhere to go.",
            authorId: user2.id,
            threadId: generalThread.id,
            parentId: userPosts[0].id,   // reply to "pressing" post
        });

        // admin replies to user's post about Trent
        await createPostIfAbsent({
            text:     "Trent's passing range is absolutely elite. The progressive distance per 90 is staggering.",
            authorId: admin.id,
            threadId: generalThread.id,
            parentId: userPosts[2].id,   // reply to "Trent" post
        });

        // user2 replies to user's post about Anfield
        await createPostIfAbsent({
            text:     "Was at Anfield for the semi-final last year. Nothing else comes close. Unreal atmosphere.",
            authorId: user2.id,
            threadId: generalThread.id,
            parentId: userPosts[3].id,   // reply to "Anfield" post
        });
    }

    // ── B-2 for "user" ── Comments BY admin (whom user follows)
    //    admin replies to user2's post — appears in user's feed because user follows admin.
    const user2CornerThread = await getOrCreateThread(
        "Feed Test: Chelsea Fan Corner",
        user2.id,
        chelsea.id
    );

    const user2CornerPost = await createPostIfAbsent({
        text:     "Chelsea's squad depth is genuinely scary. Five rotation players who'd start at most clubs.",
        authorId: user2.id,
        threadId: user2CornerThread.id,
    });

    await createPostIfAbsent({
        text:     "Agree on depth, but they need a settled first XI before the squad quality matters. Too much rotation.",
        authorId: admin.id,
        threadId: user2CornerThread.id,
        parentId: user2CornerPost.id,
    });

    // ── B-1 for "admin" ── Comments ON admin's posts (by user or user2)
    //    These appear in admin's feed because admin owns the parent posts.
    if (adminPosts.length >= 4) {
        // user replies to admin's "Premier League" post
        await createPostIfAbsent({
            text:     "100% agree — the intensity is what separates it from every other league. Nowhere to hide.",
            authorId: user.id,
            threadId: generalThread.id,
            parentId: adminPosts[0].id,  // reply to "hot take" post
        });

        // user replies to admin's "fatigue" post
        await createPostIfAbsent({
            text:     "Fatigue is a real issue — Liverpool rotated heavily in the cups specifically to manage this.",
            authorId: user.id,
            threadId: generalThread.id,
            parentId: adminPosts[2].id,  // reply to "fatigue" post
        });

        // user2 replies to admin's Arsenal prediction post
        await createPostIfAbsent({
            text:     "Arsenal on the final day?! I'd take that as a neutral — guaranteed drama.",
            authorId: user2.id,
            threadId: generalThread.id,
            parentId: adminPosts[3].id,  // reply to "prediction" post
        });
    }

    // ── B-2 for "admin" ── Comments BY user (whom admin follows)
    //    user replies to a user2 post — appears in admin's feed because admin follows user.
    const user2Post2 = await createPostIfAbsent({
        text:     "Can't wait for the London derby at the weekend — bragging rights absolutely on the line.",
        authorId: user2.id,
        threadId: generalThread.id,
    });

    await createPostIfAbsent({
        text:     "Liverpool vs Arsenal the week after is the bigger one for me. End-to-end is guaranteed.",
        authorId: user.id,
        threadId: generalThread.id,
        parentId: user2Post2.id,
    });

    // ── B-1 for "user2" ── Comments ON user2's posts
    //    user replies to user2's Chelsea post — appears in user2's feed.
    if (user2CornerPost) {
        await createPostIfAbsent({
            text:     "Depth only matters if the culture is right. Top squads need everyone pulling in the same direction.",
            authorId: user.id,
            threadId: user2CornerThread.id,
            parentId: user2CornerPost.id,
        });
    }

    // ── B-2 for "user2" ── Comments BY user (whom user2 follows)
    //    user comments somewhere — appears in user2's feed because user2 follows user.
    const arsenalThread = await getOrCreateThread(
        "Feed Test: Arsenal Fan Discussion",
        admin.id,
        arsenal.id
    );

    const arsenalPost = await createPostIfAbsent({
        text:     "Arteta's side look like genuine title contenders this season — the defensive structure is elite.",
        authorId: admin.id,
        threadId: arsenalThread.id,
    });

    // user commenting on the Arsenal thread (user2 follows user → appears in user2's feed as B-2)
    await createPostIfAbsent({
        text:     "Arsenal are the real deal this year. As a Liverpool fan that's painful to admit, but they're excellent.",
        authorId: user.id,
        threadId: arsenalThread.id,
        parentId: arsenalPost.id,
    });

    console.log("Category B (comments / replies) seeded.");

    // ══════════════════════════════════════════════════════════════════════════
    // 4. CATEGORY C — Completed match scores
    //    Any match with `score IS NOT NULL` and homeTeamId or awayTeamId
    //    matching the viewer's favouriteTeamId surfaces as a "match_update".
    //
    //    We seed matches for Arsenal (admin), Liverpool (user), Chelsea (user2).
    //    Dates are staggered so they appear at different positions in the feed.
    // ══════════════════════════════════════════════════════════════════════════

    const matchSeeds: {
        homeTeamId: number;
        awayTeamId: number;
        utcDate: Date;
        score: string;
        stage: StageType;
        matchday: number;
    }[] = [
        // ── Arsenal matches ─────────────────────────────────────────────────
        // Home win vs Liverpool (2-1)
        {
            homeTeamId: arsenal.id,
            awayTeamId: liverpool.id,
            utcDate:    daysAgo(5),
            score:      "2 - 1",
            stage:      "REGULAR_SEASON",
            matchday:   28,
        },
        // Away win at Man City/Chelsea (1-3)
        {
            homeTeamId: oppForArsenal.id,
            awayTeamId: arsenal.id,
            utcDate:    daysAgo(12),
            score:      "1 - 3",
            stage:      "REGULAR_SEASON",
            matchday:   27,
        },
        // Home win vs Chelsea (2-0)
        {
            homeTeamId: arsenal.id,
            awayTeamId: chelsea.id,
            utcDate:    daysAgo(19),
            score:      "2 - 0",
            stage:      "REGULAR_SEASON",
            matchday:   26,
        },

        // ── Liverpool matches ────────────────────────────────────────────────
        // Home win vs Chelsea (3-1)
        {
            homeTeamId: liverpool.id,
            awayTeamId: chelsea.id,
            utcDate:    daysAgo(8),
            score:      "3 - 1",
            stage:      "REGULAR_SEASON",
            matchday:   28,
        },
        // Away win at Man Utd/City (0-2)
        {
            homeTeamId: oppForLiverpool.id,
            awayTeamId: liverpool.id,
            utcDate:    daysAgo(15),
            score:      "0 - 2",
            stage:      "REGULAR_SEASON",
            matchday:   27,
        },
        // Home win vs Arsenal (2-1) — appears in both Liverpool fan's feed AND Arsenal fan's feed
        {
            homeTeamId: liverpool.id,
            awayTeamId: arsenal.id,
            utcDate:    daysAgo(22),
            score:      "2 - 1",
            stage:      "REGULAR_SEASON",
            matchday:   25,
        },

        // ── Chelsea matches ──────────────────────────────────────────────────
        // Home draw vs Man City/Arsenal (1-1)
        {
            homeTeamId: chelsea.id,
            awayTeamId: oppForChelsea.id,
            utcDate:    daysAgo(3),
            score:      "1 - 1",
            stage:      "REGULAR_SEASON",
            matchday:   29,
        },
        // Away loss at Liverpool (3-1, same match as above, already handles Liverpool side)
        // Away win at another side — fresh match
        {
            homeTeamId: manutd?.id ?? oppForChelsea.id,
            awayTeamId: chelsea.id,
            utcDate:    daysAgo(25),
            score:      "0 - 1",
            stage:      "REGULAR_SEASON",
            matchday:   24,
        },
    ];

    for (const m of matchSeeds) {
        await createMatchIfAbsent(m);
    }

    console.log("Category C (completed match scores) seeded.");

    // ══════════════════════════════════════════════════════════════════════════
    // 5. CATEGORY D — Team threads
    //    Threads with teamId = viewer's favouriteTeamId and isHidden = false.
    //    seedRichData.ts already creates some; we add focused ones here with
    //    clear titles so testers can identify them quickly.
    // ══════════════════════════════════════════════════════════════════════════

    const teamThreadSeeds: {
        title: string;
        teamId: number;
        authorId: number;
    }[] = [
        // Arsenal threads (appear in admin's feed)
        { title: "Feed Test: Arsenal Transfer Rumours — Summer 2026",         teamId: arsenal.id,   authorId: admin.id },
        { title: "Feed Test: Arsenal — Champions League Draw Reaction",        teamId: arsenal.id,   authorId: user.id  },
        { title: "Feed Test: Arsenal — Tactical Preview vs Liverpool",         teamId: arsenal.id,   authorId: user2.id },

        // Liverpool threads (appear in user's feed)
        { title: "Feed Test: Liverpool — Injury News & Squad Updates",         teamId: liverpool.id, authorId: user.id  },
        { title: "Feed Test: Liverpool — Match Preview vs Man City",           teamId: liverpool.id, authorId: admin.id },
        { title: "Feed Test: Liverpool — Post-Match Reaction Thread",          teamId: liverpool.id, authorId: user2.id },

        // Chelsea threads (appear in user2's feed)
        { title: "Feed Test: Chelsea — Manager's Pre-Match Press Conference",  teamId: chelsea.id,   authorId: user2.id },
        { title: "Feed Test: Chelsea — Summer Signings Discussion",            teamId: chelsea.id,   authorId: admin.id },
        { title: "Feed Test: Chelsea — Academy Prospects to Watch",            teamId: chelsea.id,   authorId: user.id  },
    ];

    for (const def of teamThreadSeeds) {
        const existing = await prisma.thread.findFirst({ where: { title: def.title } });
        if (!existing) {
            const thread = await prisma.thread.create({
                data: {
                    title:    def.title,
                    authorId: def.authorId,
                    type:     "TEAM",
                    teamId:   def.teamId,
                    closeAt:  daysFromNow(60),
                    isHidden: false,
                },
            });
            // Add a starter post so the thread is non-empty
            await prisma.post.create({
                data: {
                    text:     `Discussion thread: "${def.title}". Drop your thoughts below!`,
                    authorId: def.authorId,
                    threadId: thread.id,
                },
            });
        }
    }

    console.log("Category D (team threads) seeded.");

    // ══════════════════════════════════════════════════════════════════════════
    // Summary
    // ══════════════════════════════════════════════════════════════════════════
    console.log("\n✓ Feed seed data inserted successfully.");
    console.log("\nExpected feed content per user:");
    console.log(
        "  user   (Liverpool fan, follows admin) →\n" +
        "    A. admin's posts + user's own posts\n" +
        "    B. Comments ON user's posts + comments BY admin\n" +
        "    C. Liverpool match results\n" +
        "    D. Liverpool team threads"
    );
    console.log(
        "  admin  (Arsenal fan,   follows user ) →\n" +
        "    A. user's posts + admin's own posts\n" +
        "    B. Comments ON admin's posts + comments BY user\n" +
        "    C. Arsenal match results\n" +
        "    D. Arsenal team threads"
    );
    console.log(
        "  user2  (Chelsea fan,   follows user ) →\n" +
        "    A. user's posts + user2's own posts\n" +
        "    B. Comments ON user2's posts + comments BY user\n" +
        "    C. Chelsea match results\n" +
        "    D. Chelsea team threads"
    );
}

seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
