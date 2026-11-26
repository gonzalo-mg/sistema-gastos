export type DomainRuleViolation =
    | { readonly kind: "EMPTY_IDENTIFIER"; readonly message: string}
    | { readonly kind: "INVALID_AMOUNT"; readonly message: string }
    | { readonly kind: "EMPTY_DESCRIPTION"; readonly message: string }
    | { readonly kind: "SELF_RESOLUTION_NOT_ALLOWED"; readonly message: string }
    | { readonly kind: "ROLE_NOT_ALLOWED"; readonly message: string }
    | { readonly kind: "EXPENSE_ALREADY_RESOLVED"; readonly message: string }
    | { readonly kind: "MISSING_REJECTION_REASON"; readonly message: string }
    | { readonly kind: "INVALID_DATE"; readonly message: string };