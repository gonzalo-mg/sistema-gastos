import { type Result } from "@/domain/result";
import { type User, type UserId } from "@/domain/user";

export interface UserPersistence {
    save(user: User): Promise<Result<void, Error>>;
    // Éxito: encontrado o null si no existe. Fallo: Error técnico del repositorio.
    loadById(id: UserId): Promise<Result<User | null, Error>>;
}