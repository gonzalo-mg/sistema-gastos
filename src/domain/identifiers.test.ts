import { describe, expect, test } from "bun:test";
import { createExpenseId, createUserId } from "@/domain/identifiers";

describe("Identifiers", () => {
  test("creates a valid ExpenseId and trims surrounding whitespace", () => {
    const result = createExpenseId("  exp-101  ");

    expect(result.isOk).toBe(true);
    if (result.isOk) {
      expect(result.value).toBe("exp-101");
    }
  });

  test("creates a valid UserId and trims surrounding whitespace", () => {
    const result = createUserId("  user-9  ");

    expect(result.isOk).toBe(true);
    if (result.isOk) {
      expect(result.value).toBe("user-9");
    }
  });

  test.each(["", "   ", "\t\n"])(
    "rejects empty or whitespace-only ExpenseId: %p",
    (invalidId) => {
      const result = createExpenseId(invalidId);

      expect(result.isOk).toBe(false);
      if (!result.isOk) {
        expect(result.violation.kind).toBe("EMPTY_IDENTIFIER");
        expect(result.violation.message).toBe("ExpenseId cannot be empty.");
      }
    },
  );

  test.each(["", "   ", "\t\n"])(
    "rejects empty or whitespace-only UserId: %p",
    (invalidId) => {
      const result = createUserId(invalidId);

      expect(result.isOk).toBe(false);
      if (!result.isOk) {
        expect(result.violation.kind).toBe("EMPTY_IDENTIFIER");
        expect(result.violation.message).toBe("UserId cannot be empty.");
      }
    },
  );
});