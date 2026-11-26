// Result type for handling operations with potential failures
export type Result<Value, Violation> =
    { readonly isOk: true; readonly value: Value }
    |
    { readonly isOk: false; readonly violation: Violation };

export function resultValue<Value>(value: Value): Result<Value, never> {
    return { isOk: true, value };
}

export function resultViolation<Violation>(violation: Violation): Result<never, Violation> {
    return { isOk: false, violation };
}