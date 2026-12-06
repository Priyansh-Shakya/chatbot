import type { NextConfig } from "next";

const useMock = (process.env.USE_MOCK ?? process.env.NEXT_PUBLIC_USE_MOCK) === "true";

const config: NextConfig = {
  reactStrictMode: true,
  // You write USE_MOCK=true in .env.local; browser code can only read NEXT_PUBLIC_* values, so mirror it here.
  env: { NEXT_PUBLIC_USE_MOCK: useMock ? "true" : "false" },
};

export default config;
