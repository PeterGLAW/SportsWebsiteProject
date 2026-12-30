import { NextResponse } from "next/server";

// POST /api/auth/banned-logout
//
// Clears the "appeal_token" HttpOnly cookie, terminating the banned session.
// Mirrors POST /api/auth/logout which clears the regular "token" cookie.
export function POST() {
    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set("appeal_token", "", {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === "true",
        sameSite: "strict",
        path: "/",
        maxAge: 0,
    });
    return response;
}
