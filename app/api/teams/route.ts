import { NextResponse } from "next/server";
import { prisma } from "@/prisma/db";

export async function GET() {
    try {
        const teams = await prisma.team.findMany({
            select: {
                id: true,
                name: true,
                tla: true,
                crestUrl: true,
            },
            orderBy: { name: "asc" },
        });

        return NextResponse.json(teams, { status: 200 });
    } catch {
        return NextResponse.json({ error: "Failed to fetch teams" }, { status: 500 });
    }
}