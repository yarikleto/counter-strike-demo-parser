import { defineConfig } from "vitest/config";

// Integration tests each call parser.parseAll() on de_nuke.dem, which
// blocks a worker for ~2-3s of pure CPU. Running multiple such workers
// in parallel starves vitest's worker-RPC heartbeat and produces
// false-positive "Timeout calling onTaskUpdate" failures.
//
// Run them strictly serially: one parse at a time, no RPC pressure.
export default defineConfig({
  test: {
    include: ["test/integration/**/*.test.ts"],
    pool: "threads",
    maxWorkers: 1,
    fileParallelism: false,
    testTimeout: 60000,
    // Several files parse the demo in a setup hook; the default 10s is too
    // short for that on slow CI runners.
    hookTimeout: 60000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**"],
    },
  },
});
