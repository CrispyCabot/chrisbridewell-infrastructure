const MESSAGES: Record<string, string> = {
  NotAuthorizedException: "That email and password don't match.",
  UserNotFoundException: "That email and password don't match.",
  UsernameExistsException: 'An account with that email already exists. Sign in instead.',
  InvalidPasswordException: 'Use at least 12 characters, with upper and lower case letters and a number.',
  CodeMismatchException: "That code isn't right. Check the email and try again.",
  ExpiredCodeException: 'That code has expired. Send a new one.',
  LimitExceededException: 'Too many attempts. Wait a few minutes and try again.',
  TooManyRequestsException: 'Too many attempts. Wait a few minutes and try again.',
  TooManyFailedAttemptsException: 'Too many attempts. Wait a few minutes and try again.',
  NetworkError: "Couldn't reach the sign-in service. Check your connection and try again.",
};

export function friendlyError(err: unknown): string {
  if (!(err instanceof Error)) return 'Something went wrong. Try again.';
  if (err.name === 'NotAuthorizedException' && /attempts exceeded/i.test(err.message)) {
    return MESSAGES.LimitExceededException!;
  }
  if (err instanceof TypeError && /fetch/i.test(err.message)) return MESSAGES.NetworkError!;
  return MESSAGES[err.name] ?? (err.message || 'Something went wrong. Try again.');
}
