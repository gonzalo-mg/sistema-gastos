import { IdGenerator } from '@/application/IdGenerator.port'

export class UUIDGenerator implements IdGenerator {
    createId() {
        return Bun.randomUUIDv7();
    }
}