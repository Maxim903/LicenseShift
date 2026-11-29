import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getPublishedPosts } from '../../lib/data/site';
import { AUTHOR, SITE } from '../../config';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPublishedPosts();
  return rss({
    title: `${SITE.name} — Blog`,
    description: `Notes on software and AI licensing changes, by ${AUTHOR.name}.`,
    site: new URL(import.meta.env.BASE_URL, site).toString(),
    customData: '<language>en-us</language>',
    items: posts.map((p) => ({
      title: p.data.title,
      link: p.url,
      pubDate: new Date(`${p.data.pubDate}T00:00:00Z`),
      description: p.data.description,
      categories: p.data.tags,
      author: AUTHOR.name,
    })),
  });
};
