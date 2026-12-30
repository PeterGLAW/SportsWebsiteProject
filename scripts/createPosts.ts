import { prisma } from "../prisma/db.js";

type createPosts = {
    text: string,
    authorId: number,
    threadId: number,
}

async function createPostIfNotExists({ text, authorId, threadId }:createPosts) {
    const existing = await prisma.post.findFirst({
        where: { text, authorId, threadId }
    });

    if (existing) return;

    await prisma.post.create({
        data: {
            text,
            authorId,
            threadId
        }
    });
}

async function createPosts() {
    const threads = await prisma.thread.findMany({
        select: { id: true },
        take: 3
    });

    if (threads.length === 0) {
        console.log("No threads found");
        return;
    }

    // User 2 posts
    await createPostIfNotExists({
        text: "I think Arsenal is winning the league this year.",
        authorId: 2,
        threadId: threads[0].id
    });

    await createPostIfNotExists({
        text: "Chelsea needs a new striker ASAP.",
        authorId: 2,
        threadId: 381
    });

    await createPostIfNotExists({
        text: "This match was insane yesterday.",
        authorId: 2,
        threadId: 381
    });

    // User 3 posts
    await createPostIfNotExists({
        text: "Liverpool pressing is still the best in the league.",
        authorId: 3,
        threadId: 381
    });

    await createPostIfNotExists({
        text: "Manchester City might win it again honestly.",
        authorId: 3,
        threadId: 382
    });

    await createPostIfNotExists({
        text: "Tottenham fans must be frustrated this season.",
        authorId: 3,
        threadId: 382
    });
}

async function startUp() {
    await createPosts();
}

startUp()