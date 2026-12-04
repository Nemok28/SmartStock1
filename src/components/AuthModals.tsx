import React, { useState } from 'react';
import { api } from '../api.ts';
import type { UserSession } from '../types.ts';
import { MaterialIcon } from './MaterialIcon.tsx';
import { Modal } from './Modal.tsx';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: UserSession) => Promise<void>;
  onSwitchToRegister: () => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'alex.lin@example.com' },
  { label: 'Owner', email: 'clara@hearthcrumb.local' },
  { label: 'Staff', email: 'jonah@hearthcrumb.local' },
  { label: 'Admin', email: 's.patel@smartstock.ops' },
];

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  onClose,
  onSuccess,
  onSwitchToRegister,
}) => {
  const [mode, setMode] = useState<'login' | 'recover' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleClose = () => {
    setError(null);
    setInfo(null);
    setMode('login');
    onClose();
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await api.auth.login({ email: email.trim(), password });
      await onSuccess(res.token, res.user);
      setPassword('');
      handleClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  const submitRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await api.auth.recover(email.trim());
      setInfo(
        res.resetToken
          ? `${res.message} Recovery token: ${res.resetToken}`
          : res.message
      );
      if (res.resetToken) {
        setResetToken(res.resetToken);
      }
      setMode('reset');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start recovery');
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.auth.resetPassword({ token: resetToken.trim(), newPassword });
      setInfo('Password updated. You can now log in with your new password.');
      setPassword('');
      setNewPassword('');
      setMode('login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        mode === 'login'
          ? 'Log in to SmartStock'
          : mode === 'recover'
            ? 'Recover Account Access'
            : 'Set a New Password'
      }
      subtitle={
        mode === 'login'
          ? 'Access your orders, seller dashboard, or platform console'
          : 'Verify your account recovery token to update your password'
      }
    >
      {error && (
        <div
          role="alert"
          className="p-md rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md"
        >
          {error}
        </div>
      )}
      {info && (
        <div className="p-md rounded-md bg-light-secondary-container text-light-on-secondary-container font-body text-body-md break-all">
          {info}
        </div>
      )}

      {mode === 'login' && (
        <form onSubmit={submitLogin} className="flex flex-col gap-md">
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Quick-fill demo credentials (password: <code className="font-mono">SmartStock123!</code>)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-xs">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('SmartStock123!');
                    setError(null);
                  }}
                  className="px-sm py-xs rounded-md border border-light-outline-variant bg-light-surface-container-low hover:border-light-primary font-label text-label-sm text-light-on-surface"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>

          <label className="flex flex-col gap-xs">
            <div className="flex items-center justify-between gap-sm">
              <span className="font-label text-label-md text-light-on-surface">Password</span>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setMode('recover');
                }}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-sm px-lg rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg"
          >
            {busy ? 'Signing in...' : 'Log in'}
          </button>

          <div className="pt-sm border-t border-light-surface-container flex flex-wrap items-center justify-between gap-sm text-body-md text-light-on-surface-variant">
            <span>New to SmartStock?</span>
            <button
              type="button"
              onClick={() => {
                handleClose();
                onSwitchToRegister();
              }}
              className="font-label text-label-md text-light-primary hover:underline"
            >
              Create an account (Register)
            </button>
          </div>
        </form>
      )}

      {mode === 'recover' && (
        <form onSubmit={submitRecover} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Account Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-sm">
            <button
              type="button"
              onClick={() => setMode('login')}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Back to Log in
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              {busy ? 'Sending...' : 'Request Reset Token'}
            </button>
          </div>
        </form>
      )}

      {mode === 'reset' && (
        <form onSubmit={submitReset} className="flex flex-col gap-md">
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">Recovery Token</span>
            <input
              type="text"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-mono text-mono-md"
            />
          </label>
          <label className="flex flex-col gap-xs">
            <span className="font-label text-label-md text-light-on-surface">
              New Password (8+ characters)
            </span>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-sm">
            <button
              type="button"
              onClick={() => setMode('login')}
              className="px-lg py-sm rounded-full border border-light-outline-variant font-label text-label-md"
            >
              Back to Log in
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-lg py-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
            >
              {busy ? 'Updating...' : 'Reset Password'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

interface RegisterModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: UserSession) => Promise<void>;
  onSwitchToLogin: () => void;
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  open,
  onClose,
  onSuccess,
  onSwitchToLogin,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'customer' | 'business_owner'>('customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const submitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.auth.register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      await onSuccess(res.token, res.user);
      setName('');
      setEmail('');
      setPassword('');
      handleClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to register account');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create your SmartStock Account"
      subtitle="Register separately as a local customer or business owner"
    >
      {error && (
        <div
          role="alert"
          className="p-md rounded-md bg-light-error-container text-light-on-error-container font-body text-body-md"
        >
          {error}
        </div>
      )}

      <form onSubmit={submitRegister} className="flex flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface">Account Type</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`flex items-center gap-sm p-md rounded-md border text-left transition-colors ${
                role === 'customer'
                  ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                  : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
              }`}
            >
              <MaterialIcon name="shopping_bag" className="text-[20px] shrink-0" />
              <div>
                <div className="font-label text-label-md">Customer</div>
                <div className="font-body text-label-sm opacity-80">Discover &amp; pre-order</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setRole('business_owner')}
              className={`flex items-center gap-sm p-md rounded-md border text-left transition-colors ${
                role === 'business_owner'
                  ? 'bg-light-secondary-container border-light-secondary text-light-on-secondary-container'
                  : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
              }`}
            >
              <MaterialIcon name="storefront" className="text-[20px] shrink-0" />
              <div>
                <div className="font-label text-label-md">Business Owner</div>
                <div className="font-body text-label-sm opacity-80">Manage listings &amp; stock</div>
              </div>
            </button>
          </div>
        </div>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface">Full Name</span>
          <input
            type="text"
            required
            minLength={2}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Maya Lin"
            className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="maya@example.com"
            className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-xs">
          <span className="font-label text-label-md text-light-on-surface">
            Password (8+ characters)
          </span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            className="rounded-md border border-light-outline-variant bg-light-surface px-md py-sm font-body text-body-md"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="w-full py-sm px-lg rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg"
        >
          {busy ? 'Creating account...' : 'Register'}
        </button>

        <div className="pt-sm border-t border-light-surface-container flex flex-wrap items-center justify-between gap-sm text-body-md text-light-on-surface-variant">
          <span>Already have an account?</span>
          <button
            type="button"
            onClick={() => {
              handleClose();
              onSwitchToLogin();
            }}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Log in instead
          </button>
        </div>
      </form>
    </Modal>
  );
};
