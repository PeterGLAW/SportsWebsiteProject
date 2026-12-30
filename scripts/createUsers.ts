import { prisma } from "../prisma/db.js";
import bcrypt from "bcrypt";
import {UserRole} from "@prisma/client";

const SALT_ROUNDS = Number(process.env.SALT_ROUNDS) || 10;

type createUser = {
    email:string, 
    username: string, 
    password:string, 
    role: UserRole,
}

async function createUserIfNotExists({ email, username, password, role }: createUser) {
    const existingUser = await prisma.user.findFirst({
        where: {
            OR: [
                { email },
                { username }
            ]
        }
    });

    if (existingUser) return;

    await prisma.user.create({
        data: {
            email,
            username,
            passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
            role,
        }
    });
}

async function seedUsers() {
    // Create Admin
    await createUserIfNotExists({
        email: "admin@test.com",
        username: "admin",
        password: "admin123",
        role: "ADMIN"
    });

    // Create User
    await createUserIfNotExists({
        email: "user@test.com",
        username: "user",
        password: "user123",
        role: "USER"
    });

    await createUserIfNotExists({
        email: "user2@test.com",
        username: "user2",
        password: "user123",
        role: "USER"
    });
}

async function startUp() {
    await seedUsers();
}

startUp();