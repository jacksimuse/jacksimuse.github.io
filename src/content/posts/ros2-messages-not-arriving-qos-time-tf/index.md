---
title: ROS 2 에서 메시지가 안 올 때 — QoS · 시간 · tf 를 일부러 깨뜨려 본 실측 기록
description: 발행자와 구독자가 다 있는데 0개가 오고, bag 을 틀면 tf 가 실패한다. QoS 불일치 · use_sim_time · tf 오류를 일부러 만들어 어떤 메시지가 나오는지, 어떻게 찾고 고치는지 숫자로 정리했다.
pubDate: 2026-12-15
series: robot-engineer-track
seriesOrder: 1
tags: [ROS 2, Python]
heroImage: ./img_l1_hero.png
heroAlt: 발행자와 구독자의 Reliability · Durability 조합 표. 발행 BEST_EFFORT 에 구독 RELIABLE, 발행 VOLATILE 에 구독 TRANSIENT_LOCAL 두 칸만 메시지가 오지 않는다
draft: false
---

## 결론부터

- 발행 **BEST_EFFORT** + 구독 **RELIABLE** 이면 30개를 보내도 **0개**가 온다. 오류는 없고 경고 한 줄뿐이다. 반대 방향은 30개가 다 온다.
- `use_sim_time:=true` 인데 `/clock` 이 없으면 노드의 시계가 **0 에서 멈추고** 타이머가 한 번도 안 돈다. `ros2 bag play` 에 `--clock` 을 빼도 똑같다.
- bag 을 틀고 지금 시각으로 tf 를 조회하면 `ExtrapolationException` 이 난다. 버퍼에는 **녹화한 때의 시각**만 있기 때문이다.
- 느린 구독자의 메시지 손실은 **depth 를 100 으로 키워도, RELIABLE 로 바꿔도** 약 절반이었다. depth 100 은 대신 데이터를 **1초 늦게** 만들었다. 이건 내 가설이 틀린 부분이다.

ROS 2 Jazzy 에서 각 상황을 일부러 만들고 3번씩 돌린 결과다. 측정 환경은 글 끝에 적었다.

## 왜 이 셋인가

ROS 2 를 처음 현장에서 쓰면 "토픽은 보이는데 데이터가 안 와요", "RViz 에 레이저가 안 떠요", "bag 을 틀었더니 tf 오류가 쏟아져요"를 자주 만난다. 원인은 대부분 **QoS · 시간 · tf** 셋 중 하나다. 셋 다 **프로그램은 멀쩡히 돌고 데이터만 안 맞는** 문제라서, 메시지를 읽을 줄 모르면 오래 헤맨다.

그래서 이번에는 고치는 법보다 먼저 **깨졌을 때 무엇이 보이는지**를 모았다.

## 처음 세운 가설과 판정

| 가설 | 결과 | 판정 |
|---|---|---|
| 발행 BEST_EFFORT + 구독 RELIABLE 이면 하나도 안 온다 | 30 → 0 | 맞음 |
| 반대(발행 RELIABLE + 구독 BEST_EFFORT)는 된다 | 30 → 30 | 맞음 |
| 발행 VOLATILE + 구독 TRANSIENT_LOCAL 이면 안 온다 | 30 → 0 | 맞음 |
| 발행 TRANSIENT_LOCAL 이면 늦게 온 구독자도 지난 메시지를 받는다 | 지난 10개부터 받음 | 맞음 |
| 느린 구독자의 손실은 depth 를 키우거나 RELIABLE 로 바꾸면 준다 | 51 → 41 %, RELIABLE 도 같음. KEEP_ALL 은 0 % 대신 5초 지연 | **틀림** |
| `/clock` 없이 `use_sim_time:=true` 면 타이머가 안 돈다 | 5초에 0회 | 맞음 |
| tf 오류 3종은 원인이 각각 다르다 | 예외 3종이 원인별로 갈림 | 맞음 |
| bag 의 `/tf_static` 을 재생하면 늦게 켠 리스너도 받는다 | 3/3 성공 | 맞음 |

## 실험 1 — QoS: 0개가 오는데 오류가 없다

![발행자와 구독자의 QoS 호환 표](./img_l1_qos_matrix.png)

10 Hz 로 3초 동안 30개를 보내고, 받은 개수를 셌다.

| 발행 → 구독 | 받은 수 |
|---|---|
| RELIABLE → RELIABLE | 30 |
| RELIABLE → BEST_EFFORT | 30 |
| **BEST_EFFORT → RELIABLE** | **0** |
| BEST_EFFORT → BEST_EFFORT | 30 |
| TRANSIENT_LOCAL → TRANSIENT_LOCAL | 30 |
| TRANSIENT_LOCAL → VOLATILE | 30 |
| **VOLATILE → TRANSIENT_LOCAL** | **0** |
| VOLATILE → VOLATILE | 30 |

규칙은 한 줄이다. **구독자는 발행자가 주는 것보다 더 요구할 수 없다.** "잃어버리면 다시 보내 달라(RELIABLE)"는 구독자에게 "안 보내 준다(BEST_EFFORT)"는 발행자는 연결 자체가 안 된다.

이때 받는 쪽에 찍히는 것은 이 경고 한 줄이 전부다.

```text
New publisher discovered on topic '...', offering incompatible QoS. No messages will be received from it. Last incompatible policy: RMW_QOS_POLICY_RELIABILITY
```

로그가 많은 로봇에서는 이 한 줄을 놓치기 쉽다. 그래서 확인은 명령으로 한다.

```bash
ros2 topic info -v /scan
```

발행자와 구독자의 `Reliability` · `Durability` 가 나란히 나온다. 한쪽만 다르면 그게 원인이다. 현장에서 가장 흔한 경우는 **센서 드라이버가 BEST_EFFORT 로 보내고, 직접 짠 구독자가 기본값(RELIABLE)으로 받는** 것이다. 센서를 받을 때는 처음부터 `qos_profile_sensor_data` 를 쓴다.

```python
from rclpy.qos import qos_profile_sensor_data
self.create_subscription(LaserScan, '/scan', self.on_scan, qos_profile_sensor_data)
```

### 늦게 켠 노드가 지도를 못 받는 이유

`/map` 이나 `/tf_static` 은 한 번만 보낸다. 그래서 TRANSIENT_LOCAL 로 보내서 **늦게 들어온 구독자에게도 다시 준다.** 발행 시작 2초 뒤(20번째 메시지쯤)에 구독자를 만들어 봤다.

| 발행 → 구독 | 처음 받은 번호 |
|---|---|
| TRANSIENT_LOCAL → TRANSIENT_LOCAL | **11** (남겨 둔 지난 10개부터) |
| TRANSIENT_LOCAL → VOLATILE | 21 (지금부터) |

구독자 쪽도 TRANSIENT_LOCAL 이어야 지난 것을 받는다. RViz 에서 지도가 안 보이면 Map 표시의 Durability 설정부터 본다.

## 실험 2 — 시간: 시계가 0 에서 멈춘다

![bag 재생 때 노드 시계와 메시지 시각](./img_l1_sim_time.png)

1초 주기 타이머를 5초 동안 돌리고 몇 번 실행됐는지 셌다.

| `use_sim_time` | 시계 소스 | 타이머 실행 | `now()` |
|---|---|---|---|
| true | `/clock` 없음 | **0회** | **0.0 s** |
| true | `/clock` 있음 | 4회 | 시뮬레이션 시각 |
| false | — | 5회 | 컴퓨터 시각 |
| true | `ros2 bag play` (`--clock` 없음) | **0회** | 0.0 s |
| true | `ros2 bag play --clock` | 4~5회 | bag 시각 |

`use_sim_time:=true` 인 노드는 `/clock` 토픽이 오기 전까지 시각이 0 이다. 오류는 안 난다. 그냥 **아무 일도 안 일어난다.**

반대로 bag 을 `--clock` 으로 틀어 놓고 노드 하나만 `use_sim_time:=false` 로 두면 이렇게 된다.

```text
ExtrapolationException: Lookup would require extrapolation into the future.
Requested time 1797315209.607803 but the latest data is at time 1700000006.640000,
when looking up transform from frame [base_link] to frame [odom]
```

노드는 **지금 시각**으로 묻는데 tf 버퍼에는 **녹화한 때의 시각**만 있다. 이 실험의 bag 은 약 3년 전 시각으로 찍혀 있어서 차이가 크게 보인다. 실제 현장 bag 도 몇 시간, 며칠씩 차이가 난다.

**해결:** bag 재생은 두 가지가 한 묶음이다.

```bash
ros2 bag play my_bag --clock
ros2 launch my_pkg my.launch.py use_sim_time:=true   # 모든 노드에
```

이렇게 바꾸자 tf 조회가 0/3 에서 **3/3** 이 됐다. launch 파일 안의 노드 하나만 빠져도 그 노드만 어긋나므로, launch 인자 하나로 모든 노드에 같이 넘긴다.

## 실험 3 — tf: 오류 메시지 세 가지

![실험에 쓴 로봇 tf 트리와 흔한 오류 3종](./img_l1_tf_tree.png)

`map → odom → base_link → laser` 트리를 만들고, 일부러 한 곳씩 망가뜨린 뒤 `lookup_transform('map', 'laser', ...)` 를 불렀다.

| 망가뜨린 것 | 예외 | 메시지 |
|---|---|---|
| `base_link→laser` 정적 변환을 안 보냄 | `LookupException` | `"laser" passed to lookupTransform argument source_frame does not exist.` |
| `map→odom` 을 안 보냄 | `ConnectivityException` | `... not part of the same tree. Tf has two or more unconnected trees.` |
| 15초 전 시각으로 조회 | `ExtrapolationException` | `Lookup would require extrapolation into the past.` |
| 0.5초 뒤 시각으로 조회 | `ExtrapolationException` | `Lookup would require extrapolation into the future.` |
| (정상) 최신 시각으로 조회 | 성공 3/3 | — |

메시지만 보고 원인을 고르는 법:

- **does not exist** — 그 frame 을 아무도 안 보낸다. robot_state_publisher 나 static_transform_publisher 가 떠 있는지 본다.
- **not part of the same tree** — frame 은 있는데 중간이 끊겼다. `ros2 run tf2_tools view_frames` 로 그림을 뽑아 끊긴 곳을 본다. `map→odom` 은 AMCL 같은 위치 추정 노드가 보낸다. 위치 추정이 아직 초기화되지 않았을 때 흔히 본다.
- **extrapolation into the past/future** — 시각 문제다. tf 버퍼는 기본 10초만 기억하므로 너무 오래된 시각은 past, 아직 안 온 시각은 future 가 된다. 실험 2 의 시계 설정부터 의심한다.

센서 데이터를 변환할 때는 **메시지에 찍힌 시각**으로 묻고 timeout 을 준다. 그 순간의 로봇 자세로 변환해야 맞기 때문이다.

```python
t = self.tf_buffer.lookup_transform(
    'map', msg.header.frame_id, msg.header.stamp,
    timeout=rclpy.duration.Duration(seconds=0.1))
```

## 틀린 가설 — depth 를 키워도 손실은 안 준다

![발행 200 Hz, 구독 100 Hz 에서 이력 깊이별 큐와 손실](./img_l1_depth_drop.png)

200 Hz 로 1000개를 보내고, 구독 콜백은 한 번에 10 ms 씩 걸리게 했다. 받는 쪽이 초당 100개밖에 처리하지 못하는 상황이다. depth 를 키우거나 RELIABLE 로 바꾸면 손실이 줄 거라고 봤다.

| Reliability | depth | 손실률 | 평균 지연 | 마지막 메시지 지연 |
|---|---|---|---|---|
| BEST_EFFORT | 1 | 50.9 % | 2.6 ms | 5 ms |
| BEST_EFFORT | 10 | 50.0 % | 47.6 ms | 98 ms |
| BEST_EFFORT | 100 | 41.1 % | 501 ms | **1017 ms** |
| RELIABLE | 1 | 51.0 % | 2.5 ms | 2 ms |
| RELIABLE | 10 | 50.0 % | 47.7 ms | 98 ms |
| RELIABLE | 100 | 41.0 % | 501 ms | **1015 ms** |

- 받는 쪽이 절반만 처리할 수 있으면 **절반은 버려진다.** 큐 설정으로는 처리 속도를 못 늘린다.
- depth 100 이 손실을 9 %p 줄인 것은 발행이 끝난 뒤 큐에 쌓여 있던 약 100개를 마저 처리했기 때문이다. 그 대가로 데이터가 **1초 늦었다.** 로봇을 제어할 때는 버려진 데이터보다 1초 늦은 데이터가 더 위험할 수 있다.
- RELIABLE 도 KEEP_LAST 에서는 큐가 넘치면 옛것을 덮어쓴다. "RELIABLE 이면 하나도 안 잃는다"는 틀린 생각이었다.

고치는 길은 구독 쪽 처리를 빠르게 하거나, 발행 속도를 낮추거나, 일부러 depth 1 로 **최신 것만** 쓰는 것이다. 제어 루프는 보통 마지막 것을 택한다.

그럼 아예 버리지 않는 **KEEP_ALL** 로 바꾸면 어떨까? 같은 조건에서 재 봤다.

| History | Reliability | 손실률 | 평균 지연 | 마지막 메시지 지연 |
|---|---|---|---|---|
| KEEP_ALL | BEST_EFFORT | **0 %** | 2.6 s | **5.2 s** |
| KEEP_ALL | RELIABLE | **0 %** | 2.6 s | **5.2 s** |

1000개가 다 왔다. 대신 처리 못 한 메시지가 받는 쪽 큐에 계속 쌓여서, 마지막 메시지는 **5초 넘게 늦게** 처리됐다. 발행자는 막히지 않고 200 Hz 그대로 보냈다(`publish()` 최대 0.2 ms). 5초만 보내서 이 정도이고, 계속 보내면 지연과 메모리가 끝없이 늘어난다. **손실과 지연은 맞바꾸는 관계**이고, 처리 속도가 모자란 문제는 큐로 풀리지 않는다.

## 덤 — 망가진 bag 을 5분 안에 진단하기

현장에서 "이 bag 에서 이상하게 동작했어요"라며 파일만 받는 일이 많다. 그래서 10초짜리 bag 을 일부러 세 군데 망가뜨려 만들고, 진단 스크립트로 찾아봤다.

```text
$ python3 l1_doctor.py bags/broken
  /odom            501 msgs    50.0 Hz  QoS=(reliable,volatile)  skew=-0.800s
  /scan            101 msgs    10.0 Hz  QoS=(best_effort,volatile)  skew=+0.000s
  /tf              501 msgs    50.0 Hz  QoS=(reliable,volatile)  no-header
  /tf_static         1 msgs     0.0 Hz  QoS=(reliable,transient_local)  no-header
TF roots: ['map']  edges: 4
Detected issues (3):
  1. [missing_clock] /clock 토픽이 bag 에 없음
  2. [header_time_skew] /odom 헤더 시각이 bag 기록 시각과 평균 -0.800 s 어긋남
  3. [missing_tf_frame] /scan 이 참조하는 프레임 'laser' 가 /tf 및 /tf_static 에 없음
```

정상 bag 은 0건, 망가진 bag 은 3건을 모두 찾았다. 스크립트가 하는 일은 사람이 명령으로 하나씩 보는 순서와 같다.

1. `ros2 bag info` — 필요한 토픽이 다 있고 Hz 가 맞나
2. `/clock` · `/tf_static` 이 들어 있나
3. 재생하면서 `view_frames` — tf 트리가 이어져 있나
4. 메시지 헤더 시각이 녹화 시각과 맞나 (센서 드라이버의 시계가 어긋나면 여기서 보인다)

하나 더 확인했다. bag 의 `/tf_static` 은 한 번만 녹화돼 있는데, **재생을 시작하고 2초 뒤에 켠 tf 리스너**도 받을까? Jazzy 에서는 3/3 받았다. rosbag2 가 녹화할 때 QoS 를 함께 저장하고, 재생할 때 TRANSIENT_LOCAL 로 다시 보내기 때문이다. 다만 재생이 끝나면 남겨 둔 메시지도 사라진다.

## 현장에서 쓰는 순서

"데이터가 안 와요"를 들으면 이 순서로 본다.

1. `ros2 topic list` · `ros2 node list` — 둘 다 떠 있나 (도메인 ID 가 같은가)
2. `ros2 topic info -v` — 메시지 형식과 **QoS** 가 맞나
3. `ros2 topic hz` — 실제로 몇 Hz 로 오나
4. `use_sim_time` 이 모든 노드에서 같은가, `/clock` 이 오나
5. `view_frames` — tf 가 이어져 있나, 오류 메시지는 셋 중 무엇인가

## 면접에서 이렇게 답한다

<details><summary>토픽에 발행자도 구독자도 있는데 메시지가 안 옵니다. 무엇을 확인하나요?</summary>

`ros2 topic info -v` 로 양쪽 QoS 를 봅니다. 직접 해 보니 발행 BEST_EFFORT, 구독 RELIABLE 이면 30개 중 0개가 왔고, 오류 없이 경고 한 줄만 찍혔습니다. 센서 드라이버는 대부분 BEST_EFFORT 라서 구독자를 `qos_profile_sensor_data` 로 맞춥니다.
</details>

<details><summary>센서 데이터 손실이 많은데 RELIABLE 로 바꾸면 되나요?</summary>

손실 원인부터 봅니다. 받는 쪽 처리 속도가 모자란 경우라면 안 됩니다. 200 Hz 발행, 100 Hz 처리로 재 보니 RELIABLE 도 BEST_EFFORT 도 손실이 약 50 % 로 같았고, depth 를 100 으로 키우면 손실은 41 % 로 조금 줄었지만 데이터가 1초 늦어졌습니다. 콜백 처리 시간을 줄이거나 최신 것만 쓰는 쪽으로 고칩니다.
</details>

<details><summary>bag 을 재생하니 tf 에서 extrapolation 오류가 납니다.</summary>

노드가 지금 시각으로 조회하는데 버퍼에는 녹화 시각만 있어서입니다. `ros2 bag play --clock` 으로 bag 시각을 내보내고 모든 노드를 `use_sim_time:=true` 로 띄웁니다. 실측에서 0/3 이던 조회가 3/3 이 됐습니다. `--clock` 만 빼먹으면 이번에는 시계가 0 에서 멈춰 타이머가 아예 안 돕니다.
</details>

<details><summary>tf 오류 메시지만 보고 원인을 어떻게 구분하나요?</summary>

does not exist 는 그 frame 을 아무도 안 보내는 것, not part of the same tree 는 중간 연결이 끊긴 것, extrapolation 은 시각 문제입니다. 셋을 일부러 만들어 보니 예외 종류도 LookupException, ConnectivityException, ExtrapolationException 으로 각각 달랐습니다.
</details>

## 측정 환경

- 2026-12-15, Ubuntu 24.04, ROS 2 Jazzy, Fast DDS (`rmw_fastrtps_cpp` 8.4.5)
- rclpy 7.1.13 · tf2_ros 0.36.23 · rosbag2 0.26.11 (mcap)
- 다른 ROS 프로그램과 섞이지 않게 별도 도메인 + 이 컴퓨터 안에서만 통신(`ROS_AUTOMATIC_DISCOVERY_RANGE=LOCALHOST`)
- 모든 실험 3회 반복. 표의 숫자는 평균이다. 손실률은 세 번 모두 평균에서 0.3 %p 안이었고, 지연은 회마다 몇 ms 씩 달랐다.

이전 글: [Humble 에서 Jazzy 로 옮기면 로봇이 멈추는 이유](/blog/humble-to-jazzy-robot-stops/)
