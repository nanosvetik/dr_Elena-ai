import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://*.livekit.cloud; connect-src 'self' https://*.livekit.cloud wss://*.livekit.cloud https://api.simli.ai;",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
