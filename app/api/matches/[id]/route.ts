import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

//api/matches/[id]
export async function GET(request:NextRequest,{params}: {params: Promise<{ id: string }>}) {
    try{
        const {id} = await params;
        const matchId = Number(id);
        if (isNaN(matchId)) {
            return NextResponse.json(
            { error: "Invalid match ID" },
            { status: 400 }
            );
        }

        const foundMatch = await prisma.match.findUnique({
            where: { id: matchId },
            include: {
                homeTeam: true,
                awayTeam: true,
            },
        });
        return NextResponse.json(foundMatch);

    }catch(error){
        return NextResponse.json({error:"Failed to find match",status: 500})
    }
}