import { prisma } from "../prisma/db.js";

type CreatePollInput = {
    question: string;
    authorId: number;
    threadId: number;
    deadline: Date;
    options: string[];
};

async function createPollIfNotExists({ question, authorId, threadId, deadline, options }:CreatePollInput) {
    const existingPoll = await prisma.poll.findFirst({
        where: {
            question,
            authorId,
            threadId
        }
    });

    if (existingPoll) return;

    await prisma.poll.create({
        data: {
            question,
            authorId,
            threadId,
            deadline,
            options: {
                create: options.map((option) => ({
                    option
                }))
            }
        }
    });
}

async function createPolls() {
    const user = await prisma.user.findFirst({
        where: { role: "USER" }
    });

    if (!user) {
        console.log("No user found. Run createUsers first.");
        return;
    }

    const polls = [
        { threadId: 1, question: "Poll 1: Who will win the match?" },
        { threadId: 2, question: "Poll 2: Who was the best player?" },
        { threadId: 3, question: "Poll 3: Was the referee fair?" },
        { threadId: 4, question: "Poll 4: Best goal of the game?" },
        { threadId: 5, question: "Poll 5: Who dominated midfield?" },
        { threadId: 6, question: "Poll 6: Which defense was stronger?" },
        { threadId: 7, question: "Poll 7: Who should start next match?" },
        { threadId: 8, question: "Poll 8: Most exciting moment?" },
        { threadId: 9, question: "Poll 9: Which team had better tactics?" },
        { threadId: 10, question: "Poll 10: Will this team win the league?" }
    ];

    for (const poll of polls) {
        await createPollIfNotExists({
            question: poll.question,
            authorId: user.id,
            threadId: poll.threadId,
            deadline: new Date("2026-04-01T23:59:59.000Z"), //Extended the deadline can Change back if needed
            options: ["Option A", "Option B", "Option C"]
        });
        
    }
}

async function startUp() {
    await createPolls();
    await prisma.post.create({
        data: {
            text: "Test reply to Poll",
            authorId: 1,
            pollId: 1,
            threadId:1,
        },
    });
    
}

startUp()