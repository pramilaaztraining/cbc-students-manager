/**
 * ============================================================================
 * @file src/components/Login.jsx
 * @description CBC Manager Portal authentication screen supporting:
 *  1. Standard Email + Password Sign In (`mode === 'login'`)
 *  2. Student Account Registration & Guest-to-Student Upgrade (`mode === 'register'`)
 *  3. Passwordless 6-Digit Email OTP Sign In (`mode === 'otp'`)
 *  4. Role-Agnostic Forgot Password Reset for any role (Guest, Anonymous,
 *     Admin, Faculty, Student, or any role) via Email OTP & New Password
 *     (`mode === 'forgot'`), relying on `apiFetch` to merge default JSON and
 *     session bearer headers automatically
 *  5. Anonymous Guest Session Creation for immediate student profile creation
 *
 * Architectural standards:
 *  - Zero inline CSS (`style={{...}}` is never used; all styling lives in Login.css).
 *  - Zero inline JSX arrow handlers (`data-*` attributes + named handlers).
 *  - Comprehensive code comments preserved across all handlers and components.
 * ============================================================================
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import './Login.css';
import { cbcLogo } from '../assets/images';
import { apiFetch } from '../utils/api';

/**
 * Strips redundant "Welcome to CBC Manager!" prefixes when rendering onboarding callouts.
 *
 * @param {string} title
 * @param {string} message
 * @returns {string}
 */
const formatCalloutBody = (title, message) => {
  const cleanMsg = String(message || '').trim();
  if (
    title === 'Welcome to CBC Manager!' &&
    /^welcome to cbc manager!?\s*/i.test(cleanMsg)
  ) {
    const stripped = cleanMsg.replace(/^welcome to cbc manager!?\s*/i, '').trim();
    return stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : cleanMsg;
  }
  return cleanMsg;
};

/**
 * Renders the college logo image with an inline SVG fallback emblem.
 *
 * @param {{ logoSrc?: string }} props
 */
function CbcCollegeEmblem({ logoSrc }) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleLogoError = useCallback(() => {
    setImgFailed(true);
  }, []);

  if (logoSrc && !imgFailed) {
    return (
      <img
        src={logoSrc}
        alt="Christ Bible College Logo"
        className="login-logo-img"
        onError={handleLogoError}
      />
    );
  }

  return (
    <svg
      className="login-logo-svg"
      viewBox="0 0 64 64"
      role="img"
      aria-label="Christ Bible College Logo"
    >
      <circle cx="32" cy="32" r="29" className="login-emblem-ring" />
      <rect
        x="29.8"
        y="12"
        width="4.4"
        height="17"
        rx="1.2"
        className="login-emblem-cross"
      />
      <rect
        x="24.5"
        y="17.2"
        width="15"
        height="4.2"
        rx="1.2"
        className="login-emblem-cross"
      />
      <path
        d="M17 42.5 C21.5 40.5, 27.5 41.2, 32 44.2 C36.5 41.2, 42.5 40.5, 47 42.5 L47 32.5 C42.5 30.5, 36.5 31.2, 32 34.2 C27.5 31.2, 21.5 30.5, 17 32.5 Z"
        className="login-emblem-bible"
      />
    </svg>
  );
}

export default function Login({ currentUser, onLoginSuccess, logoSrc, pendingCourse }) {
  // Active authentication screen mode: 'login' | 'register' | 'otp' | 'forgot'
  const [mode, setMode] = useState('login');

  // Shared and mode-specific form input states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Feedback, validation highlight, and scroll-to-alert states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [onboardingCallout, setOnboardingCallout] = useState(null);
  const [attentionPulseKey, setAttentionPulseKey] = useState(0);
  const [highlightField, setHighlightField] = useState('');

  const alertRef = useRef(null);
  const resolvedLogoSrc = logoSrc || cbcLogo;

  // Highlights the offending input field and increments pulse key to re-trigger shake animation
  const triggerErrorAttention = (field = '') => {
    setHighlightField(field);
    setAttentionPulseKey((prev) => prev + 1);
  };

  // Scrolls error or onboarding banners smoothly into view when triggered
  useEffect(() => {
    if ((errorMessage || onboardingCallout) && alertRef.current) {
      alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [errorMessage, onboardingCallout, attentionPulseKey]);

  // Switches between modes while clearing stale errors, banners, and sensitive fields
  const switchMode = useCallback(
    (nextMode) => {
      setMode(nextMode);
      setErrorMessage('');
      setInfoMessage('');
      setOnboardingCallout(null);
      setHighlightField('');

      setFullName('');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOtpSent(false);
      setOtpCode('');

      // Prefill the current session's email when opening Forgot Password if available
      if (nextMode === 'forgot' && currentUser?.email) {
        setEmail(String(currentUser.email).trim());
      }
    },
    [currentUser]
  );

  // Data-driven mode button click handler (tabs, Forgot Password, Back to Sign In, Create Account)
  const handleModeButtonClick = useCallback(
    (e) => {
      const targetMode = e.currentTarget.getAttribute('data-mode');
      if (targetMode) {
        switchMode(targetMode);
      }
    },
    [switchMode]
  );

  // Resets OTP verification step so the user can edit their email address
  const handleResetOtpStep = useCallback(() => {
    setOtpSent(false);
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setInfoMessage('');
    setHighlightField('');
  }, []);

  // Named field change handlers that clear active error highlight on edit
  const handleFullNameChange = useCallback(
    (e) => {
      setFullName(e.target.value);
      if (highlightField === 'fullName') setHighlightField('');
    },
    [highlightField]
  );

  const handleEmailChange = useCallback(
    (e) => {
      setEmail(e.target.value);
      if (highlightField === 'email') setHighlightField('');
    },
    [highlightField]
  );

  const handlePasswordChange = useCallback(
    (e) => {
      setPassword(e.target.value);
      if (highlightField === 'password') setHighlightField('');
    },
    [highlightField]
  );

  const handleOtpCodeChange = useCallback(
    (e) => {
      setOtpCode(e.target.value);
      if (highlightField === 'otp') setHighlightField('');
    },
    [highlightField]
  );

  const handleNewPasswordChange = useCallback(
    (e) => {
      setNewPassword(e.target.value);
      if (highlightField === 'newPassword') setHighlightField('');
    },
    [highlightField]
  );

  const handleConfirmPasswordChange = useCallback(
    (e) => {
      setConfirmPassword(e.target.value);
      if (highlightField === 'confirmPassword') setHighlightField('');
    },
    [highlightField]
  );

  // 1. Standard Email + Password Sign In
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      triggerErrorAttention(!email.trim() ? 'email' : 'password');
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data?.user, data?.token);
      }
    } catch (err) {
      // Prompt first-time users or unregistered emails to create an account
      const errCode = err?.code || err?.data?.code;
      if (errCode === 'NO_USERS_IN_DB' || errCode === 'USER_NOT_FOUND') {
        const isFirstUser = errCode === 'NO_USERS_IN_DB';
        setOnboardingCallout({
          variant: isFirstUser ? 'welcome' : 'not-found',
          title: isFirstUser ? 'Welcome to CBC Manager!' : 'Account Not Found',
          message:
            err?.data?.error ||
            err?.message ||
            'No account was found for this email. Create your account in seconds to get started.',
        });
        triggerErrorAttention('email');
        return;
      }

      setErrorMessage(
        err?.message ||
          (err?.status
            ? `Sign in failed (HTTP ${err.status}).`
            : 'Unable to sign in. Please try again.')
      );
      triggerErrorAttention('password');
    } finally {
      setLoading(false);
    }
  };

  // 2. Student Account Registration (or Anonymous Guest Upgrade)
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage('Full Name, Email Address, and Password are required.');
      triggerErrorAttention(
        !fullName.trim() ? 'fullName' : !email.trim() ? 'email' : 'password'
      );
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Please choose a password that is at least 6 characters long.');
      triggerErrorAttention('password');
      return;
    }

    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role: 'student',
          anonymousUserId: currentUser?.is_anonymous ? currentUser.userId : undefined,
        }),
      });

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data?.user, data?.token);
      }
    } catch (err) {
      setErrorMessage(
        err?.message ||
          (err?.status
            ? `Registration failed (HTTP ${err.status}).`
            : 'Unable to register account.')
      );
      triggerErrorAttention('email');
    } finally {
      setLoading(false);
    }
  };

  // 3. Passwordless 6-Digit Email OTP Request & Verification
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    if (!email.trim()) {
      setErrorMessage('Please enter your email address.');
      triggerErrorAttention('email');
      return;
    }

    setLoading(true);
    try {
      if (!otpSent) {
        // Step 1: Request a one-time verification code via email
        const data = await apiFetch('/api/auth/send-otp', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        });

        setOtpSent(true);
        setInfoMessage(data?.message || 'A verification OTP has been sent to your email.');
      } else {
        // Step 2: Verify the 6-digit OTP and sign in
        if (!otpCode.trim()) {
          setErrorMessage('Please enter the 6-digit verification OTP sent to your email.');
          triggerErrorAttention('otp');
          return;
        }

        const data = await apiFetch('/api/auth/verify-otp', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            otp: otpCode.trim(),
          }),
        });

        if (typeof onLoginSuccess === 'function') {
          onLoginSuccess(data?.user, data?.token);
        }
      }
    } catch (err) {
      if (!otpSent && (err?.status === 403 || err?.status === 404)) {
        setOnboardingCallout({
          variant: 'not-found',
          title: 'Registration Needed',
          message:
            err?.message ||
            'We could not find an account with this email. Please create an account first.',
        });
        triggerErrorAttention('email');
        return;
      }

      setErrorMessage(
        err?.message ||
          (err?.status
            ? `OTP request failed (HTTP ${err.status}).`
            : 'OTP authentication failed.')
      );
      triggerErrorAttention(otpSent ? 'otp' : 'email');
    } finally {
      setLoading(false);
    }
  };

  // 4. Role-Agnostic Forgot Password: relies on apiFetch for default & auth headers
  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    const targetEmail = (email || currentUser?.email || '').trim();
    if (!targetEmail) {
      setErrorMessage('Please enter an email address to receive a password reset code.');
      triggerErrorAttention('email');
      return;
    }

    setLoading(true);
    try {
      if (!otpSent) {
        // Step 1: Request password reset code for any role / account email
        const data = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({
            email: targetEmail,
            anonymousUserId: currentUser?.is_anonymous ? currentUser.userId : undefined,
            role: currentUser?.role || undefined,
          }),
        });

        setEmail(targetEmail);
        setOtpSent(true);
        setInfoMessage(
          data?.message ||
            'A 6-digit password reset code has been sent to your email.'
        );
      } else {
        // Step 2: Validate reset OTP and new password confirmation before submitting
        if (!otpCode.trim()) {
          setErrorMessage('Please enter the verification code sent to your email.');
          triggerErrorAttention('otp');
          return;
        }

        if (newPassword.length < 6) {
          setErrorMessage('Your new password must be at least 6 characters long.');
          triggerErrorAttention('newPassword');
          return;
        }

        if (newPassword !== confirmPassword) {
          setErrorMessage('New password and confirm password do not match.');
          triggerErrorAttention('confirmPassword');
          return;
        }

        const data = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({
            email: targetEmail,
            otp: otpCode.trim(),
            newPassword,
            role: currentUser?.role || undefined,
          }),
        });

        // Return to Login view so the user can sign in with their new password
        setInfoMessage(
          data?.message ||
            'Password reset successfully! You can now sign in with your new password.'
        );
        setMode('login');
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setOtpSent(false);
        setOtpCode('');
      }
    } catch (err) {
      setErrorMessage(
        err?.message ||
          (err?.status
            ? `Password reset failed (HTTP ${err.status}).`
            : 'Unable to reset password.')
      );
      triggerErrorAttention(otpSent ? 'otp' : 'email');
    } finally {
      setLoading(false);
    }
  };

  // 5. Anonymous Guest Session Creation
  const handleGuestContinue = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');
    setLoading(true);

    try {
      const data = await apiFetch('/api/auth/anonymous', {
        method: 'POST',
        body: JSON.stringify({}),
      });

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data?.user, data?.token);
      }
    } catch (err) {
      setErrorMessage(
        err?.message ||
          (err?.status
            ? `Guest login failed (HTTP ${err.status}).`
            : 'Unable to start guest session.')
      );
      triggerErrorAttention();
    } finally {
      setLoading(false);
    }
  };

  const isNotFoundVariant = onboardingCallout?.variant === 'not-found';

  return (
    <div className="login-page-wrapper">
      <div className="login-shell">
        {/* Left Informational & Institutional Panel (Balances wide & zoomed-out viewports) */}
        <aside className="login-showcase-panel" aria-label="CBC Manager Portal Overview">
          <div className="login-showcase-badge-row">
            <div className="login-showcase-logo">
              <CbcCollegeEmblem logoSrc={resolvedLogoSrc} />
            </div>
            <div>
              <span className="login-showcase-eyebrow">CHRIST BIBLE COLLEGE (CBC)</span>
              <p className="login-showcase-location">Bangalore, India • Academic &amp; Student Portal</p>
            </div>
          </div>

          <h1 className="login-showcase-heading">
            Equipping Leaders for Christ&apos;s Kingdom
          </h1>
          <p className="login-showcase-lead">
            Manage admissions, batch registrations, semester assignments, online examinations, and
            campus accommodation in one unified academic workspace.
          </p>

          <ul className="login-showcase-features">
            <li>
              <span className="login-feature-dot" aria-hidden="true">01</span>
              <div>
                <strong>Online Admissions &amp; Student Profiles</strong>
                <span>Apply for BTC, D.Th, B.Th, M.Min &amp; M.Th programs or continue as a Guest.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-dot" aria-hidden="true">02</span>
              <div>
                <strong>Semester Assignments &amp; Exam Portal</strong>
                <span>Access course evaluations, exam scores, and faculty resources securely.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-dot" aria-hidden="true">03</span>
              <div>
                <strong>Fee Plans &amp; Campus Stay Calendar</strong>
                <span>Track fee installments and residential batch schedules in real time.</span>
              </div>
            </li>
          </ul>
        </aside>

        {/* Right Authentication Card */}
        <div className="login-card">
          {/* Top Brand Header: Emblem + College Kicker aligned horizontally */}
          <div className="login-top-row">
            <div className="login-brand-row">
              <div className="login-logo-box">
                <CbcCollegeEmblem logoSrc={resolvedLogoSrc} />
              </div>
              <span className="login-kicker">CHRIST BIBLE COLLEGE</span>
            </div>
            <h2 className="login-title">CBC Manager Portal</h2>
            <p className="login-subtitle">
              Sign in or register to create your student profile and access CBC Manager
            </p>
          </div>

          {/* Selected Course Notice when redirected from Courses -> Application Form -> View */}
          {pendingCourse && !errorMessage && !onboardingCallout && (
            <div className="login-alert login-alert-info" role="status">
              <span className="login-alert-icon" aria-hidden="true">
                📋
              </span>
              <span>
                Selected Course: <strong>{pendingCourse}</strong>. Sign in, register, or click{' '}
                <strong>Continue as Guest</strong> below to fill out your application form.
              </span>
            </div>
          )}

          {/* Primary Authentication Mode Switcher Tabs */}
          <div className="login-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              data-mode="login"
              aria-selected={mode === 'login'}
              className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={handleModeButtonClick}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              data-mode="register"
              aria-selected={mode === 'register'}
              className={`login-tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={handleModeButtonClick}
            >
              Register
            </button>
            <button
              type="button"
              role="tab"
              data-mode="otp"
              aria-selected={mode === 'otp'}
              className={`login-tab-btn ${mode === 'otp' ? 'active' : ''}`}
              onClick={handleModeButtonClick}
            >
              Email OTP
            </button>
          </div>

          {/* High-Visibility Onboarding / Account Not Found Callout */}
          {onboardingCallout && (
            <div
              key={`callout-${attentionPulseKey}`}
              ref={alertRef}
              className={`login-welcome-callout ${
                isNotFoundVariant
                  ? 'login-welcome-callout-warning login-attention-shake'
                  : ''
              }`}
              role="alert"
              aria-live="assertive"
            >
              <div
                className={`login-welcome-icon ${
                  isNotFoundVariant ? 'login-welcome-icon-warning' : ''
                }`}
                aria-hidden="true"
              >
                {isNotFoundVariant ? '⚠️' : '👋'}
              </div>
              <div className="login-welcome-body">
                <div className="login-welcome-header-row">
                  <h3
                    className={`login-welcome-title ${
                      isNotFoundVariant ? 'login-welcome-title-warning' : ''
                    }`}
                  >
                    {onboardingCallout.title}
                  </h3>
                  <button
                    type="button"
                    data-mode="register"
                    className={`login-welcome-cta ${
                      isNotFoundVariant ? 'login-welcome-cta-warning' : ''
                    }`}
                    onClick={handleModeButtonClick}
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

          {/* High-Visibility Validation & Authentication Error Alert */}
          {errorMessage && (
            <div
              key={`error-${attentionPulseKey}`}
              ref={alertRef}
              className="login-alert login-alert-error login-attention-shake"
              role="alert"
              aria-live="assertive"
            >
              <span className="login-alert-icon" aria-hidden="true">
                ⚠️
              </span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Informational / OTP / Reset Confirmation Banner */}
          {infoMessage && (
            <div className="login-alert login-alert-info" role="status">
              <span className="login-alert-icon" aria-hidden="true">
                ✅
              </span>
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Mode 1: Standard Login Form */}
          {mode === 'login' && (
            <form key="login-form" onSubmit={handleLoginSubmit} className="login-form">
              <div className="login-field">
                <label htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  name="login_email"
                  type="email"
                  className={highlightField === 'email' ? 'login-input-error' : ''}
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="Enter your email..."
                  autoComplete="email"
                  required
                />
              </div>

              <div className="login-field">
                <div className="login-field-header">
                  <label htmlFor="login-password">Password</label>
                  <button
                    type="button"
                    data-mode="forgot"
                    className="login-link-btn"
                    onClick={handleModeButtonClick}
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  name="login_password"
                  type="password"
                  className={highlightField === 'password' ? 'login-input-error' : ''}
                  value={password}
                  onChange={handlePasswordChange}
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

          {/* Mode 2: Student Registration Form */}
          {mode === 'register' && (
            <form
              key="register-form"
              onSubmit={handleRegisterSubmit}
              className="login-form"
              autoComplete="off"
            >
              <div className="login-field">
                <label htmlFor="reg-fullname">Full Name</label>
                <input
                  id="reg-fullname"
                  name="reg_full_name_new"
                  type="text"
                  className={highlightField === 'fullName' ? 'login-input-error' : ''}
                  value={fullName}
                  onChange={handleFullNameChange}
                  placeholder="Enter your full name..."
                  autoComplete="off"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="reg-email">Email Address</label>
                <input
                  id="reg-email"
                  name="reg_email_new"
                  type="email"
                  className={highlightField === 'email' ? 'login-input-error' : ''}
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="Enter your email..."
                  autoComplete="off"
                  required
                />
              </div>

              <div className="login-field">
                <label htmlFor="reg-password">Password (min. 6 characters)</label>
                <input
                  id="reg-password"
                  name="reg_password_new"
                  type="password"
                  className={highlightField === 'password' ? 'login-input-error' : ''}
                  value={password}
                  onChange={handlePasswordChange}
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

          {/* Mode 3: Passwordless Email OTP Form */}
          {mode === 'otp' && (
            <form key="otp-form" onSubmit={handleOtpSubmit} className="login-form" autoComplete="off">
              <div className="login-field">
                <label htmlFor="otp-email">Email Address</label>
                <input
                  id="otp-email"
                  name="otp_email"
                  type="email"
                  className={highlightField === 'email' ? 'login-input-error' : ''}
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="Enter your email..."
                  autoComplete="off"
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
                      onClick={handleResetOtpStep}
                    >
                      Change email
                    </button>
                  </div>
                  <input
                    id="otp-code"
                    name="otp_code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={highlightField === 'otp' ? 'login-input-error' : ''}
                    value={otpCode}
                    onChange={handleOtpCodeChange}
                    placeholder="Enter 6-digit OTP..."
                    autoComplete="one-time-code"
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

          {/* Mode 4: Role-Agnostic Forgot Password Reset Form (Any Role) */}
          {mode === 'forgot' && (
            <form
              key="forgot-form"
              onSubmit={handleForgotPasswordSubmit}
              className="login-form"
              autoComplete="off"
            >
              <div className="login-field">
                <div className="login-field-header">
                  <label htmlFor="forgot-email">Email Address (Any Role)</label>
                  <button
                    type="button"
                    data-mode="login"
                    className="login-link-btn"
                    onClick={handleModeButtonClick}
                  >
                    Back to Sign In
                  </button>
                </div>
                <input
                  id="forgot-email"
                  name="forgot_email"
                  type="email"
                  className={highlightField === 'email' ? 'login-input-error' : ''}
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="Enter your email address..."
                  autoComplete="email"
                  disabled={otpSent}
                  required
                />
              </div>

              {otpSent && (
                <>
                  <div className="login-field">
                    <div className="login-field-header">
                      <label htmlFor="forgot-otp">Verification Code (OTP)</label>
                      <button
                        type="button"
                        className="login-link-btn"
                        onClick={handleResetOtpStep}
                      >
                        Change email
                      </button>
                    </div>
                    <input
                      id="forgot-otp"
                      name="forgot_otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className={highlightField === 'otp' ? 'login-input-error' : ''}
                      value={otpCode}
                      onChange={handleOtpCodeChange}
                      placeholder="Enter 6-digit code..."
                      autoComplete="one-time-code"
                      required
                    />
                  </div>

                  <div className="login-field">
                    <label htmlFor="forgot-new-password">New Password (min. 6 characters)</label>
                    <input
                      id="forgot-new-password"
                      name="forgot_new_password"
                      type="password"
                      className={highlightField === 'newPassword' ? 'login-input-error' : ''}
                      value={newPassword}
                      onChange={handleNewPasswordChange}
                      placeholder="Create a new password..."
                      minLength={6}
                      autoComplete="new-password"
                      required
                    />
                  </div>

                  <div className="login-field">
                    <label htmlFor="forgot-confirm-password">Confirm New Password</label>
                    <input
                      id="forgot-confirm-password"
                      name="forgot_confirm_password"
                      type="password"
                      className={highlightField === 'confirmPassword' ? 'login-input-error' : ''}
                      value={confirmPassword}
                      onChange={handleConfirmPasswordChange}
                      placeholder="Re-enter your new password..."
                      minLength={6}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </>
              )}

              <button type="submit" className="login-primary-btn" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : otpSent
                    ? 'Reset Password'
                    : 'Send Reset Code'}
              </button>
            </form>
          )}

          {/* Guest Access Section for New Applicants */}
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

          {/* Active Session Indicator */}
          {currentUser && (
            <p className="login-current-note">
              Currently signed in as{' '}
              <strong>
                {currentUser.full_name || currentUser.email || currentUser.anonymous_id}
              </strong>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}