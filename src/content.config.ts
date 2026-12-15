import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 글 1편 = 폴더 1개 (index.md + 그림)
const posts = defineCollection({
	loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string().max(160), // 검색 결과 · AI 요약에 쓰이는 한두 문장
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			tags: z.array(z.string()).default([]),
			series: z.string().optional(), // 예: "로봇 엔지니어 트랙 L0"
			heroImage: z.optional(image()),
			heroAlt: z.string().optional(),
			draft: z.boolean().default(false), // true 면 dev 에서만 보임
		}),
});

// 포트폴리오 카드
const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		order: z.number().default(99),
		stack: z.array(z.string()).default([]),
		link: z.string().url().optional(),
		status: z.string().optional(),
	}),
});

export const collections = { posts, projects };
