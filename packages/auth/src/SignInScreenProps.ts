import type { ReactNode } from 'react';
import type { SignInStep } from './SignInStep.js';

export interface SignInScreenProps {
  appName: string;
  logo?: ReactNode;
  initialStep?: Extract<SignInStep, 'signIn' | 'signUp'>;
  passwordHint?: string;
  footer?: ReactNode;
  fullScreen?: boolean;
  subtitle?: string;
  allowSignUp?: boolean;
  onSignedIn?: () => void;
}
