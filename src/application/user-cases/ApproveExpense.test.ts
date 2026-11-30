import { describe, expect, it } from "bun:test";
import { ApproveExpense, type ApproveExpenseInput } from "./ApproveExpense";
import { Expense, parseExpenseId, type ExpenseId, type ExpenseProps } from "@/domain/expense";
import { User, parseUserId, type UserRole } from "@/domain/user";
import { Amount } from "@/domain/ammount";
import { LocalDate } from "@/domain/local-date";
import { type NonEmptyText } from "@/domain/nonEmptyText";
import { type Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { type Clock } from "@/application/ports/Clock.port";
import { type ExpensePersistence } from "@/application/ports/ExpensePersistance.port";
import { type Notificator } from "@/application/ports/Notificator.port";

class FakeClock implements Clock {
  private currentDate: LocalDate;

  constructor(initialDate: LocalDate) {
    this.currentDate = initialDate;
  }

  setToday(date: LocalDate): void {
    this.currentDate = date;
  }

  today(): LocalDate {
    return this.currentDate;
  }
}

class FakeExpensePersistence implements ExpensePersistence {
  private readonly items = new Map<ExpenseId, Expense>();
  public saveCalls = 0;
  public loadError: Error | null = null;
  public saveError: Error | null = null;

  async save(expense: Expense): Promise<Result<void, Error>> {
    this.saveCalls += 1;
    if (this.saveError) {
      return resultIsNotOk(this.saveError);
    }
    this.items.set(expense.getId(), expense);
    return resultIsOk(undefined);
  }

  async loadById(id: ExpenseId): Promise<Result<Expense | null, Error>> {
    if (this.loadError) {
      return resultIsNotOk(this.loadError);
    }
    return resultIsOk(this.items.get(id) ?? null);
  }

  seed(expense: Expense): void {
    this.items.set(expense.getId(), expense);
  }

  getStored(id: ExpenseId): Expense | undefined {
    return this.items.get(id);
  }
}

class FakeNotificator implements Notificator {
  public readonly sent: ExpenseProps[] = [];
  public notifyError: Error | null = null;

  async notify(snap: ExpenseProps): Promise<Result<void, Error>> {
    if (this.notifyError) {
      return resultIsNotOk(this.notifyError);
    }
    this.sent.push(snap);
    return resultIsOk(undefined);
  }
}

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

function createPendingExpense(params: {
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
      description: nonEmpty("Standing desk"),
      submittedAt: params.submittedAt,
    }),
  );
}

function createHarness() {
  const clock = new FakeClock(makeDate("2026-11-30"));
  const repo = new FakeExpensePersistence();
  const notificator = new FakeNotificator();
  const useCase = new ApproveExpense({ clock, notificator, repo });

  return { clock, repo, notificator, useCase };
}

describe("ApproveExpense", () => {
  it("approves a pending expense, saves it, and notifies with its snapshot", async () => {
    const { useCase, repo, notificator, clock } = createHarness();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const expense = createPendingExpense({
      id: "exp-20",
      submittedBy: submitter,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    repo.seed(expense);

    const resolvedAt = makeDate("2026-11-30");
    clock.setToday(resolvedAt);

    const input: ApproveExpenseInput = {
      expenseId: expense.getId(),
      resolvedBy: manager,
      resolutionDescription: nonEmpty("Approved within manager limit"),
    };

    const approved = unwrapOk(await useCase.execute(input));

    expect(approved.getStatus()).toBe("approved");
    expect(approved.getResolvedBy()).toEqual(manager);
    expect(approved.getResolvedAt()).toEqual(resolvedAt);
    expect(approved.getResolutionDescription()).toBe(nonEmpty("Approved within manager limit"));

    expect(expense.getStatus()).toBe("pending");
    expect(repo.saveCalls).toBe(1);
    expect(repo.getStored(expense.getId())).toBe(approved);
    expect(notificator.sent).toHaveLength(1);
    expect(notificator.sent[0]).toEqual(approved.toSnapshot());
  });

  it("returns NOT_FOUND when expense does not exist in repository", async () => {
    const { useCase, repo, notificator } = createHarness();
    const manager = makeUser("mgr-1", "manager");
    const missingId = makeExpenseId("exp-missing");

    const err = unwrapErr(
      await useCase.execute({
        expenseId: missingId,
        resolvedBy: manager,
        resolutionDescription: nonEmpty("Not found"),
      }),
    );

    expect("kind" in err && err.kind).toBe("NOT_FOUND");
    expect(repo.saveCalls).toBe(0);
    expect(notificator.sent).toHaveLength(0);
  });

  it("returns SELF_RESOLUTION_NOT_ALLOWED when user tries to approve own expense", async () => {
    const { useCase, repo, notificator } = createHarness();
    const manager = makeUser("mgr-1", "manager");
    const expense = createPendingExpense({
      id: "exp-self-approve",
      submittedBy: manager,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    repo.seed(expense);

    const err = unwrapErr(
      await useCase.execute({
        expenseId: expense.getId(),
        resolvedBy: manager,
        resolutionDescription: nonEmpty("Self approve"),
      }),
    );

    expect("kind" in err && err.kind).toBe("SELF_RESOLUTION_NOT_ALLOWED");
    expect(repo.saveCalls).toBe(0);
    expect(notificator.sent).toHaveLength(0);
  });

  it("returns ROLE_NOT_ALLOWED when resolver lacks required role", async () => {
    const { useCase, repo, notificator } = createHarness();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const highExpense = createPendingExpense({
      id: "exp-high-approve",
      submittedBy: submitter,
      amountCents: 150000,
      submittedAt: makeDate("2026-11-29"),
    });
    repo.seed(highExpense);

    const err = unwrapErr(
      await useCase.execute({
        expenseId: highExpense.getId(),
        resolvedBy: manager,
        resolutionDescription: nonEmpty("Needs finance"),
      }),
    );

    expect("kind" in err && err.kind).toBe("ROLE_NOT_ALLOWED");
    expect(repo.saveCalls).toBe(0);
    expect(notificator.sent).toHaveLength(0);
  });

  it("returns EXPENSE_ALREADY_RESOLVED when approving an already resolved expense", async () => {
    const { useCase, repo, notificator } = createHarness();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const finance = makeUser("fin-1", "finance");
    const pending = createPendingExpense({
      id: "exp-already-resolved",
      submittedBy: submitter,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    const alreadyApproved = unwrapOk(
      pending.approve(manager, nonEmpty("First approval"), makeDate("2026-11-29")),
    );
    repo.seed(alreadyApproved);

    const err = unwrapErr(
      await useCase.execute({
        expenseId: alreadyApproved.getId(),
        resolvedBy: finance,
        resolutionDescription: nonEmpty("Second approval"),
      }),
    );

    expect("kind" in err && err.kind).toBe("EXPENSE_ALREADY_RESOLVED");
    expect(repo.saveCalls).toBe(0);
    expect(notificator.sent).toHaveLength(0);
  });

  it("returns error when repo.save fails", async () => {
    const { useCase, repo, notificator } = createHarness();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const expense = createPendingExpense({
      id: "exp-save-err",
      submittedBy: submitter,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    repo.seed(expense);
    repo.saveError = new Error("Failed to persist approval");

    const err = unwrapErr(
      await useCase.execute({
        expenseId: expense.getId(),
        resolvedBy: manager,
        resolutionDescription: nonEmpty("Approving"),
      }),
    );

    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Failed to persist approval");
    expect(repo.saveCalls).toBe(1);
    expect(notificator.sent).toHaveLength(0);
  });

  it("returns error when notificator.notify fails", async () => {
    const { useCase, repo, notificator } = createHarness();
    const submitter = makeUser("user-1", "basic");
    const manager = makeUser("mgr-1", "manager");
    const expense = createPendingExpense({
      id: "exp-notify-err",
      submittedBy: submitter,
      amountCents: 40000,
      submittedAt: makeDate("2026-11-29"),
    });
    repo.seed(expense);
    notificator.notifyError = new Error("Notify failed");

    const err = unwrapErr(
      await useCase.execute({
        expenseId: expense.getId(),
        resolvedBy: manager,
        resolutionDescription: nonEmpty("Approving"),
      }),
    );

    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe("Notify failed");
    expect(repo.saveCalls).toBe(1);
    expect(notificator.sent).toHaveLength(0);
  });
});