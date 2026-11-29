/**
 * Basic usage: sync values, Promises, rejections, tags and custom layouts.
 *
 * Run (development mode, all tags):
 *   DEBUGGY='*' bun examples/01-basic.ts
 *   DEBUGGY='*' node --experimental-strip-types examples/01-basic.ts
 *
 * In your own project, import from "@en32/debuggy" instead of the relative path.
 */

import { debuggy } from "../src/index.ts";
import { log } from "./_log.ts";

interface User {
  id: number;
  name: string;
}

const users: User[] = [
  { id: 1, name: "Alice" },
  { id: 2, name: "Bob" },
];

const fetchUsers = (): Promise<User[]> =>
  new Promise((resolve) => setTimeout(() => resolve(users), 15));

const failing = (): Promise<never> => Promise.reject(new Error("connection refused"));

async function main(): Promise<void> {
  // 1. Sync value: logged immediately, the same value is returned.
  const total = debuggy("[MATH] sum %j")(users.reduce((n, u) => n + u.id, 0));

  // 2. Promise: logged when it settles, a derived Promise is returned.
  const list = await debuggy("[SQL] users %t")(fetchUsers());

  // 3. Rejection: logged, then rethrown to the caller.
  try {
    await debuggy("[SQL] broken query")(failing());
  } catch (error) {
    log("caught:", (error as Error).message);
  }

  // 4. Custom layout with meta placeholders (replaces the default tree).
  //    %f file, %l line:col, %n function, %e duration, %k type, %J one-line JSON.
  await debuggy("[SQL] %f:%l %n took %e %k %J")(fetchUsers());

  // 5. Expression and variable extraction: %x and %v read the call site source.
  const first = debuggy("[DEBUG] %v = %x")(list[0]);

  log({ total, first });
}

await main();
