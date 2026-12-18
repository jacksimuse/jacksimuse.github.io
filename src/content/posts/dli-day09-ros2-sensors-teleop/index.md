---
title: "Day 09 · ROS 2 센서 · 조종 — Nova Carter 라이다 · RViz · 텔레옵"
description: Nova Carter 에 RTX 라이다를 달아 RViz 로 보고 /cmd_vel 로 텔레옵했다. 키를 떼면 멈추는 데드맨 키보드 텔레옵과 오래된 TwistStamped 명령을 버리는 필터를 만들었다.
pubDate: 2026-12-04
series: dli-extended
seriesOrder: 9
tags: [Isaac Sim, ROS 2]
draft: false
---
> NVIDIA DLI 로보틱스 과정 2026-12-04 수업을 직접 실습하며 정리한 노트다. 같은 글이 [과정 노트 사이트](https://jacksimuse.github.io/nvidia-dli-robotics/03-sim-interfaces/day09-ros2-sensors-teleop/)에도 있다.

> 🔄 수업 노트는 아직 정리 전입니다. 지금은 실습 중 겪은 문제와 자습만 있습니다.

## 실습에서 한 것 (요약)

- Nova Carter 의 RTX 라이다(`PandarXT_32_10hz`)를 Action Graph 로 ROS 2 `/point_cloud` 에 발행하고 RViz 로 확인
- `/cmd_vel` → `Differential Controller` 그래프를 키보드 텔레옵으로 조종

## 막힌 것

- RViz 에 점 구름이 안 나옴 — 도메인 불일치(Isaac Sim 27 · 터미널 4) + 라이다 그래프 연결 누락 → [TS-002](https://jacksimuse.github.io/nvidia-dli-robotics/troubleshooting/TS-002_rviz-lidar-domain-graph/)
- 코드(`og.Controller`)로 만든 `/cmd_vel` 그래프의 바퀴 이름이 USD 에 저장 안 됨 — `og.Controller.attribute().set()` 은 Fabric 에만 씀 → [TS-003](https://jacksimuse.github.io/nvidia-dli-robotics/troubleshooting/TS-003_omnigraph-set-not-saved-to-usd/)

## 자습

- [🏋️ 9-1 데드맨 키보드 텔레옵 · 9-2 받는 쪽 워치독 · 9-3 TwistStamped](https://jacksimuse.github.io/nvidia-dli-robotics/03-sim-interfaces/day09-ros2-sensors-teleop/practice/)
