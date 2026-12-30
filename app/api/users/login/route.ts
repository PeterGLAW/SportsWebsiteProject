import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { UserStatus } from "@prisma/client";
import { comparePassword, generateAccessToken } from "@/utils/auth";

export async function POST(request: NextRequest) {
    try {
        const { usernameOrEmail, password } = await request.json();

        // Ensure fields exist
        if (!usernameOrEmail || !password) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        // Ensure fields are in proper format
        if (typeof usernameOrEmail !== "string" || typeof password !== "string" ) {
            return NextResponse.json(
                { error: "Fields must be in string format" },
                { status: 400 }
            );
        }

        // Check if user already exists
        const user = await prisma.user.findFirst({
            where: {
                OR: [{ username: usernameOrEmail }, { email: usernameOrEmail }],
            },        
            select: {
                id: true,
                username: true,
                email: true,
                role: true,
                passwordHash: true,
                status: true,
            },
        });

        if (!user || !(await comparePassword(password, user.passwordHash))) {
            return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
        }

        if (user.status === UserStatus.BANNED) {
            return NextResponse.json({ error: "Account is currently banned" }, { status: 403 });
        }

        const payload = {
            userId: user.id,
            username: user.username,
            role: user.role
        }

        const accessToken = generateAccessToken(payload);

        const response = NextResponse.json({ accessToken }, { status: 200 });
        response.cookies.set("token", accessToken, {
            httpOnly: true,
            secure: process.env.COOKIE_SECURE === "true",
            sameSite: "strict",
            path: "/",
        });
        return response;
    } catch (err) {
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}