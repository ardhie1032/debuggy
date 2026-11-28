import { debuggy } from "../../src/index.ts";

/** Loaded with a dynamic `import()` at runtime. */
export async function loadReport(): Promise<{ total: number }> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  return debuggy("[LAZY] loadReport %n")(Promise.resolve({ total: 3 }));
}
