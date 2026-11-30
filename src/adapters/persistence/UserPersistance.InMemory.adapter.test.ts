import { describe, expect, it } from "bun:test";
import { UserPersistenceInMemory } from "./UserPersistance.InMemory.adapter";
import { User, parseUserId, type UserId, type UserRole } from "@/domain/user";
import { type Result } from "@/domain/result";

function unwrapOk<T, E>(result: Result<T, E>): T {
  expect(result.isOk).toBe(true);
  if (!result.isOk) {
    throw new Error(`Expected Ok result, got error: ${JSON.stringify(result.value)}`);
  }
  return result.value;
}

function makeUserId(rawId: string): UserId {
  return unwrapOk(parseUserId(rawId));
}

function makeUser(rawId: string, role: UserRole): User {
  return unwrapOk(User.create(makeUserId(rawId), role));
}

describe("UserPersistenceInMemory", () => {
  it("returns null when loading a user id that does not exist", async () => {
    const repo = new UserPersistenceInMemory();
    const missingId = makeUserId("user-missing");

    const loaded = unwrapOk(await repo.loadById(missingId));

    expect(loaded).toBeNull();
  });

  it("saves and loads a user by id", async () => {
    const repo = new UserPersistenceInMemory();
    const user = makeUser("user-1", "basic");

    unwrapOk(await repo.save(user));
    const loaded = unwrapOk(await repo.loadById(user.getId()));

    expect(loaded).toBe(user);
  });

  it("overwrites an existing user when saving with the same id", async () => {
    const repo = new UserPersistenceInMemory();
    const initialUser = makeUser("user-2", "basic");
    const promotedUser = makeUser("user-2", "manager");

    unwrapOk(await repo.save(initialUser));
    unwrapOk(await repo.save(promotedUser));
    const loaded = unwrapOk(await repo.loadById(initialUser.getId()));

    expect(loaded).toBe(promotedUser);
    expect(loaded?.isManager()).toBe(true);
  });

  it("pre-populates initial users passed to the constructor", async () => {
    const firstUser = makeUser("user-seed-1", "basic");
    const secondUser = makeUser("user-seed-2", "finance");

    const repo = new UserPersistenceInMemory([firstUser, secondUser]);

    expect(unwrapOk(await repo.loadById(firstUser.getId()))).toBe(firstUser);
    expect(unwrapOk(await repo.loadById(secondUser.getId()))).toBe(secondUser);
  });
});