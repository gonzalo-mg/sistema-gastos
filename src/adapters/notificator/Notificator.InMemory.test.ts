import { describe, expect, it } from "bun:test";
import { NotificatorInMemory } from "./Notificator.InMemory";
import { Expense, parseExpenseId, type ExpenseId, type ExpenseProps } from "@/domain/expense";
import { User, parseUserId, type UserRole } from "@/domain/user";
import { Amount } from "@/domain/ammount";
import { LocalDate } from "@/domain/local-date";
import { type NonEmptyText } from "@/domain/nonEmptyText";
import { type Result } from "@/domain/result";

function unwrapOk<T, E>(result: Result<T, E>): T {
  expect(result.isOk).toBe(true);
  if (!result.isOk) {
    throw new Error(`Expected Ok result, got error: ${JSON.stringify(result.value)}`);
  }
  return result.value;
}

function unwrapErr<T, E>(result: Result<T, E>): E {
  expect(result.isOk).toBe(false);
  if (result.isOk) {
    throw new Error(`Expected NotOk result, got value: ${JSON.stringify(result.value)}`);
  }
  return result.value;
}

function makeUser(rawId: string, role: UserRole): User {
  const userId = unwrapOk(parseUserId(rawId));
  return unwrapOk(User.create(userId, role));
}

function makeExpenseId(raw: string): ExpenseId {
  return unwrapOk(parseExpenseId(raw));
}

function nonEmpty(text: string): NonEmptyText {
  return text as NonEmptyText;
}

function makeDate(iso: string): LocalDate {
  return unwrapOk(LocalDate.parse(iso));
}

function createSnapshot(id: string, amountCents: number): ExpenseProps {
  const user = makeUser("user-1", "basic");
  const expense = unwrapOk(
    Expense.create({
      expenseId: makeExpenseId(id),
      submittedBy: user,
      amount: Amount.createConstantFromCents(amountCents),
      category: "equipment",
      description: nonEmpty(`Item ${id}`),
      submittedAt: makeDate("2026-11-30"),
    }),
  );
  return expense.toSnapshot();
}

describe("NotificatorInMemory", () => {
  it("returns ok result and records the sent snapshot", async () => {
    const notificator = new NotificatorInMemory();
    const snap = createSnapshot("exp-1", 15000);

    const res = await notificator.notify(snap);
    unwrapOk(res);

    expect(notificator.getSent()).toHaveLength(1);
    expect(notificator.getSent()[0]).toEqual(snap);
  });

  it("records multiple snapshots in order", async () => {
    const notificator = new NotificatorInMemory();
    const firstSnap = createSnapshot("exp-1", 15000);
    const secondSnap = createSnapshot("exp-2", 45000);

    unwrapOk(await notificator.notify(firstSnap));
    unwrapOk(await notificator.notify(secondSnap));

    expect(notificator.getSent()).toHaveLength(2);
    expect(notificator.getSent()[0]).toEqual(firstSnap);
    expect(notificator.getSent()[1]).toEqual(secondSnap);
  });

  it("returns an error when snapshot is missing at runtime", async () => {
    const notificator = new NotificatorInMemory();

    const err = unwrapErr(await notificator.notify(null as unknown as ExpenseProps));

    expect(err).toBeInstanceOf(Error);
    expect(err.message).toContain("NotificatorInMemory");
    expect(notificator.getSent()).toHaveLength(0);
  });
});