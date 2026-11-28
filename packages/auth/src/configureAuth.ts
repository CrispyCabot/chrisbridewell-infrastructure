import { Amplify } from 'aws-amplify';
import type { AuthConfig } from './AuthConfig.js';

let configuredFor: string | null = null;

export function configureAuth({ userPoolId, userPoolClientId }: AuthConfig): void {
  const key = `${userPoolId}/${userPoolClientId}`;
  if (configuredFor === key) return;
  Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId } } });
  configuredFor = key;
}
