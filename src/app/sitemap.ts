import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/constants/seo';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '/', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/play', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/play/online', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/play/single', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/play/local', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/play/mixed', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/rules', changeFrequency: 'monthly', priority: 0.85 },
    { path: '/characters', changeFrequency: 'monthly', priority: 0.85 },
    { path: '/achievements', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/privacy', changeFrequency: 'yearly', priority: 0.4 },
  ];

  return routes.map((route) => ({
    url: `${SITE_URL}${route.path === '/' ? '' : route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
