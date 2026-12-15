import { getCollection } from 'astro:content';

/** 게시된 글만 최신순. dev 서버에서는 draft 도 보여 준다. */
export async function getPosts() {
	const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
	return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const tagSlug = (t: string) => encodeURIComponent(t.toLowerCase().replace(/\s+/g, '-'));
