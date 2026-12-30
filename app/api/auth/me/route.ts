import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken } from "@/utils/auth";
import { prisma } from "@/prisma/db";

export async function GET(request: NextRequest) {
    const token = request.cookies.get("token")?.value;
    if (!token) {
        return NextResponse.json(null, { status: 200 });
    }

    const decoded = verifyAccessToken(token);
    if (!decoded) {
        return NextResponse.json(null, { status: 200 });
    }

    const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
            id: true,
            username: true,
            role: true
        },
    });

    if (!user) {
        return NextResponse.json(null, { status: 200 });
    }

    return NextResponse.json({ userId: user.id, username: user.username, role: user.role }, { status: 200 });
}
