import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { comparePassword, generateAppealToken } from "@/utils/auth";

// POST /api/users/banned-login
// Body: { "usernameOrEmail": string, "password": string }
//
// The entry point for the banned-user appeal portal. Mirrors the shape of the
// regular login endpoint so clients can treat both portals consistently.
//
// On success, returns a scoped "appeal" token. This token is accepted ONLY by
// GET /api/users/me/unban-request and POST /api/users/me/unban-request, and is
// rejected by every other authenticated route (withAuth, withActiveUser,
// withAdmin all require scope to be absent or undefined).
//
// Returns 403 if the credentials are valid but the account is NOT banned —
// active users and admins must use the regular login portal instead.
export async function POST(request: NextRequest) {
    try {
        const { usernameOrEmail, password } = await request.json();

        if (!usernameOrEmail || !password) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        if (typeof usernameOrEmail !== "string" || typeof password !== "string") {
            return NextResponse.json(
                { error: "Fields must be in string format" },
                { status: 400 }
            );
        }

        const user = await prisma.user.findFirst({
            where: {
                OR: [{ username: usernameOrEmail }, { email: usernameOrEmail }],
            },
            select: {
                id: true,
                username: true,
                role: true,
                passwordHash: true,
                status: true,
            },
        });

        // Validate credentials first, before revealing anything about the account
        // status, to avoid leaking whether a given username/email exists.
        if (!user || !(await comparePassword(password, user.passwordHash))) {
            return NextResponse.json(
                { error: "Invalid username or password" },
                { status: 401 }
            );
        }

        if (user.status !== "BANNED") {
            return NextResponse.json(
                { error: "This portal is for banned users only — please use the regular login" },
                { status: 403 }
            );
        }

        const appealToken = generateAppealToken({
            userId: user.id,
            username: user.username,
            role: user.role,
        });

        const response = NextResponse.json({ ok: true }, { status: 200 });
        response.cookies.set("appeal_token", appealToken, {
            httpOnly: true,
            secure: process.env.COOKIE_SECURE === "true",
            sameSite: "strict",
            path: "/",
        });
        return response;

    } catch {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
