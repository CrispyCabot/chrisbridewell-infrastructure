import {
  confirmResetPassword,
  confirmSignIn,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';
import { useState, type FormEvent, type ReactNode } from 'react';
import { friendlyError } from './friendlyError.js';
import { PasswordField } from './PasswordField.js';
import type { SignInScreenProps } from './SignInScreenProps.js';
import type { SignInStep } from './SignInStep.js';
import { TextField } from './TextField.js';

const DEFAULT_PASSWORD_HINT = 'At least 12 characters, with upper and lower case letters and a number.';

export function SignInScreen({
  appName,
  logo,
  initialStep = 'signIn',
  passwordHint = DEFAULT_PASSWORD_HINT,
  footer,
  fullScreen = false,
  onSignedIn,
}: SignInScreenProps) {
  const [step, setStep] = useState<SignInStep>(initialStep);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const username = email.trim();

  function go(next: SignInStep, message: string | null = null) {
    setStep(next);
    setError(null);
    setNotice(message);
    setCode('');
    setNewPassword('');
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  function submit(action: () => Promise<void>) {
    return (e: FormEvent) => {
      e.preventDefault();
      void run(action);
    };
  }

  async function finishSignIn(secret: string, retried = false): Promise<void> {
    let nextStep;
    try {
      ({ nextStep } = await signIn({ username, password: secret }));
    } catch (err) {
      if (!retried && err instanceof Error && err.name === 'UserAlreadyAuthenticatedException') {
        await signOut();
        return finishSignIn(secret, true);
      }
      throw err;
    }

    switch (nextStep.signInStep) {
      case 'DONE':
        onSignedIn?.();
        return;
      case 'CONFIRM_SIGN_UP':
        await resendSignUpCode({ username });
        go('confirmSignUp', `Your email isn't confirmed yet. We sent a new code to ${username}.`);
        return;
      case 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED':
        go('newPassword');
        return;
      case 'RESET_PASSWORD':
        await resetPassword({ username });
        go('resetPassword', `Your password needs resetting. We sent a code to ${username}.`);
        return;
      default:
        throw new Error("This account needs a sign-in step this screen doesn't support yet.");
    }
  }

  async function sendResetCode() {
    const { nextStep } = await resetPassword({ username });
    const destination = nextStep.codeDeliveryDetails?.destination ?? username;
    go('resetPassword', `We sent a code to ${destination}.`);
  }

  const linkButton = (label: string, onClick: () => void) => (
    <button type="button" className="cba-link" onClick={onClick} disabled={busy}>
      {label}
    </button>
  );

  let title: string;
  let subtitle: string;
  let form: ReactNode;
  let switcher: ReactNode = null;

  switch (step) {
    case 'signIn':
      title = 'Welcome back';
      subtitle = `Sign in to ${appName}.`;
      form = (
        <form className="cba-form" onSubmit={submit(() => finishSignIn(password))}>
          <TextField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} autoFocus />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            aside={linkButton('Forgot password?', () => go('forgotPassword'))}
          />
          <SubmitButton busy={busy}>Sign in</SubmitButton>
        </form>
      );
      switcher = (
        <>
          New here? {linkButton('Create an account', () => go('signUp'))}
        </>
      );
      break;

    case 'signUp':
      title = 'Create your account';
      subtitle = `Get started with ${appName}.`;
      form = (
        <form
          className="cba-form"
          onSubmit={submit(async () => {
            const { nextStep } = await signUp({ username, password, options: { userAttributes: { email: username } } });
            if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
              go('confirmSignUp', `We sent a code to ${nextStep.codeDeliveryDetails.destination ?? username}.`);
            } else {
              await finishSignIn(password);
            }
          })}
        >
          <TextField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} autoFocus />
          <PasswordField label="Password" autoComplete="new-password" value={password} onChange={setPassword} hint={passwordHint} />
          <SubmitButton busy={busy}>Create account</SubmitButton>
        </form>
      );
      switcher = (
        <>
          Already have an account? {linkButton('Sign in', () => go('signIn'))}
        </>
      );
      break;

    case 'confirmSignUp':
      title = 'Check your email';
      subtitle = 'Enter the code we emailed you to confirm your account.';
      form = (
        <form
          className="cba-form"
          onSubmit={submit(async () => {
            await confirmSignUp({ username, confirmationCode: code.trim() });
            if (password !== '') await finishSignIn(password);
            else go('signIn', 'Email confirmed. Sign in to continue.');
          })}
        >
          <CodeField value={code} onChange={setCode} />
          <SubmitButton busy={busy}>Confirm email</SubmitButton>
          <div className="cba-row">
            {linkButton('Send a new code', () =>
              void run(async () => {
                await resendSignUpCode({ username });
                setNotice(`We sent a new code to ${username}.`);
              }),
            )}
          </div>
        </form>
      );
      switcher = linkButton('Back to sign in', () => go('signIn'));
      break;

    case 'forgotPassword':
      title = 'Reset your password';
      subtitle = "Enter your email and we'll send you a code.";
      form = (
        <form className="cba-form" onSubmit={submit(sendResetCode)}>
          <TextField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} autoFocus />
          <SubmitButton busy={busy}>Send code</SubmitButton>
        </form>
      );
      switcher = linkButton('Back to sign in', () => go('signIn'));
      break;

    case 'resetPassword':
      title = 'Choose a new password';
      subtitle = 'Enter the code we emailed you and pick a new password.';
      form = (
        <form
          className="cba-form"
          onSubmit={submit(async () => {
            await confirmResetPassword({ username, confirmationCode: code.trim(), newPassword });
            setPassword(newPassword);
            await finishSignIn(newPassword);
          })}
        >
          <CodeField value={code} onChange={setCode} />
          <PasswordField label="New password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} hint={passwordHint} />
          <SubmitButton busy={busy}>Reset password</SubmitButton>
          <div className="cba-row">{linkButton('Send a new code', () => void run(sendResetCode))}</div>
        </form>
      );
      switcher = linkButton('Back to sign in', () => go('signIn'));
      break;

    case 'newPassword':
      title = 'Choose a new password';
      subtitle = 'Your account needs a new password before you continue.';
      form = (
        <form
          className="cba-form"
          onSubmit={submit(async () => {
            const { nextStep } = await confirmSignIn({ challengeResponse: newPassword });
            if (nextStep.signInStep !== 'DONE') throw new Error("This account needs a sign-in step this screen doesn't support yet.");
            onSignedIn?.();
          })}
        >
          <PasswordField label="New password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} hint={passwordHint} />
          <SubmitButton busy={busy}>Set password</SubmitButton>
        </form>
      );
      switcher = linkButton('Back to sign in', () => go('signIn'));
      break;
  }

  return (
    <div className={fullScreen ? 'cba-root cba-root--full' : 'cba-root'}>
      <div className="cba-card">
        <div className="cba-brand">
          <span className="cba-brand__mark" aria-hidden="true">
            {logo ?? appName.charAt(0).toUpperCase()}
          </span>
          <span className="cba-brand__name">{appName}</span>
        </div>
        <h1 className="cba-title">{title}</h1>
        <p className="cba-subtitle">{subtitle}</p>
        {notice !== null && (
          <p className="cba-banner cba-banner--notice" role="status">
            {notice}
          </p>
        )}
        {error !== null && (
          <p className="cba-banner cba-banner--error" role="alert">
            {error}
          </p>
        )}
        {form}
        {switcher !== null && <p className="cba-switch">{switcher}</p>}
      </div>
      {footer !== undefined && <div className="cba-footer">{footer}</div>}
    </div>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="cba-submit" disabled={busy} aria-busy={busy}>
      {busy && <span className="cba-spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}

function CodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <TextField
      label="Code"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]*"
      maxLength={10}
      value={value}
      onChange={onChange}
      autoFocus
    />
  );
}
