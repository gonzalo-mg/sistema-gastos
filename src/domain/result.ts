// Result type for handling operations with potential failures
export type Result<IsOk, IsNotOk> =
    { readonly isOk: true; readonly value: IsOk }
    |
    { readonly isOk: false; readonly value: IsNotOk };

export function resultIsOk<IsOk>(value: IsOk): Result<IsOk, never> {
    return { isOk: true, value };
}

export function resultIsNotOk<IsNotOk>(value: IsNotOk): Result<never, IsNotOk> {
    return { isOk: false, value };
}