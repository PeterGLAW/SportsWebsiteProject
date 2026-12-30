import "./globals.css";
import NavBar from "@/components/NavBar";
import BannedSessionGuard from "@/components/BannedSessionGuard";
import { AuthProvider } from "@/contexts/AuthContext";
import { BannedAuthProvider } from "@/contexts/BannedAuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Immediately apply stored theme before paint to prevent flash.
            Reads the "theme" cookie (regular, not HttpOnly) so it works
            synchronously in the browser before React hydrates. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)theme=([^;]*)/);if(m&&m[1]==='dark')document.documentElement.classList.add('dark');}catch(e){}})()`,
          }}
        />
      </head>
      <body className="bg-gray-100 dark:bg-gray-900 transition-colors duration-200">
        <ThemeProvider>
          <AuthProvider>
            <BannedAuthProvider>
              <BannedSessionGuard />
              <NavBar />
              <main>{children}</main>
            </BannedAuthProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
