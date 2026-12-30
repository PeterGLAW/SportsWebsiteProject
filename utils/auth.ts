import bcrypt from "bcrypt";
import * as jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";

const SALT_ROUNDS = Number(process.env.SALT_ROUNDS) || 10;
const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = "30m";

export type JwtPayload = {
    userId: number;
    username: string;
    role: UserRole;
    // Present only on tokens issued by POST /api/users/banned-login.
    // Scoped tokens are accepted exclusively by withBannedAuth and are
    // rejected by every other authenticated route.
    scope?: "appeal";
}

export async function hashPassword(password: string) {
    return await bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(password: string, hashedPassword: string) {
    return await bcrypt.compare(password, hashedPassword);
}

export function generateAccessToken(payload: JwtPayload) {
    return jwt.sign(
        payload,
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

// Issues a short-lived token that is valid ONLY for the unban-appeal endpoints.
// The scope claim is checked by withBannedAuth and causes rejection everywhere else.
export function generateAppealToken(payload: Omit<JwtPayload, "scope">) {
    return jwt.sign(
        { ...payload, scope: "appeal" },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

export function verifyAccessToken(token: string) {
    try {
        return jwt.verify(token, JWT_SECRET) as JwtPayload;
    } catch (err) {
        return null;
    }
}
