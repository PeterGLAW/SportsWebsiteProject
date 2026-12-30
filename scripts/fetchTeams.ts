import { prisma } from "../prisma/db.js";

const API_URL = "https://api.football-data.org/v4/competitions/PL/teams";

const API_TOKEN = process.env.API_TOKEN;

async function getTeams() {
    const response = await fetch(API_URL, {
        headers: { "X-Auth-Token": API_TOKEN! }
    });

    if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
    }

    const data = await response.json();
    return data.teams;
}

type APITeam = {
    name: string;
    shortName?: string | null;
    tla: string;
    crest?: string | null;
};

async function addTeamToDatabase(teams:APITeam){
    if (!Array.isArray(teams)) {
        return;
    }

    for (const team of teams){
        await prisma.team.upsert({
            where: { tla: team.tla }, 
            update: {}, 
            create: {
                name: team.name,
                shortName: team.shortName || null,
                tla: team.tla,
                crestUrl: team.crest || null,
            },
        });
    }        
    }

async function startUp(){
    const teams = await getTeams();
    await addTeamToDatabase(teams);

}

startUp();