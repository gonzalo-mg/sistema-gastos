import { IdGenerator } from '@/application/ports/IdGenerator.port'

export class UUIDGenerator implements IdGenerator {
    createId(): string {
        return Bun.randomUUIDv7();
    }
}