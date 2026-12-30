import { prisma } from "../prisma/db.js";

const API_URL = "https://api.football-data.org/v4/competitions/PL/matches";

const API_TOKEN = process.env.API_TOKEN;
async function getMatches() {
    const response = await fetch(API_URL, {
        headers: { "X-Auth-Token": API_TOKEN! }
    });

    if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
    }

    const data = await response.json();
    return data.matches; 
}

type APIMatch = {
    utcDate: string;
    venue?: string | null;
    matchday: number;
    stage: string;
    homeTeam: {
        tla: string;
        name: string;
    };
    awayTeam: {
        tla: string;
        name: string;
    };
    score: {
        fullTime: {
            home: number | null;
            away: number | null;
        } | null;
    };
};

async function addMatchesToDatabase(matches: APIMatch) {
    if (!Array.isArray(matches)) return;
    const discussionTag = await getTag('discussion');
    for (const match of matches) {
        const homeTeam = await prisma.team.findUnique({
            where: { tla: match.homeTeam.tla }
        });
        const awayTeam = await prisma.team.findUnique({
            where: { tla: match.awayTeam.tla }
        });

        if (!homeTeam || !awayTeam) continue;

        const homeTag = await getTag(homeTeam.name);
        const awayTag = await getTag(awayTeam.name);
        const twoWeeks = 14 * 24 * 60 * 60 * 1000;
        const matchDate= new Date(match.utcDate);
        await prisma.match.create({
            data: {
                homeTeamId: homeTeam.id,
                awayTeamId: awayTeam.id,
                utcDate: new Date(match.utcDate),
                venue: match.venue || null,
                score: match.score.fullTime ? `${match.score.fullTime.home}-${match.score.fullTime.away}` : null,
                matchday: match.matchday,
                stage: match.stage, 
                threads: { //Creating auto Thread
                    create: {
                        title: `Discussion for ${match.homeTeam.name} vs ${match.awayTeam.name}`,
                        authorId: 1, // User.id = 1 is the default user
                        type: "MATCH",
                        createdAt:new Date(matchDate.getTime() - twoWeeks),
                        updatedAt: new Date(matchDate.getTime() - twoWeeks),
                        closeAt: new Date(matchDate.getTime() + twoWeeks),
                        tags: {
                            connect: [discussionTag.id, homeTag.id, awayTag.id].map((id) => ({ id })),
                        },
                        posts:{
                            create:{
                                text: `${match.homeTeam.name} vs ${match.awayTeam.name} Whos gonna win? The current scores are ${match.score.fullTime.home}-${match.score.fullTime.away}`,
                                authorId:1,
                                createdAt: new Date(matchDate.getTime() - twoWeeks),
                                updatedAt: new Date(matchDate.getTime() - twoWeeks),
                            }
                        }
                    },
                },
            },
        });
    }
}
//Gets the tag, (if tag name does not exist, add tag to the database)
async function getTag(name:string) {
  name = name.toLowerCase(); 
  return prisma.tag.upsert({
    where: { name },
    update: {}, 
    create: { name },
  });
}

async function startUp() {
    const matches = await getMatches();
    await addMatchesToDatabase(matches);
    
    //Test post, will remove
    
    await prisma.post.createMany({
        data: [
            {
            text: "Bonjour tout le monde ! Qui va gagner le match ce soir ?",
            authorId: 1,
            threadId: 1,
            },
            {
            text: "Hola a todos. ¿Quién creen que ganará el partido hoy?",
            authorId: 1,
            threadId: 1,
            },
            {
            text: "Hallo zusammen! Wer wird heute das Spiel gewinnen?",
            authorId: 1,
            threadId: 1,
            },
            {
            text: "こんにちは！今日の試合は誰が勝つと思いますか？",
            authorId: 1,
            threadId: 1,
            },
            {
            text: "مرحبا بالجميع، من تعتقدون سيفوز بالمباراة اليوم؟",
            authorId: 1,
            threadId: 1,
            },
        ],
        });
    
    await prisma.post.create({
        data: {
            text: "Honestly this match was terrible. Both teams played like they didn't even care.",
            authorId: 1,
            threadId: 1,

            replies: {
            create: [
                {
                text: "Yeah, that was one of the worst performances I've seen all season.",
                authorId: 1,
                threadId:1
                },
                {
                text: "The defense was a complete disaster. It looked like nobody practiced.",
                authorId: 2,
                threadId:1,

                replies: {
                    create: [
                    {
                        text: "Exactly. That second goal was embarrassing — nobody even tried to stop it.",
                        authorId: 2,
                        threadId:1,
                        replies:{
                            create:[
                                {
                                    text: "Your are embarrassing",
                                    authorId:1,
                                    threadId:1,
                                }
                            ]
                        }
                    },
                    ],
                },
                },
                {
                text: "Honestly I'm starting to think this team just isn't good enough this year.",
                authorId: 1,
                threadId:1
                },
            ],
            },
        },
        });
        
}

startUp();