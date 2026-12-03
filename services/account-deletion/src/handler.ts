import type { AccountDeletionRequest } from './AccountDeletionRequest.js';
import type { AccountDeletionResult } from './AccountDeletionResult.js';
import { listPurgers, runPurger } from './purgers.js';
import { deleteUser, findUser } from './users.js';

const SUB_PATTERN = /^[0-9a-f-]{36}$/i;

export async function handler(event: AccountDeletionRequest): Promise<AccountDeletionResult> {
  if (typeof event.sub !== 'string' || !SUB_PATTERN.test(event.sub)) throw new Error('sub must be a Cognito user sub');

  const user = await findUser(event.sub);
  const purgers = await listPurgers(process.env.PURGERS_PATH ?? '/core/account-deletion/purgers');
  const outcomes = await Promise.allSettled(
    purgers.map((purger) => runPurger(purger, { sub: event.sub, email: user?.email ?? null })),
  );

  const purged: string[] = [];
  const failed: string[] = [];
  outcomes.forEach((outcome, i) => {
    const app = purgers[i]!.app;
    if (outcome.status === 'fulfilled') {
      purged.push(app);
    } else {
      failed.push(app);
      console.error(JSON.stringify({ msg: 'purge failed', app, sub: event.sub, error: String(outcome.reason) }));
    }
  });

  if (failed.length > 0) return { deleted: false, purged, failed };

  if (user !== null) await deleteUser(user.username);
  console.log(JSON.stringify({ msg: 'account deleted', sub: event.sub, requestedBy: event.requestedBy, purged }));
  return { deleted: true, purged, failed };
}
