import { debuggy } from "../../src/index.ts";
import { UserService } from "./service.ts";

const service = new UserService();

/** Top layer: a named async handler and a scoped anonymous one. */
export async function showUsers(): Promise<string[]> {
  const users = await debuggy("[CTRL] showUsers %n")(service.list());
  return users.map((u) => u.name);
}

/** Anonymous inline callback inside a scope: the scope names it. */
export const route = (path: string): Promise<unknown> =>
  debuggy.scope(`GET ${path}`, async () => {
    await Promise.resolve();
    const first = await service.firstUser();
    return debuggy("[CTRL] route %n")(first);
  });
