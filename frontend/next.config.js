/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  async headers() {
    return [
      {
        source: '/(login|register)',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
  async rewrites() {
    const gatewayUrl =
      process.env.API_GATEWAY_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_GATEWAY_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!gatewayUrl) {
      return [];
    }
    const normalized = gatewayUrl.replace(/\/$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${normalized}/api/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/admin',
        destination: '/organization',
        permanent: false,
      },
      {
        source: '/admin/dashboard',
        destination: '/organization',
        permanent: false,
      },
      {
        source: '/admin/:path*',
        destination: '/organization',
        permanent: false,
      },
      {
        source: '/branch',
        destination: '/organization',
        permanent: false,
      },
      {
        source: '/branch/:path*',
        destination: '/organization',
        permanent: false,
      },
      {
        source: '/branch-admin',
        destination: '/organization',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
