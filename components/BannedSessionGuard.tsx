"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useBannedAuth } from "@/contexts/BannedAuthContext";

const ALLOWED_PATHS = ["/banned-login", "/banned-dashboard"];

export default function BannedSessionGuard() {
    const { bannedUser, loading } = useBannedAuth();
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        if (loading) return;

        // If a banned session is active, keep the user inside the appeal portal.
        // The reverse case (no token on /banned-dashboard) is handled by the
        // dashboard page itself, so we don't redirect here — doing so races with
        // the sign-out flow and sends the user to /banned-login instead of /login.
        if (bannedUser && !ALLOWED_PATHS.includes(pathname)) {
            router.replace("/banned-dashboard");
        }
    }, [bannedUser, loading, pathname]);

    return null;
}
