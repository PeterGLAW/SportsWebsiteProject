import { prisma } from "../prisma/db.js";
import {ThreadType} from "@prisma/client";

type createThread = {
    title: string, 
    authorId: number, 
    type: ThreadType, 
    closeAt: Date, 
    tagNames: string[], 
}


async function createThreadIfNotExists({ title, authorId, type, closeAt, tagNames = [] }:createThread) {
    const existingThread = await prisma.thread.findFirst({
        where: {
            title,
            authorId
        }
    });

    if (existingThread) return;

    await prisma.thread.create({
        data: {
            title,
            authorId,
            type,
            closeAt,
            tags: {
                connectOrCreate: tagNames.map((name) => ({
                    where: { name: name.toLowerCase() },
                    create: { name: name.toLowerCase() }
                }))
            }
        }
    });
}

// Create threads for User with id = 2
async function createThreads() {
    const oneWeekFromNow = new Date();
    oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7);

    const twoWeeksFromNow = new Date();
    twoWeeksFromNow.setDate(twoWeeksFromNow.getDate() + 14);

    const oneMonthFromNow = new Date();
    oneMonthFromNow.setDate(oneMonthFromNow.getDate() + 30);

    await createThreadIfNotExists({
        title: "Best Premier League Match This Week?",
        authorId: 2,
        type: "GENERAL",
        closeAt: oneWeekFromNow,
        tagNames: ["premierleague", "matches", "discussion"]
    });

    await createThreadIfNotExists({
        title: "Chelsea Fans Discussion Thread",
        authorId: 2,
        type: "TEAM",
        closeAt: twoWeeksFromNow,
        tagNames: ["chelsea", "team", "fans"]
    });

    await createThreadIfNotExists({
        title: "Who is winning the Champions League?",
        authorId: 3,
        type: "ANNOUNCEMENT",
        closeAt: oneMonthFromNow,
        tagNames: ["championsleague", "predictions"]
    });
}

async function startUp() {
    await createThreads();
}

startUp()
