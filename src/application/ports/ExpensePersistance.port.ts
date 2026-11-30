import { Expense, type ExpenseId } from "@/domain/expense";
import { type Result } from "@/domain/result";

export interface ExpensePersistence {
    save(expense: Expense): Promise<Result<void, Error>>;
    // Éxito: Expense encontrado o null si no existe. Fallo: Error técnico del repositorio.
    loadById(id: ExpenseId): Promise<Result<Expense | null, Error>>;
}