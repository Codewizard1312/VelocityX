export interface NeuralPolicyArtifact {
  model: string;
  algorithm: string;
  architecture: [number, number, number];
  param_count: number;
  training: {
    generations: number;
    population_size: number;
    total_env_steps: number;
    train_duration_s: number;
    best_train_reward: number;
  };
  held_out_evaluation: {
    neural_policy: {
      avg_reward: number;
      lap_completion_rate: number;
      avg_collisions: number;
      avg_lap_time_s: number;
    };
    rule_based_baseline: {
      avg_reward: number;
      lap_completion_rate: number;
      avg_collisions: number;
      avg_lap_time_s: number;
    };
    inference_latency_us: number;
  };
  weights: {
    w1: number[][];
    b1: number[];
    w2: number[][];
    b2: number[];
  };
}

let cachedArtifact: NeuralPolicyArtifact | null = null;

export async function loadNeuralPolicy(): Promise<NeuralPolicyArtifact | null> {
  if (cachedArtifact) return cachedArtifact;
  try {
    const res = await fetch('/assets/ml/policy_weights.json');
    if (!res.ok) return null;
    const data = (await res.json()) as NeuralPolicyArtifact;
    if (!data?.weights?.w1 || !data?.weights?.w2) return null;
    cachedArtifact = data;
    return data;
  } catch {
    return null;
  }
}

export function inferNeuralAction(
  artifact: NeuralPolicyArtifact,
  obs: [number, number, number, number, number, number, number],
): { steer: number; throttle: number; brake: number; nitro: boolean } {
  const { w1, b1, w2, b2 } = artifact.weights;
  const hLen = b1.length;
  const h = new Float32Array(hLen);
  for (let j = 0; j < hLen; j++) {
    let sum = b1[j];
    for (let i = 0; i < obs.length; i++) {
      sum += obs[i] * w1[i][j];
    }
    h[j] = Math.tanh(sum);
  }
  const out = [0, 0, 0, 0];
  for (let k = 0; k < 4; k++) {
    let sum = b2[k];
    for (let j = 0; j < hLen; j++) {
      sum += h[j] * w2[j][k];
    }
    out[k] = Math.tanh(sum);
  }
  return {
    steer: Math.max(-1, Math.min(1, out[0])),
    throttle: Math.max(0, Math.min(1, 0.5 + 0.5 * out[1])),
    brake: Math.max(0, Math.min(1, out[2])),
    nitro: out[3] > 0.35,
  };
}
