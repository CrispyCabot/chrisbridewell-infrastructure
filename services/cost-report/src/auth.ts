import { CognitoJwtVerifier } from 'aws-jwt-verify';

let verifier: ReturnType<typeof build> | undefined;

function build() {
  return CognitoJwtVerifier.create({
    userPoolId: process.env.USER_POOL_ID ?? '',
    tokenUse: 'access',
    clientId: null,
  });
}

export type AuthResult = 'admin' | 'forbidden' | 'unauthorized';

export async function authorize(header: string | undefined): Promise<AuthResult> {
  if (header === undefined || !header.startsWith('Bearer ')) return 'unauthorized';
  verifier ??= build();
  try {
    const payload = await verifier.verify(header.slice('Bearer '.length));
    const groups = payload['cognito:groups'];
    const adminGroup = process.env.ADMIN_GROUP || 'admin';
    return Array.isArray(groups) && groups.includes(adminGroup) ? 'admin' : 'forbidden';
  } catch {
    return 'unauthorized';
  }
}
