import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";

const API_URL = "https://api.football-data.org/v4/competitions/PL/standings";

const API_TOKEN = process.env.API_TOKEN;

//api/matches/standings
export async function GET(request:NextRequest) {
    try{
        const response = await fetch(API_URL, {
        headers: { "X-Auth-Token": API_TOKEN as string}
    });

    if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status}`);
    }

    const data = await response.json();
    //NOTE: team Id is different from the one in database
    return NextResponse.json(data.standings); 
    }catch(error){
        return NextResponse.json({error: "Failed to find standings",status:500})
    }

}

