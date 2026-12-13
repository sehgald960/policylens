import { HttpErrorResponse } from '@angular/common/http';

export class ReadableHttpError extends Error {
  readonly status: number;
  readonly original: HttpErrorResponse;

  constructor(message: string, original: HttpErrorResponse) {
    super(message);
    this.name = 'ReadableHttpError';
    this.status = original.status;
    this.original = original;
  }
}

export function messageForStatus(status: number): string {
  switch (true) {
    case status === 0:
      return 'You appear to be offline or the server cannot be reached. Check your connection and try again.';
    case status === 401:
      return 'Your session has expired. Please sign in again.';
    case status === 403:
      return 'You do not have permission to do that.';
    case status === 404:
      return 'We could not find what you asked for.';
    case status === 429:
      return 'Too many requests. Please wait a moment and try again.';
    case status >= 500:
      return 'The server had a problem. Please try again in a moment.';
    default:
      return 'The request could not be completed. Please try again.';
  }
}

export function readableMessage(error: unknown, fallback: string): string {
  return error instanceof ReadableHttpError ? error.message : fallback;
}
