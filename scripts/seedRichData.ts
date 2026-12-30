/**
 * seedRichData.js
 *
 * Populates the database with rich, varied data to test the discussions pages:
 *   - /discussions         (thread list with type filter)
 *   - /discussions/[id]    (thread detail with posts)
 *
 * Covers these scenarios:
 *   - GENERAL, TEAM, MATCH threads that are open (visible)
 *   - Hidden threads (isHidden: true)  → must NOT appear in the list
 *   - Closed threads (closeAt in past) → must NOT appear in the list
 *   - Threads with tags
 *   - Threads with multiple posts (including replies)
 */

import { prisma } from "../prisma/db.js";
import { ThreadType} from "@prisma/client";
// ─── helpers ────────────────────────────────────────────────────────────────

function futureDate(days:number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
}

function pastDate(days:number) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d;
}

async function getTag(name:string) {
    name = name.toLowerCase().trim();
    return prisma.tag.upsert({
        where: { name },
        update: {},
        create: { name },
    });
}
type CreateThreadInput = {
    title: string;
    authorId: number;
    type: ThreadType;
    closeAt: Date;
    teamId?: number | null;
    matchId?: number | null;
    isHidden?: boolean;
    tagNames?: string[];
};
async function createThread({ title, authorId, type, closeAt, teamId, matchId, isHidden, tagNames }:CreateThreadInput) {
    const existing = await prisma.thread.findFirst({ where: { title, authorId } });
    if (existing) return existing;

    const tags = await Promise.all((tagNames || []).map(getTag));

    return prisma.thread.create({
        data: {
            title,
            authorId,
            type,
            closeAt,
            teamId: teamId ?? null,
            matchId: matchId ?? null,
            isHidden: isHidden ?? false,
            tags: { connect: tags.map((t) => ({ id: t.id })) },
        },
    });
}

type CreatePostType = {
    text: string;
    authorId: number;
    threadId: number;
    parentId?: number | null;
};

async function createPost({ text, authorId, threadId, parentId }:CreatePostType) {
    const existing = await prisma.post.findFirst({ where: { text, authorId, threadId } });
    if (existing) return existing;
    return prisma.post.create({
        data: { text, authorId, threadId, parentId: parentId ?? null },
    });
}

// ─── seed ───────────────────────────────────────────────────────────────────

async function seed() {
    // ── look up users ──────────────────────────────────────────────────────
    const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
    const user1 = await prisma.user.findFirst({ where: { username: "user" } });
    const user2 = await prisma.user.findFirst({ where: { username: "user2" } });

    if (!admin || !user1 || !user2) {
        console.error("Required users not found. Run createUsers.js first.");
        process.exit(1);
    }

    // ── look up teams for TEAM threads ────────────────────────────────────
    const teams = await prisma.team.findMany({ take: 10 });
    const teamMap = Object.fromEntries(teams.map((t) => [t.tla, t]));

    // ── look up a few open matches for MATCH threads ──────────────────────
    const openMatches = await prisma.match.findMany({
        where: { utcDate: { gte: new Date() } },
        take: 3,
        include: { homeTeam: true, awayTeam: true },
    });

    // ════════════════════════════════════════════════════════════════════════
    //  GENERAL THREADS
    // ════════════════════════════════════════════════════════════════════════

    const generalThreads = [
        {
            title: "Premier League Title Race 2025/26 — Who takes it home?",
            tags: ["premierleague", "titlerace", "prediction"],
            posts: [
                { author: user1, text: "Arsenal look unstoppable right now. If they keep this form for 10 more games, it's theirs." },
                { author: user2, text: "Man City always find a way in the second half of the season. Never write them off." },
                { author: admin, text: "利物浦的阵容深度让我担心——最近伤病太多了." },
                { author: user1, text: "Chelsea are quietly climbing. A few more wins and they're right back in the conversation." },
                { author: user2, text: "I'd back Arsenal at this stage. Their defence has been exceptional." },
            ],
        },
        {
            title: "Best Goal of the Season So Far?",
            tags: ["goals", "highlights", "premierleague"],
            posts: [
                { author: user1, text: "Saka's volley against Chelsea was absolutely filthy. Still can't believe that went in." },
                { author: user2, text: "For me it's Salah's solo run vs City. Took on four players and finished perfectly." },
                { author: admin, text: "That Palmer long-range screamer in the derby. Pure technique." },
                { author: user1, text: "Agreed on Palmer — the composure was unreal for a player his age." },
            ],
        },
        {
            title: "VAR Controversy Thread — Share Your Frustrations",
            tags: ["var", "referees", "controversy"],
            posts: [
                { author: user2, text: "The handball rule is completely inconsistent. How does anyone know what's deliberate anymore?" },
                { author: user1, text: "Had three VAR decisions go against us this month. Every single one was wrong." },
                { author: admin, text: "The PGMOL needs to publish full audio of all VAR communications. Transparency is the only fix." },
                { author: user2, text: "Semi-automated offside was supposed to speed things up. It's made it worse." },
                { author: user1, text: "At least they're admitting more errors now. Small step forward I suppose." },
                { author: admin, text: "The real issue is that the people making VAR decisions are ex-referees protecting the institution." },
            ],
        },
        {
            title: "Transfers: Biggest Disappointments This Season",
            tags: ["transfers", "signings", "analysis"],
            posts: [
                { author: user1, text: "I'm sorry but that £80m signing has barely played 600 minutes all season." },
                { author: user2, text: "Buying a winger when you already have three on the bench is just poor recruitment." },
                { author: admin, text: "The problem is agents and fee inflation. Clubs feel forced to overpay or miss out." },
                { author: user1, text: "Some of these wages are genuinely embarrassing for the level of performance." },
            ],
        },
        {
            title: "Predicting the Relegation Battle — Who Goes Down?",
            tags: ["relegation", "prediction", "premierleague"],
            posts: [
                { author: user2, text: "Burnley are already as good as gone unless something drastic changes." },
                { author: user1, text: "It's always the newly promoted sides that struggle most. No surprise there." },
                { author: admin, text: "The bottom six are separated by only 4 points — this is going to go to the final day." },
                { author: user2, text: "Whoever loses that six-pointer next weekend is in serious trouble." },
                { author: user1, text: "I think three of the bottom five stay up on goal difference alone." },
            ],
        },
        // ── CLOSED (should be invisible) ──────────────────────────────────
        {
            title: "[CLOSED] Pre-season Predictions Thread",
            tags: ["preseason", "predictions"],
            closed: true,
            posts: [
                { author: user1, text: "I said Arsenal would win the league and I'm sticking with it." },
                { author: user2, text: "City every year until proven otherwise." },
            ],
        },
        // ── HIDDEN (should be invisible) ──────────────────────────────────
        {
            title: "[HIDDEN] Toxic Post Thread",
            tags: ["flagged"],
            hidden: true,
            posts: [
                { author: user1, text: "This is some banned content that shouldn't be visible." },
            ],
        },
    ];
    type createThreadType = {
        title: string, 
        authorId: number, 
        type: ThreadType, 
        closeAt: Date, 
        tagNames: string[], 
    }
    for (const def of generalThreads) {
        const thread = await createThread({
            title: def.title,
            authorId: user1.id,
            type: "GENERAL",
            closeAt: def.closed ? pastDate(5) : futureDate(30),
            isHidden: def.hidden ?? false,
            tagNames: def.tags,
        });

        for (const p of def.posts || []) {
            await createPost({ text: p.text, authorId: p.author.id, threadId: thread.id });
        }
    }

    console.log("GENERAL threads seeded.");

    // ════════════════════════════════════════════════════════════════════════
    //  TEAM THREADS
    // ════════════════════════════════════════════════════════════════════════

    const teamDefs = [
        {
            tla: "ARS",
            title: "Arsenal FC Official Fan Thread",
            tags: ["arsenal", "fans", "gunners"],
            posts: [
                { author: user1, text: "The Saka and Martinelli partnership on the wings is genuinely world-class." },
                { author: user2, text: "We need a proper backup striker. One injury and we're blunt up front." },
                { author: admin, text: "Arteta's build-up play is some of the best in Europe right now." },
                { author: user1, text: "The Emirates atmosphere has been incredible this season. Proper title-winning crowd." },
                { author: user2, text: "Our away form is the concern — too many 0-0s we should be winning." },
            ],
        },
        {
            tla: "LIV",
            title: "Liverpool FC — Post-Match Reactions",
            tags: ["liverpool", "reds", "anfield"],
            posts: [
                { author: user2, text: "Slot has this team playing with more control than Klopp in his last season." },
                { author: user1, text: "Salah still doing Salah things. Glad the contract drama is behind us." },
                { author: admin, text: "The midfield is unrecognisable from two seasons ago — so much more energy." },
                { author: user2, text: "Alisson is still one of the top three keepers in the world. Absolutely vital." },
                { author: user1, text: "Losing at home to Fulham was a big blow. Can't have dropped points there." },
                { author: admin, text: "Anfield at night in Europe is the greatest football atmosphere on earth. Fight me." },
            ],
        },
        {
            tla: "CHE",
            title: "Chelsea FC — Rebuild Progress",
            tags: ["chelsea", "blues", "stamfordbridge"],
            posts: [
                { author: user1, text: "Palmer is carrying this team and everyone knows it. He needs more support." },
                { author: user2, text: "Too many squad players who aren't good enough for a Champions League push." },
                { author: admin, text: "The ownership model is unusual but you can't argue with the spend." },
                { author: user1, text: "Give this squad two more windows and they'll be genuine title contenders." },
                { author: user2, text: "Defensively we're a mess. That back line needs serious work in the summer." },
            ],
        },
        {
            tla: "MCI",
            title: "Manchester City — Pep's Legacy Thread",
            tags: ["mancity", "citizens", "etihad"],
            posts: [
                { author: admin, text: "Whatever you think of them, Guardiola's City is the greatest English football dynasty ever." },
                { author: user1, text: "They miss De Bruyne badly. That creative link between midfield and attack is gone." },
                { author: user2, text: "Haaland makes them dangerous from literally any situation. Scary player." },
                { author: admin, text: "They'll spend big in the summer and be right back. Don't count them out for long." },
            ],
        },
        {
            tla: "MUN",
            title: "Manchester United — Road to Recovery",
            tags: ["manutd", "reddevils", "oldtrafford"],
            posts: [
                { author: user2, text: "This is genuinely the hardest rebuild project in Premier League history." },
                { author: user1, text: "The infrastructure at the training ground is world-class — results just need to catch up." },
                { author: admin, text: "They need to commit to a manager for at least four years. The constant chopping and changing is killing stability." },
                { author: user2, text: "Young players like Mainoo give me genuine hope. He's the real deal." },
                { author: user1, text: "Old Trafford needs that new stadium. The atmosphere suffers when the team is struggling." },
                { author: admin, text: "United at their best are still box office. This club will be back." },
            ],
        },
        // ── CLOSED TEAM THREAD (should be invisible) ──────────────────────
        {
            tla: "EVE",
            title: "[CLOSED] Everton — Old Stadium Farewell",
            tags: ["everton", "goodisonpark"],
            closed: true,
            posts: [{ author: user1, text: "Goodison Park was an incredible place. What a send-off." }],
        },
        // ── HIDDEN TEAM THREAD (should be invisible) ──────────────────────
        {
            tla: "FUL",
            title: "[HIDDEN] Fulham — Spam Thread",
            tags: ["fulham", "spam"],
            hidden: true,
            posts: [{ author: user2, text: "Buy cheap watches at..." }],
        },
    ];

    for (const def of teamDefs) {
        const team = teamMap[def.tla];
        if (!team) {
            console.log(`Team ${def.tla} not in DB, skipping.`);
            continue;
        }

        const thread = await createThread({
            title: def.title,
            authorId: user1.id,
            type: "TEAM",
            teamId: team.id,
            closeAt: def.closed ? pastDate(5) : futureDate(60),
            isHidden: def.hidden ?? false,
            tagNames: def.tags,
        });

        for (const p of def.posts || []) {
            await createPost({ text: p.text, authorId: p.author.id, threadId: thread.id });
        }
    }

    console.log("TEAM threads seeded.");

    // ════════════════════════════════════════════════════════════════════════
    //  MATCH THREADS — enrich the auto-generated MATCH threads with more posts
    // ════════════════════════════════════════════════════════════════════════

    // Add extra posts to a handful of existing MATCH threads to test the detail view.
    const matchThreadsSample = await prisma.thread.findMany({
        where: { type: "MATCH", isHidden: false, closeAt: { gte: new Date() } },
        take: 5,
        orderBy: { id: "asc" },
        include: { posts: true, match: { include: { homeTeam: true, awayTeam: true } } },
    });

    for (const thread of matchThreadsSample) {
        const home = thread.match?.homeTeam?.shortName ?? "Home";
        const away = thread.match?.awayTeam?.shortName ?? "Away";

        const extraPosts = [
            { author: user1, text: `${home} looked sharp in the first half — pressing high and winning the ball back quickly.` },
            { author: user2, text: `${away} keeper made at least three world-class saves. Without him it could've been 4-0.` },
            { author: admin, text: `The tactical battle in midfield was fascinating. Both managers set up to dominate possession.` },
            { author: user1, text: `Can't believe that penalty wasn't given — clear foul inside the box. VAR should've stepped in.` },
            { author: user2, text: `${home} fans were unreal today. Atmosphere carried the team in the second half for sure.` },
            { author: admin, text: `Really good advertisement for the Premier League. Two well-matched sides going at it.` },
        ];

        // Only add posts if the thread doesn't already have many
        if (thread.posts.length < 4) {
            for (const p of extraPosts) {
                await createPost({ text: p.text, authorId: p.author.id, threadId: thread.id });
            }
        }
    }

    // Extra: create one HIDDEN and one CLOSED MATCH thread
    if (openMatches.length > 0) {
        const m = openMatches[0];
        await createThread({
            title: `[HIDDEN] ${m.homeTeam.name} vs ${m.awayTeam.name} — Flagged Thread`,
            authorId: admin.id,
            type: "MATCH",
            matchId: m.id,
            closeAt: futureDate(14),
            isHidden: true,
            tagNames: ["flagged"],
        });
    }

    await createThread({
        title: "[CLOSED] Pre-season Friendly — Old Match Thread",
        authorId: admin.id,
        type: "MATCH",
        closeAt: pastDate(60),
        isHidden: false,
        tagNames: ["preseason", "friendly"],
    });

    console.log("MATCH thread extras seeded.");

    // ════════════════════════════════════════════════════════════════════════
    //  EXISTING THREADS — enrich general/team threads already in DB
    // ════════════════════════════════════════════════════════════════════════

    const existingGeneral = await prisma.thread.findFirst({
        where: { title: "Best Premier League Match This Week?" },
    });
    if (existingGeneral) {
        const bonus = [
            { author: admin, text: "The Derby this weekend is my pick — historically they always deliver a thriller." },
            { author: user2, text: "Chelsea vs Liverpool is the standout fixture. Both desperate for points." },
        ];
        for (const p of bonus) {
            await createPost({ text: p.text, authorId: p.author.id, threadId: existingGeneral.id });
        }
    }

    const existingChelsea = await prisma.thread.findFirst({
        where: { title: "Chelsea Fans Discussion Thread" },
    });
    if (existingChelsea) {
        const bonus = [
            { author: admin, text: "Enzo Fernandez looks much more settled this season. That's a big positive." },
            { author: user2, text: "The academy has to be given more chances — too many expensive flops over the years." },
            { author: user1, text: "Stamford Bridge at full capacity with a winning team is electric. Wish it happened more often." },
        ];
        for (const p of bonus) {
            await createPost({ text: p.text, authorId: p.author.id, threadId: existingChelsea.id });
        }
    }

    console.log("Existing thread enrichment done.");

    console.log("\nAll seed data inserted successfully.");
}

seed()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(() => prisma.$disconnect());
