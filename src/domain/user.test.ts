import { describe, expect, test } from "bun:test";
import { User, parseUserId, type UserId } from "./user";

function expectUserId(raw: string): UserId {
  const parsed = parseUserId(raw);
  expect(parsed.isOk).toBe(true);
  if (!parsed.isOk) {
    throw new Error(`Expected valid UserId, got violation: ${parsed.value.kind}`);
  }
  return parsed.value;
}

describe("parseUserId", () => {
  test("parses a non-empty id and trims surrounding whitespace", () => {
    const parsed = parseUserId("  user-123  ");

    expect(parsed.isOk).toBe(true);
    if (!parsed.isOk) return;

    expect(parsed.value).toBe("user-123" as UserId);
  });

  test("rejects empty or whitespace-only ids", () => {
    const empty = parseUserId("");
    const spaces = parseUserId("   ");

    expect(empty.isOk).toBe(false);
    if (!empty.isOk) {
      expect(empty.value.kind).toBe("EMPTY_IDENTIFIER");
    }

    expect(spaces.isOk).toBe(false);
    if (!spaces.isOk) {
      expect(spaces.value.kind).toBe("EMPTY_IDENTIFIER");
    }
  });
});

describe("User", () => {
  test("creates a valid User with a non-empty id and role", () => {
    const id = expectUserId("user-1");
    const created = User.create(id, "manager");

    expect(created.isOk).toBe(true);
    if (!created.isOk) return;

    expect(created.value.id).toBe(id);
    expect(created.value.role).toBe("manager");
  });

  test("identifies basic, manager and finance roles accurately", () => {
    const basicUser = User.create(expectUserId("u-basic"), "basic");
    const managerUser = User.create(expectUserId("u-manager"), "manager");
    const financeUser = User.create(expectUserId("u-finance"), "finance");

    expect(basicUser.isOk && managerUser.isOk && financeUser.isOk).toBe(true);
    if (!basicUser.isOk || !managerUser.isOk || !financeUser.isOk) return;

    expect(basicUser.value.isManager()).toBe(false);
    expect(basicUser.value.isFinance()).toBe(false);

    expect(managerUser.value.isManager()).toBe(true);
    expect(managerUser.value.isFinance()).toBe(false);

    expect(financeUser.value.isManager()).toBe(false);
    expect(financeUser.value.isFinance()).toBe(true);
  });

  test("compares equality by id", () => {
    const idA = expectUserId("user-a");
    const idB = expectUserId("user-b");

    const userA1 = User.create(idA, "basic");
    const userA2 = User.create(idA, "manager");
    const userB = User.create(idB, "basic");

    expect(userA1.isOk && userA2.isOk && userB.isOk).toBe(true);
    if (!userA1.isOk || !userA2.isOk || !userB.isOk) return;

    expect(userA1.value.equals(userA1.value)).toBe(true);
    expect(userA1.value.equals(userA2.value)).toBe(true);
    expect(userA1.value.equals(userB.value)).toBe(false);
  });
});