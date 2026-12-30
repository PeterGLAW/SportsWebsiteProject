import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { hashPassword } from "@/utils/auth";

export async function POST(request: NextRequest) {
	try {
		const { username, email, password } = await request.json();

		// Ensure fields exist
		if (!username || !email || !password) {
			return NextResponse.json(
				{ error: "Missing required fields" },
				{ status: 400 }
			);
		}

		// Ensure fields are in proper format
		if (typeof username !== "string" || typeof email !== "string" || typeof password !== "string" ) {
			return NextResponse.json(
				{ error: "Fields must be in string format" },
				{ status: 400 }
			);
		}

		// Check if user already exists
		const existingUser = await prisma.user.findFirst({
			where: {
				OR: [
					{ email },
					{ username }
				]
			}
		});

		if (existingUser) {
			return NextResponse.json(
				{ error: "User already exists" },
				{ status: 409 }
			);
		}

		const user = await prisma.user.create({
			data: {
				username,
				email,
				passwordHash: await hashPassword(password),
			},
			select: {
				id: true,
				username: true,
				email: true,
			},
		});

		return NextResponse.json(user, { status: 201 });
	} catch (err) {
		return NextResponse.json(
			{ error: "Missing required fields" },
			{ status: 500 }
		);
	}
}