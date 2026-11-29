import type { APIRoute } from 'astro';
import { changesFeed } from '../lib/feeds';

export const GET: APIRoute = ({ site }) => changesFeed(site!, null);
