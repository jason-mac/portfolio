// The Work panel: one card per job, newest first.

export interface Job {
  /** Card id, so the 3D district can point at it. */
  id: string;
  company: string;
  when: string;
  role: string;
  /** Not started yet: drawn with a dashed border. */
  soon?: boolean;
  bullets?: string[];
  /** One line instead of bullets. */
  summary?: string;
}

export const JOBS: Job[] = [
  {
    id: 'card-tt',
    company: 'Tenstorrent',
    when: 'May 2026 – Present',
    role: 'Software Engineer Intern, AI Inference · Toronto',
    bullets: [
      'Contributed to a C++ disaggregated LLM inference engine and the tt-mlir compiler stack for PyTorch/JAX.',
      "Deployed disaggregated speculative decoding for Kimi K2.7 with a DFlash draft model on 20 decode and 8 prefill nodes via NVIDIA Dynamo. This helped with its OpenRouter launch as Tenstorrent's first revenue-generating model.",
      "Implemented engine-side multi-token prediction (MTP) for DeepSeek and GLM, defining a tile-aligned lookahead token interface with kernel developers. It was used in GLM's release, which peaked at $5K/day in revenue.",
      'Designed prefix caching for linear-attention models like Kimi K3, migrating recurrent-state snapshots across device memory, host memory and a global KV store to cut TTFT on shared prefixes.',
      'Unblocked a tt-mlir runtime upgrade by constant-folding isFinite on integer tensors at compile time.',
      'Extended multi-host distributed runtime systems, using Slurm for multi-node jobs, and integrated performance profiling tools.',
    ],
  },
  {
    id: 'card-amzn',
    company: 'Amazon',
    when: 'Incoming',
    role: 'Incoming Software Development Engineer Intern, AI Agent Labs · Vancouver',
    soon: true,
    summary:
      'Will build distributed infrastructure for agentic AI systems across Amazon services.',
  },
];
