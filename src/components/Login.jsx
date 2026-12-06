/**
 * ============================================================================
 * @file src/components/Login.jsx
 * @description CBC Manager Portal authentication screen supporting:
 *  1. Standard Email / Username + Password Sign In (`mode === 'login'`)
 *  2. Student Account Registration & Guest-to-Student Upgrade (`mode === 'register'`)
 *  3. Passwordless 6-Digit Email OTP Sign In (`mode === 'otp'`)
 *  4. Anonymous Guest Session Creation for immediate student profile creation
 *
 * Displays a compact onboarding callout when no account exists yet and keeps
 * the entire card (including Sign In and Continue as Guest) fitted within a
 * single desktop viewport without scrolling.
 * ============================================================================
 */

import React, { useState } from 'react';
import './Login.css';
import { apiFetch, parseJsonSafely } from '../utils/api';

/**
 * Strips a leading "Welcome to CBC Manager!" prefix when the callout title
 * already renders that heading, preventing duplicated wording and extra height.
 *
 * @param {string} title - Callout heading
 * @param {string} message - Raw message text
 * @returns {string} Clean non-duplicated callout body text
 */
const formatCalloutBody = (title, message) => {
  const cleanMsg = String(message || '').trim();
  if (title === 'Welcome to CBC Manager!' && /^welcome to cbc manager!?\s*/i.test(cleanMsg)) {
    const stripped = cleanMsg.replace(/^welcome to cbc manager!?\s*/i, '').trim();
    return stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : cleanMsg;
  }
  return cleanMsg;
};

/**
 * CBC Manager Portal Login, Registration, Email OTP, and Guest Access component.
 *
 * @param {Object} props
 * @param {Object|null} props.currentUser - Active authenticated or guest user object
 * @param {Function} props.onLoginSuccess - Callback invoked with `(user, token)` on auth success
 * @returns {JSX.Element}
 */
export default function Login({ currentUser, onLoginSuccess }) {
  // Active authentication tab: 'login' | 'register' | 'otp'
  const [mode, setMode] = useState('login');

  // Form input states (preserved across tab switches)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Submission & banner feedback states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [onboardingCallout, setOnboardingCallout] = useState(null);

  /**
   * Switches between Login, Register, and Email OTP tabs while clearing
   * stale banners and keeping the user's typed email intact.
   *
   * @param {'login' | 'register' | 'otp'} nextMode - Target tab mode
   */
  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    if (nextMode !== 'otp') {
      setOtpSent(false);
      setOtpCode('');
    }
  };

  /**
   * Handles standard Email/Username + Password sign in (`POST /api/auth/login`).
   * Displays a compact welcome/registration card when no account exists yet.
   *
   * @param {React.FormEvent<HTMLFormElement>} e - Form submit event
   */
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await parseJsonSafely(response);
      if (!response.ok) {
        if (data.code === 'NO_USERS_IN_DB' || data.code === 'USER_NOT_FOUND') {
          setOnboardingCallout({
            title:
              data.code === 'NO_USERS_IN_DB'
                ? 'Welcome to CBC Manager!'
                : 'Account Not Found',
            message:
              data.error ||
              'No account was found for this email. Create your account in seconds to get started.',
          });
          return;
        }
        throw new Error(data.error || `Sign in failed (HTTP ${response.status}).`);
      }

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data.user, data.token);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handles new student account registration or upgrading an active Guest
   * session (`POST /api/auth/register`).
   *
   * @param {React.FormEvent<HTMLFormElement>} e - Form submit event
   */
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage('Full Name, Email Address, and Password are required.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Please choose a password that is at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role: 'student',
          anonymousUserId: currentUser?.is_anonymous ? currentUser.userId : undefined,
        }),
      });

      const data = await parseJsonSafely(response);
      if (!response.ok) {
        throw new Error(data.error || `Registration failed (HTTP ${response.status}).`);
      }

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data.user, data.token);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Two-step passwordless Email OTP authentication flow:
   *  - Step 1: Requests a 6-digit OTP for a registered email (`POST /api/auth/send-otp`).
   *  - Step 2: Verifies the submitted 6-digit OTP and signs the user in (`POST /api/auth/verify-otp`).
   *
   * @param {React.FormEvent<HTMLFormElement>} e - Form submit event
   */
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      if (!otpSent) {
        const response = await apiFetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
        });

        const data = await parseJsonSafely(response);
        if (!response.ok) {
          if (response.status === 403 || response.status === 404) {
            setOnboardingCallout({
              title: 'Registration Needed',
              message:
                data.error ||
                'We could not find an account with this email. Please create an account first.',
            });
            return;
          }
          throw new Error(data.error || `Failed to send OTP (HTTP ${response.status}).`);
        }

        setOtpSent(true);
        setInfoMessage(data.message || 'A verification OTP has been sent to your email.');
      } else {
        if (!otpCode.trim()) {
          setErrorMessage('Please enter the 6-digit verification OTP sent to your email.');
          setLoading(false);
          return;
        }

        const response = await apiFetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            otp: otpCode.trim(),
          }),
        });

        const data = await parseJsonSafely(response);
        if (!response.ok) {
          throw new Error(data.error || `OTP verification failed (HTTP ${response.status}).`);
        }

        if (typeof onLoginSuccess === 'function') {
          onLoginSuccess(data.user, data.token);
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'OTP authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Creates a temporary anonymous Guest session (`POST /api/auth/anonymous`)
   * so new applicants can immediately fill out their student profile.
   */
  const handleGuestContinue = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setLoading(true);

    try {
      const response = await apiFetch('/api/auth/anonymous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const data = await parseJsonSafely(response);
      if (!response.ok) {
        throw new Error(data.error || `Guest login failed (HTTP ${response.status}).`);
      }

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data.user, data.token);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to start guest session.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-wrapper">
      <div className="login-card">
        <div className="login-top-row">
          <div>
            <h2 className="login-title">CBC Manager Portal</h2>
            <p className="login-subtitle">
              Sign in or register to create your student profile and access CBC Manager
            </p>
          </div>
        </div>

        {/* Segmented Mode Switcher Tabs */}
        <div className="login-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`login-tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'otp'}
            className={`login-tab-btn ${mode === 'otp' ? 'active' : ''}`}
            onClick={() => switchMode('otp')}
          >
            Email OTP
          </button>
        </div>

        {/* Compact Onboarding Callout Banner (when no account exists yet) */}
        {onboardingCallout && (
          <div className="login-welcome-callout" role="status">
            <div className="login-welcome-icon" aria-hidden="true">
              👋
            </div>
            <div className="login-welcome-body">
              <div className="login-welcome-header-row">
                <h3 className="login-welcome-title">{onboardingCallout.title}</h3>
                <button
                  type="button"
                  className="login-welcome-cta"
                  onClick={() => switchMode('register')}
                >
                  Create Account →
                </button>
              </div>
              <p className="login-welcome-text">
                {formatCalloutBody(onboardingCallout.title, onboardingCallout.message)}
              </p>
            </div>
          </div>
        )}

        {/* Standard Error Banner */}
        {errorMessage && (
          <div className="login-alert login-alert-error" role="alert">
            <span className="login-alert-icon" aria-hidden="true">
              ⚠️
            </span>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Informational / OTP Sent Banner */}
        {infoMessage && (
          <div className="login-alert login-alert-info" role="status">
            <span className="login-alert-icon" aria-hidden="true">
              ✅
            </span>
            <span>{infoMessage}</span>
          </div>
        )}

        {/* Tab 1: Standard Sign In Form */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email..."
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password..."
                autoComplete="current-password"
                required
              />
            </div>

            <button type="submit" className="login-primary-btn" disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        )}

        {/* Tab 2: Student Registration / Guest Upgrade Form */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="reg-fullname">Full Name</label>
              <input
                id="reg-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name..."
                autoComplete="name"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email..."
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="reg-password">Password (min. 6 characters)</label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password..."
                minLength={6}
                autoComplete="new-password"
                required
              />
            </div>

            <button type="submit" className="login-primary-btn" disabled={loading}>
              {loading
                ? 'Creating Account...'
                : currentUser?.is_anonymous
                  ? 'Upgrade Guest to Student Account'
                  : 'Create Student Account'}
            </button>
          </form>
        )}

        {/* Tab 3: Passwordless Email OTP Form */}
        {mode === 'otp' && (
          <form onSubmit={handleOtpSubmit} className="login-form">
            <div className="login-field">
              <label htmlFor="otp-email">Email Address</label>
              <input
                id="otp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email..."
                autoComplete="email"
                disabled={otpSent}
                required
              />
            </div>

            {otpSent && (
              <div className="login-field">
                <div className="login-field-header">
                  <label htmlFor="otp-code">Verification OTP</label>
                  <button
                    type="button"
                    className="login-link-btn"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                      setInfoMessage('');
                    }}
                  >
                    Change email
                  </button>
                </div>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP..."
                  required
                />
              </div>
            )}

            <button type="submit" className="login-primary-btn" disabled={loading}>
              {loading
                ? 'Please wait...'
                : otpSent
                  ? 'Verify OTP & Sign In'
                  : 'Send Email OTP'}
            </button>
          </form>
        )}

        {/* Guest Session Option (hidden when already signed in as Guest) */}
        {!currentUser?.is_anonymous && (
          <>
            <div className="login-divider">
              <span>New applicant without an account?</span>
            </div>

            <button
              type="button"
              className="login-guest-btn"
              onClick={handleGuestContinue}
              disabled={loading}
            >
              Continue as Guest (Create Student Profile)
            </button>
          </>
        )}

        {/* Active Session Note */}
        {currentUser && (
          <p className="login-current-note">
            Currently signed in as{' '}
            <strong>{currentUser.full_name || currentUser.email || currentUser.anonymous_id}</strong>
          </p>
        )}
      </div>
    </div>
  );
}