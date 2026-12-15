---
title: Humble 에서 Jazzy 로 옮기면 로봇이 멈추는 이유 — 두 배포판 실측 비교
description: Nav2 와 diff_drive_controller 를 기본 설정으로 연결하면 Humble · Jazzy 모두 바퀴가 0 rad/s 였다. 오류 없이 멈추는 원인과 배포판별 해결법, 이전 체크리스트를 실측으로 정리했다.
pubDate: 2026-12-15
series: robot-engineer-track
seriesOrder: 0
tags: [ROS 2, ros2_control, Nav2, 마이그레이션, Docker]
heroImage: ./img_l0_cmd_vel_mismatch.png
heroAlt: 위는 Nav2 가 Twist 를 보내고 컨트롤러가 TwistStamped 를 기다려 바퀴가 0 rad/s 인 상태, 아래는 enable_stamped_cmd_vel 을 true 로 맞춰 바퀴가 도는 상태
---

## 결론부터

- Nav2 의 `velocity_smoother` 와 `diff_drive_controller` 를 **기본 설정 그대로** 연결하면 Humble 과 Jazzy **둘 다 바퀴가 0 rad/s** 였다. 오류 메시지는 한 줄도 없다.
- 고치는 쪽이 배포판마다 다르다. **Humble 은 컨트롤러 쪽**(`use_stamped_vel: false`), **Jazzy 는 Nav2 쪽**(`enable_stamped_cmd_vel: true`).
- 그래서 Humble 에서 쓰던 해결책을 Jazzy 로 그대로 가져가면 **조용히 무시되고** 로봇이 다시 멈춘다.

같은 코드를 호스트 Jazzy 와 Docker 안의 Humble 에서 직접 돌려 확인한 결과다. 측정 환경과 버전은 글 끝에 적었다.

## 왜 지금 Humble 과 Jazzy 를 비교하나

![ROS 2 배포판 수명 타임라인. Humble 2022-05~2027-05, Iron 2023-05~2024-11, Jazzy 2024-05~2029-05, Kilted 2025-05~2026-11, Lyrical 2026-05~2031-05](./img_l0_distro_timeline.png)

ROS 2 는 짝수 해 5월에 5년 지원(LTS) 배포판이 나온다. 현장에 깔린 로봇은 아직 **Humble** 이 많은데, Humble 은 **2027년 5월**에 지원이 끝난다. 새 프로젝트는 Jazzy 나 2026년 5월에 나온 Lyrical 로 간다. 그래서 지금 현장에서 가장 많이 생기는 일이 "Humble 로봇을 Jazzy 로 옮기는 작업"이다.

| 배포판 | 종류 | Ubuntu | 지원 종료 | 짝 Gazebo |
|---|---|---|---|---|
| Humble | LTS | 22.04 | 2027-05 | Fortress |
| Jazzy | LTS | 24.04 | 2029-05 | Harmonic |
| Lyrical | LTS | 26.04 | 2031-05 | — |

Iron(2024-11)과 Kilted(2026-11)는 1.5년 지원 배포판이라 이미 끝났다.

## 무엇이 바뀌었나 — 가설 8개를 실측으로 판정

![Humble 과 Jazzy 의 층별 비교. Ubuntu, Python, Gazebo, rosbag2, ros2_control 층이 바뀌었고 Fast DDS 는 그대로](./img_l0_stack_compare.png)

실험 전에 문서와 기억으로 "Jazzy 에서 이게 바뀌었을 것" 이라는 가설 8개를 세우고, 두 배포판에서 하나씩 확인했다. **6개는 맞았고 2개는 일부 틀렸다.**

| 확인한 것 | Humble | Jazzy | 판정 |
|---|---|---|---|
| Python · 시스템 pip | 3.10.12 · 설치됨 | 3.12.3 · `externally-managed-environment` 로 막힘 | 맞음 |
| Gazebo | Fortress 6.18 · `ign gazebo` | Harmonic 8.15 · `gz sim` (Classic 은 설치 후보 없음) | 맞음 |
| rosbag2 기본 형식 | sqlite3 (`.db3`) | mcap (`.mcap`) | 맞음 |
| `diff_drive_controller` 입력 | **기본 TwistStamped** (Twist 는 옵션) | TwistStamped 만 | **일부 틀림** |
| Nav2 `velocity_smoother` 출력 | Twist | 기본 Twist (옵션으로 Stamped) | 맞음 |
| `has_*_limits` 파라미터 | 있음 (기본 false) | **아직 있음** (기본 true, 한계 NaN) | **일부 틀림** |
| 옛 헤더 `tf2_geometry_msgs.h` | 컴파일 됨 | 파일 없음 → 빌드 실패 | 맞음 |
| 기본 RMW | Fast DDS | Fast DDS | 맞음 |

### 처음 가설이 틀린 두 곳

**H4 — "Humble 은 Twist 를 받는다"** 고 기억했다. 실제로는 Humble 의 `diff_drive_controller` 도 이미 **기본값이 `use_stamped_vel: true`**, 즉 TwistStamped 였다. Jazzy 는 Twist 로 받는 옵션을 **없앴을 뿐**이다.

**H6 — "Jazzy 에서 `has_velocity_limits` 같은 파라미터가 제거됐다"** 는 마이그레이션 문서를 믿었다. 설치된 Jazzy 4.43.1 에는 6개가 모두 남아 있었고, 바뀐 건 기본값(false → true)과 한계 기본값(NaN), 그리고 C++ 생성자에 붙은 `[[deprecated]]` 였다.

문서를 읽고 끝내지 말고, **설치된 버전에서 `ros2 param list` 와 헤더로 직접 확인**해야 한다는 걸 여기서 배웠다.

## 핵심 실험 — 바퀴는 왜 0 rad/s 인가

Gazebo 없이 몇 초면 끝나는 최소 구성으로 실험했다.

- 가짜 하드웨어 `mock_components/GenericSystem` (바퀴 2개, 반지름 0.1 m, 간격 0.4 m)
- `diff_drive_controller`
- Nav2 `velocity_smoother` 한 개 → 출력을 컨트롤러 입력으로 연결

`/cmd_vel` 에 전진 0.5 m/s 를 넣으면 바퀴는 이 속도로 돌아야 한다.

$$
\omega = \frac{v}{r} = \frac{0.5\ \text{m/s}}{0.1\ \text{m}} = 5.0\ \text{rad/s}
$$

설정 세 가지 조합을 두 배포판에서 돌린 결과다. 6개 경우 모두 smoother 가 정상적으로 설정 · 활성화된 상태에서 쟀다.

| 경우 | Humble | Jazzy |
|---|---|---|
| ① Nav2 기본 → 컨트롤러 기본 | **0.0** rad/s | **0.0** rad/s |
| ② Nav2 `enable_stamped_cmd_vel: true` → 컨트롤러 기본 | 0.0 (이 옵션이 Humble Nav2 에 없음) | **5.0** rad/s |
| ③ Nav2 기본 → 컨트롤러 `use_stamped_vel: false` | **5.0** rad/s | **0.0** rad/s (옵션이 없어 무시됨) |

③ 의 Jazzy 칸이 이 글에서 가장 중요한 숫자다. Humble 에서 바퀴를 돌리던 설정이 Jazzy 에서는 **아무 경고 없이** 무시된다.

### 원인을 찾는 명령 한 줄

```bash
ros2 topic info -v /diff_drive_controller/cmd_vel
```

Jazzy ① 의 실제 출력을 줄이면 이렇다.

```text
Topic type: geometry_msgs/msg/Twist, geometry_msgs/msg/TwistStamped
Publisher  : velocity_smoother      → geometry_msgs/msg/Twist
Subscriber : diff_drive_controller  → geometry_msgs/msg/TwistStamped
```

같은 이름의 토픽에 **보내는 쪽은 Twist, 받는 쪽은 TwistStamped**. ROS 2 는 형식이 다르면 그냥 연결하지 않는다. 그래서 오류도 없고, 컨트롤러 로그에는 명령이 안 온다는 뜻의 이 한 줄만 남는다.

```text
[WARN] [diff_drive_controller]: Velocity command timed out. Braking.
```

## 해결법 — 배포판마다 고치는 곳이 다르다

**Jazzy: Nav2 쪽을 Stamped 로 맞춘다.** 컨트롤러는 TwistStamped 만 받으니 바꿀 수 없다.

```yaml
velocity_smoother:
  ros__parameters:
    enable_stamped_cmd_vel: true   # 기본 false → Twist 를 보냄
```

이 파라미터는 smoother 만이 아니라 controller_server · collision_monitor 처럼 **속도 명령을 주고받는 Nav2 노드 전부**에 같은 값으로 줘야 한다. 하나라도 빠지면 그 구간에서 다시 형식이 어긋난다.

**Humble: 컨트롤러 쪽을 Twist 로 받게 한다.** Humble Nav2 에는 위 옵션이 없다.

```yaml
diff_drive_controller:
  ros__parameters:
    use_stamped_vel: false   # 기본 true → TwistStamped 만 받음
```

이때 컨트롤러는 `~/cmd_vel_unstamped` 토픽으로 Twist 를 받으므로, smoother 출력을 그 토픽으로 연결(remap)해야 한다.

## 덤으로 깨지는 것들

![소스 폴더 하나를 호스트 Jazzy 와 Humble 컨테이너에서 각각 빌드 · 테스트해 결과를 한 파일로 모으는 구조](./img_l0_dual_build.png)

같은 패키지(C++ 1개 + Python 1개)를 호스트 Jazzy 와 `ros:humble-ros-base` 컨테이너에서 빌드하고 테스트했다. 둘 다 빌드 통과, 테스트 3개 통과. 컨테이너는 `--network none` 과 다른 `ROS_DOMAIN_ID` 로 띄워서 호스트의 토픽과 섞이지 않게 했다.

그 과정에서 걸린 것들이다.

| 증상 | 고치는 법 |
|---|---|
| Jazzy 에서 `fatal error: tf2_geometry_msgs/tf2_geometry_msgs.h: No such file or directory` | `.hpp` 로 바꾼다. `.hpp` 는 Humble 에도 있으니 Humble 에서 먼저 바꿔 두면 이전할 때 안 깨진다 |
| Jazzy bag(`.mcap`)이 Humble 에서 안 열림 | Humble 에 `ros-humble-rosbag2-storage-mcap` 설치. 반대(Humble `.db3` → Jazzy)는 그대로 열린다 |
| launch 의 `ign gazebo` · `ignition-gazebo-*` 플러그인을 못 찾음 | `gz sim` · `gz-sim-*` 로 바꾼다. 같은 URDF 로 만든 SDF 는 버전 표기(1.9 → 1.11)만 다르고, 빈 월드 500 스텝 속도도 2.097 s vs 2.093 s 로 같았다 |
| Jazzy 에서 `pip install` 이 `externally-managed-environment` 로 막힘 | venv 를 쓴다. `--break-system-packages` 는 ROS 가 쓰는 시스템 패키지를 덮어쓸 수 있다 |
| `ROS_LOCALHOST_ONLY is deprecated` 경고 | `ROS_AUTOMATIC_DISCOVERY_RANGE` · `ROS_STATIC_PEERS` 로 바꾼다 |
| `setup.cfg` 에서 `SetuptoolsDeprecationWarning: Invalid dash-separated options` | `script-dir` → `script_dir`, `install-scripts` → `install_scripts` |

## 현장에서 이전할 때의 순서

1. 쓰는 패키지가 새 배포판에 다 있는지 목록으로 확인한다.
2. CI 에 새 배포판 빌드를 **실패해도 통과**로 먼저 추가해, 깨지는 곳을 목록으로 만든다.
3. 양쪽에 다 있는 API(예: `.hpp` 헤더)로 코드를 먼저 고친다.
4. 시뮬레이터에서 시험한다. 이때 **"바퀴 속도가 0 이 아님"** 같은 동작 확인을 자동 테스트로 넣는다. 이 글의 문제는 빌드도 실행도 성공하고 동작만 틀리기 때문이다.
5. 실기 한 대에서 확인한 뒤 전체를 바꾼다.

현장 로봇이 오래된 배포판에 머무는 데는 이유가 있다. 다시 받아야 하는 안전 검증, 고객 현장 출장, 실기에서만 나는 문제의 위험 때문이다. 그래서 이전은 한 번에 하지 않고 단계적으로 한다.

## 면접에서 이렇게 답한다

<details><summary>회사 로봇이 Humble 인데 Jazzy 로 올리자고 하면, 무엇을 먼저 확인하나요?</summary>

의존 패키지가 Jazzy 에 있는지부터 보고, 같은 코드를 두 배포판 컨테이너에서 동시에 빌드해 깨지는 곳을 목록으로 만듭니다. 직접 해 보니 빌드 오류는 옛 헤더 정도였고, 더 위험한 건 오류 없이 동작만 달라지는 설정이었습니다. Humble 에서는 컨트롤러의 `use_stamped_vel: false` 로 바퀴가 5.0 rad/s 로 돌았는데, Jazzy 에는 그 파라미터가 없어서 같은 설정이 0 rad/s 였습니다. 그래서 바퀴 속도를 확인하는 실행 시험까지 넣고 이전합니다.
</details>

<details><summary>Nav2 를 올렸더니 로봇이 안 움직입니다. 무엇을 의심하나요?</summary>

`ros2 topic info -v` 로 cmd_vel 발행자와 구독자의 메시지 형식이 같은지 봅니다. Jazzy 의 diff_drive_controller 는 TwistStamped 만 받는데 Nav2 는 기본으로 Twist 를 보내서, 실측에서 바퀴가 0 rad/s 였습니다. 속도 명령을 쓰는 Nav2 노드 전부에 `enable_stamped_cmd_vel: true` 를 주니 5.0 rad/s 로 움직였습니다.
</details>

<details><summary>현장 로봇에서 녹화한 bag 을 사무실의 다른 배포판에서 열 수 있나요?</summary>

방향에 따라 다릅니다. Jazzy 는 Humble 의 sqlite3 bag 을 그대로 읽고 재생했지만, Humble 기본 설치는 Jazzy 의 mcap bag 을 못 읽어 플러그인이 필요했습니다. 그래서 배포판이 섞인 팀은 녹화 형식을 미리 정해 둡니다.
</details>

## 측정 환경

- 2026-12-15, Ubuntu 24.04 호스트 (ROS 2 Jazzy) + Docker `ros:humble-ros-base` 컨테이너
- Jazzy: diff_drive_controller 4.43.1 · nav2_velocity_smoother 1.3.14
- Humble: diff_drive_controller 2.54.1 · nav2_velocity_smoother 1.1.20
- 숫자는 모두 직접 실행한 값이고, 계산값은 식으로 따로 보였다.

관련 글: 시각이 찍힌 명령(TwistStamped)으로 오래된 명령을 버리는 방법은 [DLI 과정 Day 09 자습](/nvidia-dli-robotics/03-sim-interfaces/day09-ros2-sensors-teleop/practice/)에 정리했다.
