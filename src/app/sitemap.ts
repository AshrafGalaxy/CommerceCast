import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://commercecast.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ['', '/guide', '/privacy', '/terms', '/cookies', '/login', '/signup'];
  const now = new Date();
  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === '' || route === '/guide' ? 'weekly' : 'monthly',
    priority: route === '' ? 1.0 : route === '/guide' ? 0.8 : 0.5,
  }));
}
