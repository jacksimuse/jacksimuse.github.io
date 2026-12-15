import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { SERIES, TAGS } from './consts';

const posts = defineCollection({
	loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string().max(160), // 검색 결과 · AI 요약 문장
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			series: z.enum(Object.keys(SERIES) as [keyof typeof SERIES, ...(keyof typeof SERIES)[]]),
			seriesOrder: z.number().default(0), // 시리즈 안 순서 (L0 = 0, L1 = 1 …)
			tags: z.array(z.enum(TAGS)).max(5).default([]),
			heroImage: z.optional(image()),
			heroAlt: z.string().optional(),
			draft: z.boolean().default(false),
		}),
});

// 프로젝트 카드 (로봇 관련만)
const projects = defineCollection({
	loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
	schema: z.object({
		title: z.string(),
		summary: z.string(),
		order: z.number().default(99),
		stack: z.array(z.string()).default([]),
		link: z.string().optional(),
		linkLabel: z.string().optional(),
		status: z.string().optional(),
	}),
});

export const collections = { posts, projects };
