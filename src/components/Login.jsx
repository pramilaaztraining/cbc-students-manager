/**
 * ============================================================================
 * @file src/components/Login.jsx
 * @description CBC Manager Portal authentication screen supporting:
 *  1. Standard Email + Password Sign In (`mode === 'login'`)
 *  2. Student Account Registration & Guest-to-Student Upgrade (`mode === 'register'`)
 *  3. Passwordless 6-Digit Email OTP Sign In (`mode === 'otp'`)
 *  4. Anonymous Guest Session Creation for immediate student profile creation
 *
 * UX & Visual Behaviors:
 *  - Zero inline CSS: all presentation rules are defined in `Login.css`.
 *  - Aligns the Christ Bible College emblem and institution kicker horizontally.
 *  - Draws immediate user attention to login/account errors via a shake animation,
 *    high-contrast red/amber callout banners, auto-scroll, and field highlighting.
 *  - Preserves only the Email Address entered on the previous tab when switching
 *    to Register, keeping Full Name and Password completely empty and blocking
 *    browser autofill overrides.
 * ============================================================================
 */

import React, { useState, useRef, useEffect } from 'react';
import './Login.css';
import { cbcLogo } from '../assets/images';
import { apiFetch, parseJsonSafely } from '../utils/api';

/**
 * Strips redundant "Welcome to CBC Manager!" prefixes from backend messages
 * when the callout header already displays the same title.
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
 * Renders the circular Christ Bible College emblem image with an inline SVG
 * fallback if the asset fails to load.
 */
function CbcCollegeEmblem({ logoSrc }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (logoSrc && !imgFailed) {
    return (
      <img
        src={logoSrc}
        alt="Christ Bible College Logo"
        className="login-logo-img"
        onError={() => setImgFailed(true)}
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
      <rect x="29.8" y="12" width="4.4" height="17" rx="1.2" className="login-emblem-cross" />
      <rect x="24.5" y="17.2" width="15" height="4.2" rx="1.2" className="login-emblem-cross" />
      <path
        d="M17 42.5 C21.5 40.5, 27.5 41.2, 32 44.2 C36.5 41.2, 42.5 40.5, 47 42.5 L47 32.5 C42.5 30.5, 36.5 31.2, 32 34.2 C27.5 31.2, 21.5 30.5, 17 32.5 Z"
        className="login-emblem-bible"
      />
    </svg>
  );
}

export default function Login({ currentUser, onLoginSuccess, logoSrc }) {
  // Active auth mode: 'login' | 'register' | 'otp'
  const [mode, setMode] = useState('login');

  // Form field states (email is shared across tabs; fullName & password reset on Register)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Submission, feedback banner, and error-attention states
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [onboardingCallout, setOnboardingCallout] = useState(null);
  const [attentionPulseKey, setAttentionPulseKey] = useState(0);
  const [highlightField, setHighlightField] = useState('');

  const alertRef = useRef(null);
  const resolvedLogoSrc = logoSrc || cbcLogo;

  /**
   * Highlights the offending input field and increments the animation key
   * so repeated failed attempts replay the shake attention effect.
   */
  const triggerErrorAttention = (field = '') => {
    setHighlightField(field);
    setAttentionPulseKey((prev) => prev + 1);
  };

  // Ensure error or not-found banners stay visible in the viewport when triggered
  useEffect(() => {
    if ((errorMessage || onboardingCallout) && alertRef.current) {
      alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [errorMessage, onboardingCallout, attentionPulseKey]);

  /**
   * Switches between Login, Register, and Email OTP tabs:
   *  - Keeps the `email` value typed in the previous screen.
   *  - Clears `fullName`, `password`, and `otpCode` so all other fields start empty.
   */
  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    // Clear all fields except the email entered on the previous screen
    setFullName('');
    setPassword('');
    setOtpSent(false);
    setOtpCode('');
  };

  // --------------------------------------------------------------------------
  // 1. Standard Email + Password Sign In
  // --------------------------------------------------------------------------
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
          const isFirstUser = data.code === 'NO_USERS_IN_DB';
          setOnboardingCallout({
            variant: isFirstUser ? 'welcome' : 'not-found',
            title: isFirstUser ? 'Welcome to CBC Manager!' : 'Account Not Found',
            message:
              data.error ||
              'No account was found for this email. Create your account in seconds to get started.',
          });
          triggerErrorAttention('email');
          return;
        }
        throw new Error(data.error || `Sign in failed (HTTP ${response.status}).`);
      }

      if (typeof onLoginSuccess === 'function') {
        onLoginSuccess(data.user, data.token);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to sign in. Please try again.');
      triggerErrorAttention('password');
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // 2. Student Account Registration (or Anonymous Guest Upgrade)
  // --------------------------------------------------------------------------
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage('Full Name, Email Address, and Password are required.');
      triggerErrorAttention(!fullName.trim() ? 'fullName' : !email.trim() ? 'email' : 'password');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Please choose a password that is at least 6 characters long.');
      triggerErrorAttention('password');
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
      triggerErrorAttention('email');
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // 3. Passwordless 6-Digit Email OTP Request & Verification
  // --------------------------------------------------------------------------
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
        const response = await apiFetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
        });

        const data = await parseJsonSafely(response);
        if (!response.ok) {
          if (response.status === 403 || response.status === 404) {
            setOnboardingCallout({
              variant: 'not-found',
              title: 'Registration Needed',
              message:
                data.error ||
                'We could not find an account with this email. Please create an account first.',
            });
            triggerErrorAttention('email');
            return;
          }
          throw new Error(data.error || `Failed to send OTP (HTTP ${response.status}).`);
        }

        setOtpSent(true);
        setInfoMessage(data.message || 'A verification OTP has been sent to your email.');
      } else {
        if (!otpCode.trim()) {
          setErrorMessage('Please enter the 6-digit verification OTP sent to your email.');
          triggerErrorAttention('otp');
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
      triggerErrorAttention(otpSent ? 'otp' : 'email');
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // 4. Anonymous Guest Session Creation
  // --------------------------------------------------------------------------
  const handleGuestContinue = async () => {
    setErrorMessage('');
    setInfoMessage('');
    setOnboardingCallout(null);
    setHighlightField('');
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
      triggerErrorAttention();
    } finally {
      setLoading(false);
    }
  };

  const isNotFoundVariant = onboardingCallout?.variant === 'not-found';

  return (
    <div className="login-page-wrapper">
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

        {/* Authentication Mode Switcher Tabs */}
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

        {/* High-Visibility Onboarding / Account Not Found Callout */}
        {onboardingCallout && (
          <div
            key={`callout-${attentionPulseKey}`}
            ref={alertRef}
            className={`login-welcome-callout ${isNotFoundVariant ? 'login-welcome-callout-warning login-attention-shake' : ''
              }`}
            role="alert"
            aria-live="assertive"
          >
            <div
              className={`login-welcome-icon ${isNotFoundVariant ? 'login-welcome-icon-warning' : ''
                }`}
              aria-hidden="true"
            >
              {isNotFoundVariant ? '⚠️' : '👋'}
            </div>
            <div className="login-welcome-body">
              <div className="login-welcome-header-row">
                <h3
                  className={`login-welcome-title ${isNotFoundVariant ? 'login-welcome-title-warning' : ''
                    }`}
                >
                  {onboardingCallout.title}
                </h3>
                <button
                  type="button"
                  className={`login-welcome-cta ${isNotFoundVariant ? 'login-welcome-cta-warning' : ''
                    }`}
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

        {/* Informational / OTP Sent Confirmation Banner */}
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
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (highlightField === 'email') setHighlightField('');
                }}
                placeholder="Enter your email..."
                autoComplete="email"
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                name="login_password"
                type="password"
                className={highlightField === 'password' ? 'login-input-error' : ''}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (highlightField === 'password') setHighlightField('');
                }}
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

        {/* Mode 2: Student Registration Form
            Keeps only the email entered in the previous screen; Full Name and Password
            stay empty and block browser autofill from overwriting fields. */}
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
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (highlightField === 'fullName') setHighlightField('');
                }}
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
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (highlightField === 'email') setHighlightField('');
                }}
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
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (highlightField === 'password') setHighlightField('');
                }}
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
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (highlightField === 'email') setHighlightField('');
                }}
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
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                      setInfoMessage('');
                      setHighlightField('');
                    }}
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
                  onChange={(e) => {
                    setOtpCode(e.target.value);
                    if (highlightField === 'otp') setHighlightField('');
                  }}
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
            <strong>{currentUser.full_name || currentUser.email || currentUser.anonymous_id}</strong>
          </p>
        )}
      </div>
    </div>
  );
}