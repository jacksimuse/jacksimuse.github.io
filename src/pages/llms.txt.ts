import type { APIRoute } from 'astro';
import { AUTHOR, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../consts';
import { getPosts } from '../lib/posts';

export const GET: APIRoute = async () => {
	const posts = await getPosts();
	const lines = [
		`# ${SITE_TITLE}`,
		'',
		`> ${SITE_DESCRIPTION}`,
		'',
		`작성자: ${AUTHOR}. 모든 수치는 글에 적힌 환경 · 버전에서 직접 측정한 값이며, 측정이 아닌 값은 "가정" 으로 표시합니다.`,
		'',
		'## 글',
		'',
		...posts.map((p) => `- [${p.data.title}](${SITE_URL}/blog/${p.id}/): ${p.data.description}`),
		'',
		'## 기타',
		'',
		`- [소개](${SITE_URL}/about/)`,
		`- [RSS](${SITE_URL}/rss.xml)`,
		'',
	];
	return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
