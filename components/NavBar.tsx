"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useBannedAuth } from "@/contexts/BannedAuthContext";
import { useTheme } from "@/contexts/ThemeContext";

export default function NavBar() {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState("");
    const [menuOpen, setMenuOpen] = useState(false);

    const { user, logout } = useAuth();
    const { bannedUser, signOut: bannedSignOut } = useBannedAuth();
    const { theme, toggleTheme, resetTheme } = useTheme();
    const isBannedSession = !!bannedUser;

    const handleSignOut = async () => {
        resetTheme();
        await logout();
        router.push("/dashboard");
    };

    const handleBannedSignOut = async () => {
        resetTheme();
        await bannedSignOut();
        router.push("/login");
    };

    const handleSearch = (e: React.SyntheticEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            router.push(`/profile/${searchQuery.trim()}`);
            setSearchQuery("");
        }
    };

    if (isBannedSession) {
        return (
            <header className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 transition-colors duration-200">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
                    <Link href="/banned-dashboard" className="flex items-center">
                        <Image
                            src="/images/sportsdecklogo.png"
                            alt="Sports Deck"
                            width={100}
                            height={40}
                            className="h-10 md:h-12 w-auto"
                            loading="eager"
                        />
                    </Link>

                    <div className="flex gap-2 items-center">
                        <button
                            onClick={toggleTheme}
                            aria-label="Toggle theme"
                            className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors duration-200"
                        >
                            {theme === "light" ? "Dark" : "Light"}
                        </button>
                        <button
                            onClick={handleBannedSignOut}
                            className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-red-500 dark:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 whitespace-nowrap"
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </header>
        );
    }

    return (
        <header className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 transition-colors duration-200">
            <div className="max-w-7xl mx-auto px-4 py-4">
                <div className="flex items-center justify-between md:justify-between gap-4">
                    {/* Left section */}
                    <div className="flex flex-1 items-center">
                        <button
                            onClick={() => setMenuOpen(!menuOpen)}
                            className="md:hidden mr-3 p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors duration-200"
                            aria-label="Toggle menu"
                        >
                            ☰
                        </button>

                        <Link href="/dashboard" className="flex items-center">
                            <Image
                                src="/images/sportsdecklogo.png"
                                alt="Sports Deck"
                                width={100}
                                height={40}
                                className="h-10 md:h-12 w-auto"
                                loading="eager"
                            />
                        </Link>
                    </div>

                    {/* Center section - desktop nav */}
                    <nav className="hidden md:flex flex-1 justify-center items-center gap-6 text-gray-600 dark:text-gray-300 text-sm font-medium whitespace-nowrap">
                        <Link
                            href="/dashboard"
                            className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                        >
                            Home
                        </Link>

                        {user?.role === "ADMIN" && (
                            <Link
                                href="/admin/reports"
                                className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                            >
                                Reports
                            </Link>
                        )}

                        {user?.role === "ADMIN" && (
                            <Link
                                href="/admin/unban-appeals"
                                className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                            >
                                Unban Appeals
                            </Link>
                        )}

                        <Link
                            href="/matches"
                            className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                        >
                            Matches
                        </Link>

                        <Link
                            href="/discussions"
                            className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                        >
                            Discussions
                        </Link>

                        <Link
                            href="/standings"
                            className="hover:text-orange-500 transition-colors duration-200 whitespace-nowrap"
                        >
                            Standings
                        </Link>
                    </nav>

                    {/* Right section */}
                    <div className="hidden md:flex flex-1 justify-end items-center gap-3 whitespace-nowrap">
                        <form onSubmit={handleSearch} className="flex items-center gap-2 whitespace-nowrap">
                            <input
                                type="text"
                                placeholder="Search user..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="border dark:border-gray-600 rounded px-3 py-1.5 text-sm w-44 bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                            />
                            <button
                                type="submit"
                                className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors duration-200"
                            >
                                Go
                            </button>
                        </form>

                        <button
                            onClick={toggleTheme}
                            aria-label="Toggle theme"
                            className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors duration-200"
                        >
                            {theme === "light" ? "Dark" : "Light"}
                        </button>

                        {user ? (
                            <>
                                <Link
                                    href={`/profile/${user.username}`}
                                    className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 whitespace-nowrap"
                                >
                                    {user.username}
                                </Link>
                                <button
                                    onClick={handleSignOut}
                                    className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-red-500 dark:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 whitespace-nowrap"
                                >
                                    Sign out
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/login"
                                    className="px-3 py-1.5 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200 whitespace-nowrap"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white rounded text-sm transition-colors duration-200 whitespace-nowrap"
                                >
                                    Register
                                </Link>
                            </>
                        )}
                    </div>
                </div>

                {/* Mobile Dropdown */}
                {menuOpen && (
                    <div className="md:hidden mt-4 flex flex-col gap-4 text-gray-700 dark:text-gray-300 border-t dark:border-gray-700 pt-4">
                        <Link
                            href="/dashboard"
                            onClick={() => setMenuOpen(false)}
                            className="hover:text-orange-500 transition-colors duration-200"
                        >
                            Home
                        </Link>

                        {user?.role === "ADMIN" && (
                            <Link
                                href="/admin/reports"
                                onClick={() => setMenuOpen(false)}
                                className="hover:text-orange-500 transition-colors duration-200"
                            >
                                Reports
                            </Link>
                        )}

                        {user?.role === "ADMIN" && (
                            <Link
                                href="/admin/unban-appeals"
                                onClick={() => setMenuOpen(false)}
                                className="hover:text-orange-500 transition-colors duration-200"
                            >
                                Unban Appeals
                            </Link>
                        )}

                        <Link
                            href="/matches"
                            onClick={() => setMenuOpen(false)}
                            className="hover:text-orange-500 transition-colors duration-200"
                        >
                            Matches
                        </Link>

                        <Link
                            href="/discussions"
                            onClick={() => setMenuOpen(false)}
                            className="hover:text-orange-500 transition-colors duration-200"
                        >
                            Discussions
                        </Link>

                        <Link
                            href="/standings"
                            onClick={() => setMenuOpen(false)}
                            className="hover:text-orange-500 transition-colors duration-200"
                        >
                            Standings
                        </Link>

                        <form onSubmit={handleSearch} className="flex items-center gap-2 pt-2">
                            <input
                                type="text"
                                placeholder="Search user..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="flex-1 border dark:border-gray-600 rounded px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                            />
                            <button
                                type="submit"
                                className="px-3 py-2 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors duration-200"
                            >
                                Go
                            </button>
                        </form>

                        <div className="flex flex-wrap gap-2 pt-2">
                            <button
                                onClick={toggleTheme}
                                aria-label="Toggle theme"
                                className="px-3 py-2 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors duration-200"
                            >
                                {theme === "light" ? "Dark" : "Light"}
                            </button>

                            {user ? (
                                <>
                                    <Link
                                        href={`/profile/${user.username}`}
                                        onClick={() => setMenuOpen(false)}
                                        className="px-3 py-2 border dark:border-gray-600 rounded text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                                    >
                                        {user.username}
                                    </Link>
                                    <button
                                        onClick={handleSignOut}
                                        className="px-3 py-2 border dark:border-gray-600 rounded text-sm text-red-500 dark:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                                    >
                                        Sign out
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        onClick={() => setMenuOpen(false)}
                                        className="px-3 py-2 border dark:border-gray-600 rounded text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors duration-200"
                                    >
                                        Sign in
                                    </Link>
                                    <Link
                                        href="/register"
                                        onClick={() => setMenuOpen(false)}
                                        className="px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded text-sm transition-colors duration-200"
                                    >
                                        Register
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}