import { describe, it, expect } from "vitest";
import { translateServerErrorKey } from "./translateServerError";

describe("translateServerErrorKey", () => {
  it("maps known English error messages", () => {
    expect(translateServerErrorKey("Invalid email or password")).toBe(
      "serverErrors.invalidEmailOrPassword",
    );
    expect(translateServerErrorKey("Email is already taken")).toBe(
      "serverErrors.emailTaken",
    );
    expect(translateServerErrorKey("Invalid token")).toBe(
      "serverErrors.invalidToken",
    );
    expect(translateServerErrorKey("User not found")).toBe(
      "serverErrors.userNotFound",
    );
    expect(translateServerErrorKey("Client not found")).toBe(
      "serverErrors.clientNotFound",
    );
    expect(translateServerErrorKey("Validation failed")).toBe(
      "serverErrors.validationFailed",
    );
    expect(translateServerErrorKey("validation failed")).toBe(
      "serverErrors.validationFailed",
    );
    expect(translateServerErrorKey("Missing or invalid Authorization header")).toBe(
      "serverErrors.missingOrInvalidAuthHeader",
    );
    expect(translateServerErrorKey("Endpoint is available only for USER role")).toBe(
      "serverErrors.userRoleOnly",
    );
    expect(translateServerErrorKey("Provided clientId does not belong to USER role")).toBe(
      "serverErrors.clientIdNotUserRole",
    );
  });

  it("maps known Russian error messages", () => {
    expect(translateServerErrorKey("Неверный email или пароль")).toBe(
      "serverErrors.invalidEmailOrPassword",
    );
    expect(translateServerErrorKey("Токен отсутствует или невалиден")).toBe(
      "serverErrors.tokenMissingOrInvalid",
    );
    expect(translateServerErrorKey("Недостаточно прав для выполнения операции")).toBe(
      "serverErrors.insufficientRights",
    );
  });

  it("returns serverErrors.unknown for unmapped messages", () => {
    expect(translateServerErrorKey("Some random error")).toBe("serverErrors.unknown");
    expect(translateServerErrorKey("Internal Server Error")).toBe("serverErrors.unknown");
  });

  it("returns serverErrors.unknown for empty string", () => {
    expect(translateServerErrorKey("")).toBe("serverErrors.unknown");
  });

  it("trims whitespace before lookup", () => {
    expect(translateServerErrorKey("  Invalid email or password  ")).toBe(
      "serverErrors.invalidEmailOrPassword",
    );
  });
});
