import { IdGenerator } from '@/application/IdGenerator.port'

export class UUIDGenerator implements IdGenerator {
    createId(): string {
        return Bun.randomUUIDv7();
    }
}