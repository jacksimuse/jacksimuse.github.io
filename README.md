# 로봇 제어 엔지니어 노트 — 블로그

https://jacksimuse.github.io · Astro 정적 사이트 · `main` 에 push 하면 GitHub Pages 에 자동 게시

## 글 쓰기

1. `src/content/posts/<날짜-주제>/index.md` 폴더를 만든다 (그림은 같은 폴더, 500 KB 이하)
2. 맨 위 정보:
   ```yaml
   ---
   title: Jazzy 에서 diff_drive_controller 가 0 rad/s 인 이유
   description: 검색 결과 · AI 요약에 쓰이는 한두 문장 (160자 이하, 핵심 숫자 포함)
   pubDate: 2026-12-16
   tags: [ROS 2, Jazzy, ros2_control]
   series: 로봇 엔지니어 트랙 L0
   heroImage: ./cover.png
   heroAlt: 그림 설명
   draft: true          # 다 쓰면 false
   ---
   ```
3. 본문: 문제 → 실측(환경 · 버전 · 명령) → 원인 → 해결 → 면접 답. 수식 `$…$` · `$$…$$`, 접기 `<details>`.

## 명령

```bash
export PATH=$HOME/.local/node/bin:$PATH   # Node 26 (사용자 폴더 설치)
npm run dev      # http://localhost:4321  (draft 글도 보임)
npm run build    # dist/ — draft 글은 빠짐
```

## 검색 · AI 수집

- 글마다 canonical · Open Graph · `BlogPosting` 구조화 데이터 자동 (`src/components/BaseHead.astro`)
- `sitemap-index.xml` · `rss.xml` · `llms.txt` 자동 생성
- `public/robots.txt` 에서 검색엔진 · AI 수집기 허용
- 게시 후 Google Search Console · Bing Webmaster Tools 에 사이트맵 제출
