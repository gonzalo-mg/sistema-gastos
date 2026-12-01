import { type Notificator } from "@/application/ports/Notificator.port";
import { type ExpenseProps } from "@/domain/expense";
import { type Result, resultIsNotOk, resultIsOk } from "@/domain/result";

export class NotificatorInMemory implements Notificator {
    private readonly sent: ExpenseProps[] = [];

    async notify(snap: ExpenseProps): Promise<Result<void, Error>> {
        if (!snap) {
            return resultIsNotOk(new Error("Error at NotificatorInMemory: missing snapshot"));
        }

        this.sent.push(snap);
        console.log("--- Expense Notification System ---");
        console.log(snap);
        return resultIsOk(undefined);
    }

    getSent(): readonly ExpenseProps[] {
        return this.sent;
    }
}