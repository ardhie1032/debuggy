import { debuggy } from "../../src/index.ts";
import { UserRepository } from "./repository.ts";
import type { User } from "./repository.ts";

/** Middle layer: calls the repository and logs its own result. */
export class UserService {
  private readonly repo = new UserRepository();

  list(): Promise<User[]> {
    // The expression is evaluated by the repository (another file),
    // but this entry still points at this line in this file.
    return debuggy("[SERVICE] list %n")(this.repo.findAll());
  }

  names(): string[] {
    return debuggy("[SERVICE] names %n")(this.repo.cached().map((u) => u.name));
  }

  async firstUser(): Promise<User | undefined> {
    const users = await this.list();
    return debuggy("[SERVICE] first %n")(users[0]);
  }
}
