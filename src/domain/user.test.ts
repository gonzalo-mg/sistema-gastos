import { describe, expect, test } from "bun:test";
import { User } from "./user";

describe("User", () => {
  test("creates a valid User with a non-empty id and role", () => {
    const created = User.create("manager");

    expect(created.isOk).toBe(true);
    if (!created.isOk) return;

    expect(typeof created.value.id).toBe("string");
    expect(created.value.id.length).toBeGreaterThan(0);
    expect(created.value.role).toBe("manager");
  });

  test("generates distinct ids for separate users", () => {
    const first = User.create("basic");
    const second = User.create("basic");

    expect(first.isOk && second.isOk).toBe(true);
    if (!first.isOk || !second.isOk) return;

    expect(first.value.id).not.toBe(second.value.id);
    expect(first.value.equals(second.value)).toBe(false);
  });

  test("identifies manager and finance roles accurately", () => {
    const basicUser = User.create("basic");
    const managerUser = User.create("manager");
    const financeUser = User.create("finance");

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
    const created = User.create("finance");
    expect(created.isOk).toBe(true);
    if (!created.isOk) return;

    const user = created.value;
    expect(user.equals(user)).toBe(true);
  });
});