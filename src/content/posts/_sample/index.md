---
title: 렌더링 확인용 샘플 (초안)
description: 수식 · 코드 · 표 · 접기가 제대로 보이는지 확인하는 초안 글. 실제 배포에는 나오지 않는다.
pubDate: 2026-12-15
tags: [샘플]
draft: true
---

## 수식

$$
\omega = \frac{v}{r} = \frac{0.5\ \text{m/s}}{0.1\ \text{m}} = 5.0\ \text{rad/s}
$$

## 코드

```bash
ros2 topic info -v /diff_drive_controller/cmd_vel
```

## 표

| 경우 | Humble | Jazzy |
|---|---|---|
| 기본 → 기본 | 0.0 rad/s | 0.0 rad/s |

<details><summary>면접 답 (펼치기)</summary>

발행자와 구독자의 형식이 같은지 본다.
</details>
