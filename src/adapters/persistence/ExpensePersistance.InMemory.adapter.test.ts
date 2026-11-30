import { describe, expect, it } from "bun:test";
import { ExpensePersistenceInMemory } from "./ExpensePersistance.InMemory.adapter";
import { Expense, parseExpenseId, type ExpenseId } from "@/domain/expense";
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

function createExpense(params: {
  id: string;
  submittedBy: User;
  amountCents: number;
  submittedAt: LocalDate;
}): Expense {
  return unwrapOk(
    Expense.create({
      expenseId: makeExpenseId(params.id),
      submittedBy: params.submittedBy,
      amount: Amount.createConstantFromCents(params.amountCents),
      category: "equipment",
      description: nonEmpty("Mechanical keyboard"),
      submittedAt: params.submittedAt,
    }),
  );
}

describe("ExpensePersistenceInMemory", () => {
  it("returns null when loading an id that does not exist", async () => {
    const repo = new ExpensePersistenceInMemory();
    const missingId = makeExpenseId("exp-does-not-exist");

    const loaded = unwrapOk(await repo.loadById(missingId));

    expect(loaded).toBeNull();
  });

  it("saves and loads an expense by id", async () => {
    const repo = new ExpensePersistenceInMemory();
    const user = makeUser("user-1", "basic");
    const expense = createExpense({
      id: "exp-1",
      submittedBy: user,
      amountCents: 25000,
      submittedAt: makeDate("2026-11-30"),
    });

    unwrapOk(await repo.save(expense));
    const loaded = unwrapOk(await repo.loadById(expense.getId()));

    expect(loaded).toBe(expense);
  });

  it("overwrites an existing expense when saving with the same id", async () => {
    const repo = new ExpensePersistenceInMemory();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const original = createExpense({
      id: "exp-2",
      submittedBy: submitter,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    const approved = unwrapOk(
      original.approve(manager, nonEmpty("Approved"), makeDate("2026-11-30")),
    );

    unwrapOk(await repo.save(original));
    unwrapOk(await repo.save(approved));
    const loaded = unwrapOk(await repo.loadById(original.getId()));

    expect(loaded).toBe(approved);
    expect(loaded?.getStatus()).toBe("approved");
  });

  it("pre-populates initial expenses passed to the constructor", async () => {
    const user = makeUser("user-1", "basic");
    const first = createExpense({
      id: "exp-seed-1",
      submittedBy: user,
      amountCents: 15000,
      submittedAt: makeDate("2026-11-28"),
    });
    const second = createExpense({
      id: "exp-seed-2",
      submittedBy: user,
      amountCents: 30000,
      submittedAt: makeDate("2026-11-29"),
    });

    const repo = new ExpensePersistenceInMemory([first, second]);

    expect(unwrapOk(await repo.loadById(first.getId()))).toBe(first);
    expect(unwrapOk(await repo.loadById(second.getId()))).toBe(second);
  });
});