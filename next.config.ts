import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["bcrypt"],
  images: {
    remotePatterns: [ //needed for image of teams
      {
        protocol: 'https',
        hostname: 'crests.football-data.org',
        port: '',       
        pathname: '/**',  
      },
    ],
  },
};

export default nextConfig;