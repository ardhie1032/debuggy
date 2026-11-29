/**
 * Function names (%n) with async code and inline handlers.
 *
 * The function name comes from the stack, so anonymous functions are reported as
 * `<anonymous>`. `debuggy.scope()` attaches a name that follows `await`s.
 *
 * Run:
 *   DEBUGGY='*' bun examples/02-async-handlers.ts
 */

import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";

type Handler = (id: number) => Promise<unknown>;

const routes = new Map<string, Handler>();
const get = (path: string, handler: Handler): void => void routes.set(path, handler);

const db = {
  find: (id: number): Promise<{ id: number }> =>
    new Promise((resolve) => setTimeout(() => resolve({ id }), 5)),
};

// Named method: reported as `UsersController.show`, even after an `await`.
class UsersController {
  async show(id: number): Promise<unknown> {
    await Promise.resolve();
    return debuggy("[HTTP] %n at %p")(db.find(id));
  }
}
const controller = new UsersController();
get("/users/:id", (id) => controller.show(id));

// Inline anonymous handler: reported as `<anonymous>`.
get("/anonymous/:id", async (id) => {
  await Promise.resolve();
  return debuggy("[HTTP] %n at %p")(db.find(id));
});

// Anonymous handler wrapped in a scope: reported with the scope name, always.
get("/scoped/:id", (id) =>
  debuggy.scope("GET /scoped/:id", async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return debuggy("[HTTP] %n at %p")(db.find(id));
  }),
);

// Scopes nest (the innermost wins) and are visible to default layouts too.
get("/nested/:id", (id) =>
  debuggy.scope("GET /nested/:id", async () => {
    const user = await debuggy("[HTTP] outer")(db.find(id));
    return debuggy.scope("load profile", () => debuggy("[HTTP] inner")(db.find(user.id)));
  }),
);

for (const [path, handler] of routes) {
  log(`--- ${path}`);
  await handler(1);
}
