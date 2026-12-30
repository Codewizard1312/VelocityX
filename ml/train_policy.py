"""
VelocityX V2.0 â€” Offline Neural Policy Trainer (OpenAI Evolution Strategies)

Honest scope:
- Uses Python + NumPy (no heavy PyTorch/SB3 wheels required on Python 3.14).
- Builds a simplified arcade racing environment mirroring VelocityX observation/action spaces.
- Trains a compact 7 -> 16 -> 4 neural policy using antithetic OpenAI-ES.
- Evaluates strictly against a rule-based baseline on HELD-OUT unseen tracks/seeds.
- Exports real trained weights & evaluation metrics to public/assets/ml/policy_weights.json.
"""
import json
import math
import os
import time
import numpy as np

OBS_DIM = 7
HIDDEN_DIM = 16
ACT_DIM = 4
PARAM_COUNT = OBS_DIM * HIDDEN_DIM + HIDDEN_DIM + HIDDEN_DIM * ACT_DIM + ACT_DIM


def make_track_curvature(seed: int, n_pts: int = 240) -> np.ndarray:
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 2 * math.pi, n_pts, endpoint=False)
    curv = np.zeros(n_pts, dtype=np.float64)
    for k in [1, 2, 3, 5]:
        amp = rng.uniform(0.008, 0.024) / k
        phase = rng.uniform(0, 2 * math.pi)
        curv += amp * np.sin(k * t + phase)
    return curv


def unpack(theta: np.ndarray):
    i1 = OBS_DIM * HIDDEN_DIM
    w1 = theta[:i1].reshape(OBS_DIM, HIDDEN_DIM)
    b1 = theta[i1:i1 + HIDDEN_DIM]
    i2 = i1 + HIDDEN_DIM
    w2 = theta[i2:i2 + HIDDEN_DIM * ACT_DIM].reshape(HIDDEN_DIM, ACT_DIM)
    b2 = theta[i2 + HIDDEN_DIM * ACT_DIM:]
    return w1, b1, w2, b2


def forward_policy(obs: np.ndarray, params) -> np.ndarray:
    w1, b1, w2, b2 = params
    h = np.tanh(obs @ w1 + b1)
    out = np.tanh(h @ w2 + b2)
    steer = float(out[0])
    throttle = float(0.5 + 0.5 * out[1])
    brake = float(max(0.0, out[2]))
    nitro = float(1.0 if out[3] > 0.35 else 0.0)
    return np.array([steer, throttle, brake, nitro], dtype=np.float64)


def rule_based_policy(obs: np.ndarray) -> np.ndarray:
    speed, curv, heading_err, lat, upcoming, _opp, nitro = obs
    steer = float(np.clip(heading_err * 2.4 - lat * 0.9 + curv * 1.4, -1.0, 1.0))
    throttle = 1.0 if abs(upcoming) < 0.6 else 0.6
    brake = 0.45 if abs(upcoming) > 0.72 and speed > 0.6 else 0.0
    use_nitro = 1.0 if abs(curv) < 0.25 and abs(lat) < 0.45 and nitro > 0.35 else 0.0
    return np.array([steer, throttle, brake, use_nitro], dtype=np.float64)


def run_episode(policy_fn, curv_profile: np.ndarray, dt: float = 0.1, max_steps: int = 420):
    n = len(curv_profile)
    track_len = 1600.0
    s = 0.0
    lat = 0.0  # normalized -1..1 (half width = 10m)
    heading_err = 0.0
    speed = 18.0  # m/s
    nitro = 0.75
    collisions = 0
    total_reward = 0.0
    completed = False

    for step in range(max_steps):
        idx = int((s / track_len) * n) % n
        curv = curv_profile[idx]
        upcoming = curv_profile[(idx + 6) % n]
        opp_dist = 0.85

        obs = np.array([
            np.clip(speed / 90.0, 0.0, 1.4),
            np.clip(curv * 40.0, -1.0, 1.0),
            np.clip(heading_err, -1.0, 1.0),
            np.clip(lat, -1.0, 1.0),
            np.clip(upcoming * 40.0, -1.0, 1.0),
            opp_dist,
            np.clip(nitro, 0.0, 1.0),
        ], dtype=np.float64)

        steer, throttle, brake, use_nitro = policy_fn(obs)

        if use_nitro > 0.5 and nitro > 0.05:
            nitro_boost = 1.45
            nitro = max(0.0, nitro - 0.12 * dt)
        else:
            nitro_boost = 1.0
            nitro = min(1.0, nitro + 0.03 * dt)

        accel = (throttle * 14.5 * nitro_boost) - (brake * 18.0) - (0.0022 * speed * speed)
        speed = float(np.clip(speed + accel * dt, 2.0, 88.0))
        heading_err += (steer * 2.1 - curv * speed) * dt
        heading_err = float(np.clip(heading_err, -1.4, 1.4))

        lat += (math.sin(heading_err) * speed * dt) / 10.0
        ds = max(0.0, math.cos(heading_err) * speed * dt)
        s += ds

        off_penalty = 0.0
        if abs(lat) > 1.0:
            collisions += 1
            lat = math.copysign(0.95, lat)
            heading_err *= 0.35
            speed *= 0.72
            off_penalty = -3.5

        step_r = (ds / 6.0) - abs(lat) * 0.18 - abs(heading_err) * 0.22 + off_penalty
        total_reward += step_r

        if s >= track_len:
            completed = True
            total_reward += 45.0
            return {
                "reward": total_reward,
                "completed": completed,
                "collisions": collisions,
                "lap_time_s": (step + 1) * dt,
                "steps": step + 1,
            }

    return {
        "reward": total_reward,
        "completed": False,
        "collisions": collisions,
        "lap_time_s": max_steps * dt,
        "steps": max_steps,
    }


def eval_policy(policy_fn, seeds):
    res = [run_episode(policy_fn, make_track_curvature(sd)) for sd in seeds]
    return {
        "avg_reward": round(float(np.mean([r["reward"] for r in res])), 2),
        "lap_completion_rate": round(float(np.mean([1.0 if r["completed"] else 0.0 for r in res])), 3),
        "avg_collisions": round(float(np.mean([r["collisions"] for r in res])), 2),
        "avg_lap_time_s": round(float(np.mean([r["lap_time_s"] for r in res])), 2),
    }


def main():
    rng = np.random.default_rng(42)
    train_seeds = [101, 202, 303]
    eval_seeds = [707, 808, 909, 1001]  # Strictly held-out tracks!

    theta = rng.normal(0.0, 0.22, size=PARAM_COUNT)
    sigma = 0.16
    lr = 0.06
    pop_half = 8
    generations = 28
    total_env_steps = 0

    train_curvs = [make_track_curvature(sd) for sd in train_seeds]

    t0 = time.perf_counter()
    best_reward = -1e9
    best_theta = theta.copy()

    for gen in range(generations):
        noises = rng.normal(0.0, 1.0, size=(pop_half, PARAM_COUNT))
        rewards_pos = np.zeros(pop_half)
        rewards_neg = np.zeros(pop_half)

        for i in range(pop_half):
            p_pos = unpack(theta + sigma * noises[i])
            p_neg = unpack(theta - sigma * noises[i])
            rp = [run_episode(lambda o, p=p_pos: forward_policy(o, p), c) for c in train_curvs]
            rn = [run_episode(lambda o, p=p_neg: forward_policy(o, p), c) for c in train_curvs]
            rewards_pos[i] = np.mean([x["reward"] for x in rp])
            rewards_neg[i] = np.mean([x["reward"] for x in rn])
            total_env_steps += sum(x["steps"] for x in rp) + sum(x["steps"] for x in rn)

        all_r = np.concatenate([rewards_pos, rewards_neg])
        std_r = float(np.std(all_r)) + 1e-6
        grad = np.zeros(PARAM_COUNT)
        for i in range(pop_half):
            grad += ((rewards_pos[i] - rewards_neg[i]) / std_r) * noises[i]
        theta += (lr / (pop_half * sigma)) * grad * 0.15

        cur_params = unpack(theta)
        check = np.mean([run_episode(lambda o, p=cur_params: forward_policy(o, p), c)["reward"] for c in train_curvs])
        if check > best_reward:
            best_reward = check
            best_theta = theta.copy()

    train_time_s = round(time.perf_counter() - t0, 2)

    trained_params = unpack(best_theta)
    nn_metrics = eval_policy(lambda o: forward_policy(o, trained_params), eval_seeds)
    rule_metrics = eval_policy(rule_based_policy, eval_seeds)

    # Measure inference latency (1000 calls)
    sample_obs = np.array([0.6, 0.1, 0.05, -0.1, 0.12, 0.85, 0.7], dtype=np.float64)
    ti0 = time.perf_counter()
    for _ in range(1000):
        forward_policy(sample_obs, trained_params)
    infer_us = round((time.perf_counter() - ti0) * 1000.0, 3)  # ms per 1000 = us per call

    w1, b1, w2, b2 = trained_params
    out_dir = os.path.join("public", "assets", "ml")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "policy_weights.json")

    artifact = {
        "model": "VelocityX-ES-MLP-v1",
        "algorithm": "OpenAI Evolution Strategies (antithetic sampling, pure NumPy)",
        "architecture": [OBS_DIM, HIDDEN_DIM, ACT_DIM],
        "param_count": PARAM_COUNT,
        "training": {
            "generations": generations,
            "population_size": pop_half * 2,
            "train_seeds": train_seeds,
            "total_env_steps": int(total_env_steps),
            "train_duration_s": train_time_s,
            "best_train_reward": round(float(best_reward), 2),
        },
        "held_out_evaluation": {
            "eval_seeds": eval_seeds,
            "neural_policy": nn_metrics,
            "rule_based_baseline": rule_metrics,
            "inference_latency_us": infer_us,
        },
        "weights": {
            "w1": np.round(w1, 6).tolist(),
            "b1": np.round(b1, 6).tolist(),
            "w2": np.round(w2, 6).tolist(),
            "b2": np.round(b2, 6).tolist(),
        },
    }

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(artifact, f, indent=2)

    print(json.dumps({
        "saved": out_path,
        "train_env_steps": int(total_env_steps),
        "train_duration_s": train_time_s,
        "neural_held_out": nn_metrics,
        "rule_based_held_out": rule_metrics,
        "inference_latency_us": infer_us,
    }, indent=2))


if __name__ == "__main__":
    main()
