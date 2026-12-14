import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/", "https://sovereign-chronos.vercel.app").toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/.well-known/chronos-coherence",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/.well-known/roughtime",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/.well-known/ntrip",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/api/ntrip/rtcm3",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/api/bharat/ist-compliance",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL("/llms.txt", "https://sovereign-chronos.vercel.app").toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/about",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/api/audit/gsr-761",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL("/api/health", "https://sovereign-chronos.vercel.app").toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL("/widget",
        "https://sovereign-chronos.vercel.app",
      ).toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL(
        "/readiness-index", "https://sovereign-chronos.vercel.app").toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
    {
      url: new URL("/api/readiness-scan", "https://sovereign-chronos.vercel.app").toString(),
      lastModified: new Date("2026-12-14T00:00:00.000Z"),
    },
  ];
}