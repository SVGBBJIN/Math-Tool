import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages folded into others: the Daily Problem is part of Today, progress is part of Ideas.
  redirects: async () =>
    ["", "/guest"].flatMap((base) => [
      { source: `${base}/problem`, destination: base || "/", permanent: false },
      { source: `${base}/progress`, destination: `${base}/map`, permanent: false },
    ]),
};

export default nextConfig;
