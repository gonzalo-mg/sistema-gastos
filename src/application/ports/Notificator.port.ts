import { type ExpenseProps } from "@/domain/expense";
import { Result } from "@/domain/result";

export interface Notificator {
    notify(snap: ExpenseProps): Promise<Result<void, Error>>;
}