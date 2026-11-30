import { type Expense } from "@/domain/expense";
import { type Result, resultIsNotOk, resultIsOk } from "@/domain/result";
import { type ExpensePersistence } from "../ports/ExpensePersistance.port";
import { type Notificator } from "../ports/Notificator.port";


export async function saveAndNotify(
    repo: ExpensePersistence,
    notificator: Notificator,
    expense: Expense,
): Promise<Result<void, Error>> {
    const saved = await repo.save(expense);
    if (!saved.isOk) {
        return resultIsNotOk(saved.value);
    }

    const notified = await notificator.notify(expense.toSnapshot());
    if (!notified.isOk) {
        return resultIsNotOk(notified.value);
    }

    return resultIsOk(undefined);
}