export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const bad = (message: string, status = 400) => new HttpError(status, message);
