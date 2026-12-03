import { AdminDeleteUserCommand, CognitoIdentityProviderClient, ListUsersCommand } from '@aws-sdk/client-cognito-identity-provider';
import type { CognitoUser } from './CognitoUser.js';

const cognito = new CognitoIdentityProviderClient({});

function userPoolId(): string {
  const id = process.env.USER_POOL_ID;
  if (id === undefined || id === '') throw new Error('USER_POOL_ID is not set');
  return id;
}

export async function findUser(sub: string): Promise<CognitoUser | null> {
  const { Users } = await cognito.send(
    new ListUsersCommand({ UserPoolId: userPoolId(), Filter: `sub = "${sub}"`, Limit: 1 }),
  );
  const user = Users?.[0];
  if (user?.Username === undefined) return null;
  const email = user.Attributes?.find((a) => a.Name === 'email')?.Value ?? null;
  return { username: user.Username, email };
}

export async function deleteUser(username: string): Promise<void> {
  try {
    await cognito.send(new AdminDeleteUserCommand({ UserPoolId: userPoolId(), Username: username }));
  } catch (err) {
    if ((err as { name?: string }).name !== 'UserNotFoundException') throw err;
  }
}
