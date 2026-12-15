import { getCollection } from 'astro:content';
import type { SeriesKey } from '../consts';

/** 게시된 글만 최신순. dev 서버에서는 draft 도 보여 준다. */
export async function getPosts() {
	const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
	return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/** 한 시리즈의 글, 시리즈 순서대로 */
export async function getSeriesPosts(key: SeriesKey) {
	return (await getPosts())
		.filter((p) => p.data.series === key)
		.sort((a, b) => a.data.seriesOrder - b.data.seriesOrder || a.data.pubDate.valueOf() - b.data.pubDate.valueOf());
}

export const tagSlug = (t: string) => t.toLowerCase().replace(/\s+/g, '-');
