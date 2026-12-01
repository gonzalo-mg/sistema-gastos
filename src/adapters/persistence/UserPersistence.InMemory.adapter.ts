import { User, type UserId } from "@/domain/user";
import { Result, resultIsOk } from "@/domain/result";

export class UserPersistenceInMemory {
    private readonly store = new Map<UserId, User>();

    constructor(initialUsers: readonly User[] = []) {
        for (const user of initialUsers) {
            this.store.set(user.getId(), user)
        }
    }

    async save(user: User): Promise<Result<void, Error>> {
        this.store.set(user.getId(), user);
        return resultIsOk(undefined)
    }

    async loadById(id: UserId): Promise<Result<User | null, Error>> {
        return resultIsOk(this.store.get(id) ?? null)
    }
}