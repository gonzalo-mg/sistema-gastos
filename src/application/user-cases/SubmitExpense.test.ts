import { describe, expect, it } from "bun:test";
import { SubmitExpense, type SubmitExpenseInput } from "./SubmitExpense";
import { User, parseUserId, type UserId, type UserRole } from "@/domain/user";
import { type Expense, type ExpenseId, type ExpenseProps } from "@/domain/expense";
import { Amount } from "@/domain/ammount";
import { LocalDate } from "@/domain/local-date";
import { type NonEmptyText } from "@/domain/nonEmptyText";
import { type Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { type IdGenerator } from "@/application/ports/IdGenerator.port";
import { type Clock } from "@/application/ports/Clock.port";
import { type ExpensePersistence } from "@/application/ports/ExpensePersistance.port";
import { type UserPersistence } from "@/application/ports/UserPersistance.port";
import { type Notificator } from "@/application/ports/Notificator.port";

class FakeIdGenerator implements IdGenerator {
    private nextId: string;

    constructor(initialId: string) {
        this.nextId = initialId;
    }

    setNextId(id: string): void {
        this.nextId = id;
    }

    createId(): string {
        return this.nextId;
    }
}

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
        return resultIsOk(this.items.get(id) ?? null);
    }

    getStored(id: ExpenseId): Expense | undefined {
        return this.items.get(id);
    }

    size(): number {
        return this.items.size;
    }
}

class FakeUserPersistence implements UserPersistence {
    private readonly users = new Map<UserId, User>();
    public loadError: Error | null = null;

    async save(user: User): Promise<Result<void, Error>> {
        this.users.set(user.getId(), user);
        return resultIsOk(undefined);
    }

    async loadById(id: UserId): Promise<Result<User | null, Error>> {
        if (this.loadError) {
            return resultIsNotOk(this.loadError);
        }
        return resultIsOk(this.users.get(id) ?? null);
    }

    seed(user: User): void {
        this.users.set(user.getId(), user);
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

function nonEmpty(text: string): NonEmptyText {
    return text as NonEmptyText;
}

function makeDate(iso: string): LocalDate {
    return unwrapOk(LocalDate.parse(iso));
}

function createHarness() {
    const idGenerator = new FakeIdGenerator("exp-1");
    const clock = new FakeClock(makeDate("2026-11-30"));
    const expenseRepo = new FakeExpensePersistence();
    const userRepo = new FakeUserPersistence();
    const notificator = new FakeNotificator();
    const useCase = new SubmitExpense({ idGenerator, clock, expenseRepo, userRepo, notificator });

    return { idGenerator, clock, expenseRepo, userRepo, notificator, useCase };
}

describe("SubmitExpense", () => {
    it("creates, saves, and notifies a pending expense", async () => {
        const { useCase, expenseRepo, userRepo, notificator, clock } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);

        const today = makeDate("2026-11-30");
        clock.setToday(today);

        const input: SubmitExpenseInput = {
            submitterId: submitter.getId(),
            amount: Amount.createConstantFromCents(25000),
            category: "equipment",
            description: nonEmpty("Mechanical keyboard"),
        };

        const expense = unwrapOk(await useCase.execute(input));

        expect(expense.getId()).toBe("exp-1" as ExpenseId);
        expect(expense.getStatus()).toBe("pending");
        expect(expense.toSnapshot().submittedBy).toEqual(submitter);
        expect(expense.getSubmittedAt()).toEqual(today);
        expect(expenseRepo.saveCalls).toBe(1);
        expect(expenseRepo.getStored(expense.getId())).toBe(expense);
        expect(notificator.sent).toHaveLength(1);
        expect(notificator.sent[0]).toEqual(expense.toSnapshot());
    });

    it("auto-rejects banned category and persists and notifies the auto-rejected expense", async () => {
        const { useCase, expenseRepo, userRepo, notificator } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);

        const expense = unwrapOk(
            await useCase.execute({
                submitterId: submitter.getId(),
                amount: Amount.createConstantFromCents(50000),
                category: "personal",
                description: nonEmpty("Coffee mug"),
            }),
        );

        expect(expense.getStatus()).toBe("rejected");
        expect(expense.getResolvedBy()).toBe("auto");
        expect(expenseRepo.saveCalls).toBe(1);
        expect(notificator.sent).toHaveLength(1);
        expect(notificator.sent[0]?.status).toBe("rejected");
    });

    it("returns NOT_FOUND when submitter user does not exist in repository", async () => {
        const { useCase, expenseRepo, notificator } = createHarness();
        const missingUserId = unwrapOk(parseUserId("user-missing"));

        const err = unwrapErr(
            await useCase.execute({
                submitterId: missingUserId,
                amount: Amount.createConstantFromCents(20000),
                category: "travel",
                description: nonEmpty("Train ticket"),
            }),
        );

        expect("kind" in err && err.kind).toBe("NOT_FOUND");
        expect(expenseRepo.saveCalls).toBe(0);
        expect(notificator.sent).toHaveLength(0);
    });

    it("returns error when userRepo.loadById fails", async () => {
        const { useCase, expenseRepo, userRepo, notificator } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);
        userRepo.loadError = new Error("Failed to load submitter");

        const err = unwrapErr(
            await useCase.execute({
                submitterId: submitter.getId(),
                amount: Amount.createConstantFromCents(20000),
                category: "travel",
                description: nonEmpty("Train ticket"),
            }),
        );

        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toBe("Failed to load submitter");
        expect(expenseRepo.saveCalls).toBe(0);
        expect(notificator.sent).toHaveLength(0);
    });

    it("returns violation and skips save and notify when id is invalid", async () => {
        const { useCase, idGenerator, expenseRepo, userRepo, notificator } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);
        idGenerator.setNextId("   ");

        const err = unwrapErr(
            await useCase.execute({
                submitterId: submitter.getId(),
                amount: Amount.createConstantFromCents(20000),
                category: "travel",
                description: nonEmpty("Train ticket"),
            }),
        );

        expect("kind" in err && err.kind).toBe("EMPTY_IDENTIFIER");
        expect(expenseRepo.saveCalls).toBe(0);
        expect(notificator.sent).toHaveLength(0);
    });

    it("returns error and skips notification when expenseRepo.save fails", async () => {
        const { useCase, expenseRepo, userRepo, notificator } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);
        expenseRepo.saveError = new Error("Database write error");

        const err = unwrapErr(
            await useCase.execute({
                submitterId: submitter.getId(),
                amount: Amount.createConstantFromCents(20000),
                category: "travel",
                description: nonEmpty("Train ticket"),
            }),
        );

        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toBe("Database write error");
        expect(expenseRepo.saveCalls).toBe(1);
        expect(notificator.sent).toHaveLength(0);
    });

    it("returns error when notificator.notify fails after saving", async () => {
        const { useCase, expenseRepo, userRepo, notificator } = createHarness();
        const submitter = makeUser("user-1", "basic");
        userRepo.seed(submitter);
        notificator.notifyError = new Error("Notification service unavailable");

        const err = unwrapErr(
            await useCase.execute({
                submitterId: submitter.getId(),
                amount: Amount.createConstantFromCents(20000),
                category: "travel",
                description: nonEmpty("Train ticket"),
            }),
        );

        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toBe("Notification service unavailable");
        expect(expenseRepo.saveCalls).toBe(1);
        expect(expenseRepo.size()).toBe(1);
        expect(notificator.sent).toHaveLength(0);
    });
});