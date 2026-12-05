export class AppError extends Error {
  readonly code: "FORBIDDEN" | "NOT_FOUND" | "VALIDATION";

  constructor(message: string, code: "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" = "VALIDATION") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}
