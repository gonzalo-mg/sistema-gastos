import { type Clock } from "@/application/ports/Clock.port";
import { LocalDate } from "@/domain/local-date"

export class ClockTemporal implements Clock {
    today(): LocalDate {
        const today = Temporal.Now.plainDateISO().toString()
        const parsed = LocalDate.parse(today)
        if (!parsed.isOk) {
            throw new Error(`Error at ClockTemporal adapter. Invalid date creation: ${today}`)
        }
        return parsed.value
    }
}