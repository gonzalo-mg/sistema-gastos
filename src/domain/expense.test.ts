import { describe, expect, it } from "bun:test";
import { Expense, parseExpenseId } from "./expense";
import { User, parseUserId, type UserRole } from "./user";
import { Amount } from "./ammount";
import { LocalDate } from "./local-date";
import { type NonEmptyText } from "./nonEmptyText";
import { type Result } from "./result";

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

function makeExpenseId(raw = "exp-1") {
    return unwrapOk(parseExpenseId(raw));
}

function nonEmpty(text: string): NonEmptyText {
    return text as NonEmptyText;
}

function makeDate(date: string): LocalDate {
    return unwrapOk(LocalDate.parse(date))
}

const submittedAt = makeDate("2026-11-29");
const resolvedAt = makeDate("2026-11-30");

describe("Expense", () => {
    describe("submit", () => {
        it("rejects automatically when category is personal", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-personal"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(50000),
                    category: "personal",
                    description: nonEmpty("Coffee mug"),
                    submittedAt,
                }),
            );

            const snap = expense.toSnapshot();
            expect(expense.isPending()).toBe(false);
            expect(expense.requiredRole()).toBeNull();
            expect(snap.status).toBe("rejected");
            expect(snap.resolvedBy).toBe("auto");
            expect(snap.resolvedAt).toEqual(submittedAt);
            expect(snap.resolutionDescription).toContain("personal");
        });

        it("approves automatically when amount is at or below auto-approval limit", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-small"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(10000),
                    category: "meals",
                    description: nonEmpty("Team lunch"),
                    submittedAt,
                }),
            );

            const snap = expense.toSnapshot();
            expect(expense.isPending()).toBe(false);
            expect(expense.requiredRole()).toBeNull();
            expect(snap.status).toBe("approved");
            expect(snap.resolvedBy).toBe("auto");
            expect(snap.resolvedAt).toEqual(submittedAt);
        });

        it("leaves expense pending when amount exceeds auto-approval limit in allowed category", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-pending"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(25000),
                    category: "equipment",
                    description: nonEmpty("Mechanical keyboard"),
                    submittedAt,
                }),
            );

            const snap = expense.toSnapshot();
            expect(expense.isPending()).toBe(true);
            expect(expense.requiredRole()).toBe("manager");
            expect(snap.status).toBe("pending");
            expect(snap.resolvedBy).toBeNull();
            expect(snap.resolvedAt).toBeNull();
            expect(snap.resolutionDescription).toBeNull();
        });
    });

    describe("requiredRole", () => {
        it("returns manager for amounts above 10000 and up to 100000 cents", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-mgr"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(100000),
                    category: "training",
                    description: nonEmpty("Workshop pass"),
                    submittedAt,
                }),
            );

            expect(expense.requiredRole()).toBe("manager");
        });

        it("returns finance for amounts above 100000 cents", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-fin"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(150000),
                    category: "travel",
                    description: nonEmpty("Flight ticket"),
                    submittedAt,
                }),
            );

            expect(expense.requiredRole()).toBe("finance");
        });
    });

    describe("approve and reject", () => {
        it("allows a manager to approve a pending expense within manager limit without mutating original", () => {
            const submitter = makeUser("user-1", "basic");
            const manager = makeUser("mgr-1", "manager");

            const original = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-app"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(45000),
                    category: "travel",
                    description: nonEmpty("Train ticket"),
                    submittedAt,
                }),
            );

            const approved = unwrapOk(
                original.approve(manager, nonEmpty("Approved for client visit"), resolvedAt),
            );

            expect(original.isPending()).toBe(true);
            expect(original.toSnapshot().status).toBe("pending");

            const approvedSnap = approved.toSnapshot();
            expect(approved.isPending()).toBe(false);
            expect(approved.requiredRole()).toBeNull();
            expect(approvedSnap.status).toBe("approved");
            expect(approvedSnap.resolvedBy).toEqual(manager);
            expect(approvedSnap.resolvedAt).toEqual(resolvedAt);
            expect(approvedSnap.resolutionDescription).toBe(nonEmpty("Approved for client visit"));
        });

        it("allows a finance user to reject a pending high-amount expense", () => {
            const submitter = makeUser("user-1", "basic");
            const finance = makeUser("fin-1", "finance");

            const pending = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-rej"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(200000),
                    category: "equipment",
                    description: nonEmpty("Workstation upgrade"),
                    submittedAt,
                }),
            );

            const rejected = unwrapOk(
                pending.reject(finance, nonEmpty("Exceeds quarterly cap"), resolvedAt),
            );

            const rejectedSnap = rejected.toSnapshot();
            expect(rejected.isPending()).toBe(false);
            expect(rejectedSnap.status).toBe("rejected");
            expect(rejectedSnap.resolvedBy).toEqual(finance);
            expect(rejectedSnap.resolvedAt).toEqual(resolvedAt);
            expect(rejectedSnap.resolutionDescription).toBe(nonEmpty("Exceeds quarterly cap"));
        });

        it("rejects self-resolution", () => {
            const manager = makeUser("mgr-1", "manager");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-self"),
                    submittedBy: manager,
                    amount: Amount.createConstantFromCents(30000),
                    category: "travel",
                    description: nonEmpty("Hotel stay"),
                    submittedAt,
                }),
            );

            const err = unwrapErr(
                expense.approve(manager, nonEmpty("Self approval"), resolvedAt),
            );
            expect(err.kind).toBe("SELF_RESOLUTION_NOT_ALLOWED");
        });

        it("rejects resolution when resolver lacks required role", () => {
            const submitter = makeUser("user-1", "basic");
            const manager = makeUser("mgr-1", "manager");
            const basicResolver = makeUser("user-2", "basic");

            const mediumExpense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-role-1"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(30000),
                    category: "travel",
                    description: nonEmpty("Bus pass"),
                    submittedAt,
                }),
            );

            const highExpense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-role-2"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(150000),
                    category: "travel",
                    description: nonEmpty("International flight"),
                    submittedAt,
                }),
            );

            expect(
                unwrapErr(mediumExpense.approve(basicResolver, nonEmpty("Nope"), resolvedAt)).kind,
            ).toBe("ROLE_NOT_ALLOWED");

            expect(
                unwrapErr(highExpense.approve(manager, nonEmpty("Only manager"), resolvedAt)).kind,
            ).toBe("ROLE_NOT_ALLOWED");
        });

        it("rejects resolving an already resolved expense", () => {
            const submitter = makeUser("user-1", "basic");
            const manager = makeUser("mgr-1", "manager");

            const pending = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-done"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(30000),
                    category: "travel",
                    description: nonEmpty("Taxi"),
                    submittedAt,
                }),
            );

            const approved = unwrapOk(
                pending.approve(manager, nonEmpty("First approval"), resolvedAt),
            );

            const err = unwrapErr(
                approved.reject(manager, nonEmpty("Late rejection"), resolvedAt),
            );
            expect(err.kind).toBe("EXPENSE_ALREADY_RESOLVED");
        });

        it("allows a finance user to approve a pending expense within manager limit", () => {
            const submitter = makeUser("user-1", "basic");
            const finance = makeUser("fin-1", "finance");

            const pending = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-fin-mgr"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(30000),
                    category: "training",
                    description: nonEmpty("Technical book bundle"),
                    submittedAt,
                }),
            );

            const approved = unwrapOk(
                pending.approve(finance, nonEmpty("Approved by finance"), resolvedAt),
            );

            expect(approved.isPending()).toBe(false);
            expect(approved.toSnapshot().status).toBe("approved");
            expect(approved.toSnapshot().resolvedBy).toEqual(finance);
        });

        it("rejects self-resolution on reject", () => {
            const manager = makeUser("mgr-1", "manager");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-self-reject"),
                    submittedBy: manager,
                    amount: Amount.createConstantFromCents(30000),
                    category: "travel",
                    description: nonEmpty("Hotel stay"),
                    submittedAt,
                }),
            );

            const err = unwrapErr(
                expense.reject(manager, nonEmpty("Self rejection"), resolvedAt),
            );
            expect(err.kind).toBe("SELF_RESOLUTION_NOT_ALLOWED");
        });

        it("rejects reject when resolver lacks required role", () => {
            const submitter = makeUser("user-1", "basic");
            const manager = makeUser("mgr-1", "manager");
            const basicResolver = makeUser("user-2", "basic");

            const mediumExpense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-rej-role-1"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(30000),
                    category: "travel",
                    description: nonEmpty("Bus pass"),
                    submittedAt,
                }),
            );

            const highExpense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-rej-role-2"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(150000),
                    category: "travel",
                    description: nonEmpty("International flight"),
                    submittedAt,
                }),
            );

            expect(
                unwrapErr(mediumExpense.reject(basicResolver, nonEmpty("Nope"), resolvedAt)).kind,
            ).toBe("ROLE_NOT_ALLOWED");

            expect(
                unwrapErr(highExpense.reject(manager, nonEmpty("Only manager"), resolvedAt)).kind,
            ).toBe("ROLE_NOT_ALLOWED");
        });
    });

    describe("toSnapshot", () => {
        it("returns a shallow copy so mutating the snapshot does not affect internal state", () => {
            const submitter = makeUser("user-1", "basic");
            const expense = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-snap"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(25000),
                    category: "meals",
                    description: nonEmpty("Client dinner"),
                    submittedAt,
                }),
            );

            const snap = expense.toSnapshot() as { status: string };
            snap.status = "approved";

            expect(expense.toSnapshot().status).toBe("pending");
            expect(expense.isPending()).toBe(true);
        });
    });

    describe("getters", () => {
        it("returns core fields and null resolution fields while expense is pending", () => {
            const submitter = makeUser("user-1", "basic");
            const id = makeExpenseId("exp-getters-pending");
            const amount = Amount.createConstantFromCents(40000);
            const description = nonEmpty("Conference ticket");

            const expense = unwrapOk(
                Expense.create({
                    expenseId: id,
                    submittedBy: submitter,
                    amount,
                    category: "training",
                    description,
                    submittedAt,
                }),
            );

            expect(expense.getId()).toBe(id);
            expect(expense.getCategory()).toBe("training");
            expect(expense.getStatus()).toBe("pending");
            expect(expense.getSubmittedAt()).toEqual(submittedAt);
            expect(expense.getResolvedBy()).toBeNull();
            expect(expense.getResolutionDescription()).toBeNull();
            expect(expense.getResolvedAt()).toBeNull();
        });

        it("returns resolution fields once expense is resolved", () => {
            const submitter = makeUser("user-1", "basic");
            const manager = makeUser("mgr-1", "manager");
            const resolutionText = nonEmpty("Approved by team lead");

            const pending = unwrapOk(
                Expense.create({
                    expenseId: makeExpenseId("exp-getters-resolved"),
                    submittedBy: submitter,
                    amount: Amount.createConstantFromCents(40000),
                    category: "training",
                    description: nonEmpty("Conference ticket"),
                    submittedAt,
                }),
            );

            const approved = unwrapOk(
                pending.approve(manager, resolutionText, resolvedAt),
            );

            expect(approved.getStatus()).toBe("approved");
            expect(approved.getResolvedBy()).toEqual(manager);
            expect(approved.getResolutionDescription()).toBe(resolutionText);
            expect(approved.getResolvedAt()).toEqual(resolvedAt);
            expect(approved.getSubmittedAt()).toEqual(submittedAt);
        });
    });
});