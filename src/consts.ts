// 사이트 전체 설정. 분류(시리즈 · 태그)는 여기 정한 목록 안에서만 쓴다 → 글이 늘어도 어지럽지 않게.
export const SITE_URL = 'https://jacksimuse.github.io';
export const SITE_TITLE = '로봇 제어 엔지니어 노트';
export const SITE_DESCRIPTION =
	'ROS 2 · ros2_control · Nav2 · Isaac Sim 을 직접 돌려 본 실측 기록. 문제 → 측정 → 원인 → 해결 순서로 정리합니다.';
export const AUTHOR = 'jacksimuse';
export const GITHUB_URL = 'https://github.com/jacksimuse';

/** 시리즈: 글은 반드시 이 중 하나에 속한다 */
export const SERIES = {
	'robot-engineer-track': {
		title: '로봇 엔지니어 트랙',
		summary: '배포판 · ROS 2 핵심 · C++ 노드 · ros2_control · Nav2 · 현장 하드웨어까지, 레벨별로 직접 돌려 보고 실측으로 정리',
	},
	'dli-extended': {
		title: 'DLI 과정 확장 실습',
		summary: 'NVIDIA DLI 로보틱스 과정(Isaac Sim 5.1 · ROS 2 Jazzy)에서 수업 범위를 넘어 직접 확장한 실습',
	},
	troubleshooting: {
		title: '문제 해결',
		summary: '30분 넘게 막혔던 문제의 증상 · 원인 · 해결 · 확인 기록',
	},
} as const;
export type SeriesKey = keyof typeof SERIES;

/** 태그: 이 목록 밖의 태그는 빌드 오류로 막힌다 */
export const TAGS = [
	'ROS 2', 'ros2_control', 'Nav2', 'MoveIt 2', 'Isaac Sim', 'Isaac Lab', 'Gazebo', 'MuJoCo',
	'시뮬레이터', '마이그레이션', 'Docker', 'C++', 'Python', '실시간', '하드웨어', '강화학습',
] as const;
