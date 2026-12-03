import type * as cognito from 'aws-cdk-lib/aws-cognito';

export interface AccountDeletionConstructProps {
  /** The shared pool whose users are deleted. */
  readonly userPool: cognito.IUserPool;
}
