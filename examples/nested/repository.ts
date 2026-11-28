import { debuggy } from "../../src/index.ts";

export interface User {
  id: number;
  name: string;
}

const rows: User[] = [
  { id: 1, name: "Alice" },
  { id: 2, name: "Bob" },
];

/** Lowest layer: sync and async calls both report this file. */
export class UserRepository {
  /** Sync call. */
  cached(): User[] {
    return debuggy("[REPO] cached %n")(rows);
  }

  /** Async call: the position is captured before the `await`s run. */
  async findAll(): Promise<User[]> {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return debuggy("[REPO] findAll %n")(Promise.resolve(rows));
  }
}
