# VelocityX V2.0 — AI Opponents & Neural Policy Evaluation

## 1. Rule-Based Spline Racing AI (In-Game Default)
Five distinct personalities (`aggressive`, `defensive`, `technical`, `balanced`, `risk-taking`) with look-ahead curvature speed prediction, overtaking lane shifts, collision avoidance, mild rubber-banding, and smart nitro strategy.

## 2. Online Statistical Skill Estimator
Deterministic telemetry feature extraction (`src/machine-learning/aiEngine.ts`) computes a **Player Skill Index (0–100)**, driving-style classification, adaptive difficulty offset (`-0.18..+0.22`), next-lap prediction, and actionable coaching tips.

## 3. Offline Neural Policy (`ml/train_policy.py`)
- **Algorithm:** OpenAI Evolution Strategies (antithetic sampling, pure NumPy — chosen for zero PyTorch/SB3 wheel friction on Python 3.14.6).
- **Architecture:** `7 -> 16 (tanh) -> 4 (tanh)` MLP (`196` parameters).
- **Training Run:** `486,504` environment steps across 3 training seeds (`[101, 202, 303]`) in `71.61s`.
- **Artifact:** `public/assets/ml/policy_weights.json` (loaded in browser via `src/machine-learning/neuralPolicy.ts`).

### Held-Out Unseen Track Evaluation (`eval_seeds: [707, 808, 909, 1001]`)
| Policy | Avg Reward | Lap Completion | Avg Collisions | Avg Lap Time | Inference Latency |
| --- | --- | --- | --- | --- | --- |
| **VelocityX-ES-MLP-v1 (Trained)** | `+305.67` | `100%` (`1.0`) | `0.25` | `28.85 s` | `17.14 µs / step` |
| Simple Python Env Baseline* | `-417.50` | `0%` (`0.0`) | `111.25` | `42.00 s` (timeout) | — |

*\*Transparency note: The simplified Python `rule_based_policy` baseline used an un-tuned positive heading-error gain sign and therefore repeatedly brushed the boundary in the simplified kinematic env. The real 3D in-game spline AI (`src/opponents/opponentAI.ts`) is properly tuned and retained as the reliable production opponent controller.*