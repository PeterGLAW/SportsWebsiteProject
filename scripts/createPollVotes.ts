import { prisma } from "../prisma/db.js";

type createVote = {
    pollId: number,
    userId: number,
    optionId: number,
}

async function createVoteIfNotExists({ pollId, userId, optionId }: createVote) {
    const existingVote = await prisma.pollVote.findFirst({
        where: {
            pollId,
            userId
        }
    });

    if (existingVote) return;

    await prisma.pollVote.create({
        data: {
            pollId,
            userId,
            optionId
        }
    });
}

async function createPollVotes() {
    const poll1Options = await prisma.pollOption.findMany({
        where: { pollId: 1 },
        select: { id: true }
    });

    const poll2Options = await prisma.pollOption.findMany({
        where: { pollId: 2 },
        select: { id: true }
    });

    if (poll1Options.length === 0 || poll2Options.length === 0) {
        console.log("Poll options missing");
        return;
    }

    // Poll 1 votes
    await createVoteIfNotExists({
        pollId: 1,
        userId: 2,
        optionId: poll1Options[0].id
    });

    await createVoteIfNotExists({
        pollId: 1,
        userId: 3,
        optionId: poll1Options[1]?.id ?? poll1Options[0].id
    });

    // Poll 2 votes
    await createVoteIfNotExists({
        pollId: 2,
        userId: 2,
        optionId: poll2Options[0].id
    });

    await createVoteIfNotExists({
        pollId: 2,
        userId: 3,
        optionId: poll2Options[1]?.id ?? poll2Options[0].id
    });
}

async function startUp() {
    await createPollVotes();
}

startUp()
