/**
 * An error we expect and can describe to the client.
 * `code` is a stable machine-readable identifier; `message` is for humans.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
