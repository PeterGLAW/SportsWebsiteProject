import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/prisma/db";
import { generateAccessToken } from "@/utils/auth";
import { cookies } from "next/headers";

const handler = NextAuth({
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
    ],
    callbacks: {
        async signIn({ user }) {
            let dbUser = await prisma.user.findFirst({
                where: { email: user.email! }
            });

            if (!dbUser) {
                dbUser = await prisma.user.create({
                    data: {
                        email: user.email!,
                        username: user.name?.replace(/\s+/g, "_").toLowerCase() ?? user.email!,
                        passwordHash: "",
                    }
                });
            }

            // Generate your own token and set it as a cookie
            const token = generateAccessToken({
                userId: dbUser.id,
                username: dbUser.username,
                role: dbUser.role,
            });

            const cookieStore = await cookies();
            cookieStore.set("token", token, {
                httpOnly: true,
                secure: process.env.COOKIE_SECURE === "true",
                sameSite: "strict",
                path: "/",
            });

            return true;
        },
    },
});

export { handler as GET, handler as POST };