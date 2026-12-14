import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: '/' },
    { url: '/.well-known/chronos-coherence' },
    { url: '/.well-known/roughtime' },
    { url: '/.well-known/ntrip' },
    { url: '/api/ntrip/rtcm3?format=json' },
    { url: '/llms.txt' },
    { url: '/api/health' },
    { url: '/api/bharat/ist-compliance' },
  ];
}