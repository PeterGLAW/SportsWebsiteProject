import { NextRequest, NextResponse } from "next/server";
import { verifyAccessToken } from "@/utils/auth";
import { prisma } from "@/prisma/db";

function extractToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }
  // Fall back to the HttpOnly cookie set on login
  return request.cookies.get("token")?.value ?? null;
}

function extractAppealToken(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }
  // Fall back to the HttpOnly cookie set on banned-login
  return request.cookies.get("appeal_token")?.value ?? null;
}

type AuthUser = {
  userId: number;
  username: string;
  role: string;
  scope?: string; // to distinguish between regular login and banned user login
};

type Handler = (
  request: NextRequest,
  user: AuthUser,
  context?: any
) => Promise<NextResponse>;

export function withAuth(handler: Handler) {
  return async (
    request: NextRequest,
    context: any
  ): Promise<NextResponse> => {
    try {
      const token = extractToken(request);

      if (!token) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }

      const decoded = verifyAccessToken(token);

      if (!decoded) {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }

      // Appeal tokens (scope === "appeal") are restricted to withBannedAuth
      // endpoints only. Reject them on every other authenticated route so the
      // two portals remain strictly separate.
      if (decoded.scope === "appeal") {
        return NextResponse.json(
          { error: "Unauthorized" },
          { status: 401 }
        );
      }

      return handler(request, decoded as AuthUser, context);

    } catch {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
  };
}

// to check if the logged in user is an admin or not
// (needed for the 'let admin ban/unban' feature)
export function withAdmin(handler: Handler) {
  return withAuth(async (request, user, context) => {
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      );
    }
    return handler(request, user, context);
  });
}

// Guards the unban-appeal endpoints (GET/POST /api/users/me/unban-request).
// Independently verifies the JWT (does NOT compose through withAuth, which now
// rejects scoped tokens). Requires scope === "appeal" — regular tokens are
// rejected so the two login portals remain strictly separate.
// Also does a live DB check to confirm the user is still BANNED.
export function withBannedAuth(handler: Handler) {
  return async (request: NextRequest, context: any): Promise<NextResponse> => {
    try {
      const token = extractAppealToken(request);

      if (!token) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const decoded = verifyAccessToken(token);

      if (!decoded) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      if (decoded.scope !== "appeal") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { status: true },
      });

      if (!dbUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      if (dbUser.status !== "BANNED") {
        return NextResponse.json(
          { error: "Your account has been restored — please use the regular login" },
          { status: 403 }
        );
      }

      return handler(request, decoded as AuthUser, context);

    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  };
}

// Wrap restricted actions (create thread, post, follow, vote) to block banned users.
// The JWT does not carry status, so we do a lightweight DB lookup here.
export function withActiveUser(handler: Handler) {
  return withAuth(async (request, user, context) => {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { status: true },
    });

    if (!dbUser || dbUser.status === "BANNED") {
      return NextResponse.json(
        { error: "Your account has been banned" },
        { status: 403 }
      );
    }

    return handler(request, user, context);
  });
}