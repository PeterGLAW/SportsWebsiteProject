import { NextResponse } from "next/server";

export function POST() {
    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set("token", "", {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === "true",
        sameSite: "strict",
        path: "/",
        maxAge: 0,
    });
    return response;
}
