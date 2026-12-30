import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";


//GET /api/matches?status=upcoming
//GET /api/matches?status=completed
//GET /api/matches?matchday=1
//GET /api/matches?stage=REGULAR_SEASON
export async function GET(request:NextRequest) {

    try{
        const {searchParams} = new URL(request.url);
        const status = searchParams.get("status");
        const where: any = {};
        if (status === "upcoming") {
            where.utcDate = { gt: new Date() };
        } 
        if (status === "completed") {
            where.utcDate = { lt: new Date() };
        }
        const matchday = searchParams.get("matchday");
        if (matchday) {
            where.matchday = parseInt(matchday, 10);
        }

        const stages = searchParams.get("stage");
        if (stages){
            where.stage = stages;
        }

        const matches = await prisma.match.findMany({
            where,
            include: { homeTeam: true, awayTeam: true },
         });

        return NextResponse.json(matches);

        }catch(error){
        return NextResponse.json(
      { error: "Couldn't find matches" },
      { status: 500 }
    );
    }
}
