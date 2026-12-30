import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken } from "@/utils/auth";
import { prisma } from "@/prisma/db";

// GET /api/auth/banned-me
//
// Mirrors GET /api/auth/me but reads the "appeal_token" HttpOnly cookie instead
// of "token". Used by BannedAuthContext to hydrate the banned session on mount
// (e.g. after a page refresh) without ever exposing the raw JWT to JavaScript.
//
// Returns null (200) when no valid banned session exists, so the client can
// treat any non-null response as "banned session active".
export async function GET(request: NextRequest) {
    const token = request.cookies.get("appeal_token")?.value;
    if (!token) {
        return NextResponse.json(null, { status: 200 });
    }

    const decoded = verifyAccessToken(token);
    if (!decoded || decoded.scope !== "appeal") {
        return NextResponse.json(null, { status: 200 });
    }

    const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, username: true, status: true },
    });

    // If the ban was lifted, return null so the context clears the session
    if (!user || user.status !== "BANNED") {
        return NextResponse.json(null, { status: 200 });
    }

    return NextResponse.json(
        { userId: user.id, username: user.username },
        { status: 200 }
    );
}
