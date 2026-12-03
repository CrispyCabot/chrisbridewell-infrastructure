const KEY = 'cba-account-deleted';

export function rememberAccountDeleted(): void {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    return;
  }
}

export function takeAccountDeletedNotice(): string | null {
  try {
    if (sessionStorage.getItem(KEY) === null) return null;
    sessionStorage.removeItem(KEY);
    return 'Your account and its data have been deleted.';
  } catch {
    return null;
  }
}
