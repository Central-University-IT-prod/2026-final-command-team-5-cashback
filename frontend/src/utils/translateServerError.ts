const MESSAGE_TO_KEY: Record<string, string> = {
  "Invalid email or password": "serverErrors.invalidEmailOrPassword",
  "Неверный email или пароль": "serverErrors.invalidEmailOrPassword",
  "Email is already taken": "serverErrors.emailTaken",
  "Missing or invalid Authorization header": "serverErrors.missingOrInvalidAuthHeader",
  "Invalid token": "serverErrors.invalidToken",
  "User not found": "serverErrors.userNotFound",
  "Токен отсутствует или невалиден": "serverErrors.tokenMissingOrInvalid",
  "Недостаточно прав для выполнения операции": "serverErrors.insufficientRights",
  "Endpoint is available only for USER role": "serverErrors.userRoleOnly",
  "Client not found": "serverErrors.clientNotFound",
  "Provided clientId does not belong to USER role": "serverErrors.clientIdNotUserRole",
  "Validation failed": "serverErrors.validationFailed",
  "validation failed": "serverErrors.validationFailed",
};

export function translateServerErrorKey(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return "serverErrors.unknown";

  return MESSAGE_TO_KEY[trimmed] ?? "serverErrors.unknown";
}
