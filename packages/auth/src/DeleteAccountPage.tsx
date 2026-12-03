import { useState } from 'react';
import { useCognitoAuth } from './CognitoAuthProvider.js';
import { DeleteAccountPanel } from './DeleteAccountPanel.js';
import type { DeleteAccountPageProps } from './DeleteAccountPageProps.js';
import { SignInScreen } from './SignInScreen.js';

export function DeleteAccountPage({ appName, onDelete, appDataSummary, logo, footer }: DeleteAccountPageProps) {
  const { status } = useCognitoAuth();
  const [deleted, setDeleted] = useState(false);

  if (deleted) {
    return (
      <div className="cba-root cba-root--full">
        <div className="cba-card">
          <h1 className="cba-title">Account deleted</h1>
          <p className="cba-subtitle">Your account and its data have been deleted from every chrisbridewell.dev app.</p>
        </div>
        {footer !== undefined && <div className="cba-footer">{footer}</div>}
      </div>
    );
  }

  if (status === 'loading') return <div className="cba-root cba-root--full" aria-busy="true" />;

  if (status === 'signed-out') {
    return (
      <SignInScreen
        appName={appName}
        logo={logo}
        fullScreen
        allowSignUp={false}
        subtitle={`Sign in to delete your ${appName} account.`}
        footer={footer}
      />
    );
  }

  return (
    <DeleteAccountPanel
      appName={appName}
      logo={logo}
      onDelete={onDelete}
      appDataSummary={appDataSummary}
      fullScreen
      onDeleted={() => setDeleted(true)}
    />
  );
}
