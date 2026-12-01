/**
 * ============================================================================
 * CBC Manager Authentication Portal (Login, Register, OTP & Guest Session)
 * ============================================================================
 * Scenarios Supported:
 *  1. PASSWORD LOGIN (/api/auth/login):
 *     - Authenticates Admin, Faculty, or Student accounts and passes
 *       `(data.user, data.token)` directly to `onLoginSuccess` (in-memory only).
 *  2. NEW USER REGISTRATION & GUEST UPGRADE (/api/auth/register):
 *     - Creates a new Student account and routes immediately to Student Details
 *       Creation (`creation`).
 *     - If `currentUser?.is_anonymous` is true, automatically opens the Register
 *       tab and sends `anonymousUserId` so any profile created during the guest
 *       session is linked to the new registered account.
 *  3. EMAIL OTP LOGIN (/api/auth/send-otp & /api/auth/verify-otp):
 *     - Passwordless verification for whitelisted users/students.
 *  4. ANONYMOUS GUEST SESSION (/api/auth/anonymous):
 *     - Starts a restricted guest session that routes directly to Student
 *       Details Creation (`creation`) to submit a single student profile.
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import { apiFetch } from '../utils/api';

export default function Login({ currentUser, onLoginSuccess }) {
  const isUpgradingGuest = Boolean(currentUser?.is_anonymous);

  // Modes: 'login' | 'register' | 'otp'
  const [authMode, setAuthMode] = useState(isUpgradingGuest ? 'register' : 'login');

  // Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // OTP states
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // UI feedback states
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Automatically switch to 'register' mode when a guest clicks "Upgrade to Registered Account"
  useEffect(() => {
    if (currentUser?.is_anonymous) {
      setAuthMode('register');
      setError('');
      setInfoMessage('Create an email & password to upgrade your Guest session.');
    }
  }, [currentUser]);

  const resetFeedback = () => {
    setError('');
    setInfoMessage('');
  };

  // ==================== 1. PASSWORD LOGIN ====================
  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    resetFeedback();

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      // Pass both user and JWT token directly to App.js (kept in React memory only)
      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message || 'Unable to log in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ==================== 2. USER REGISTRATION (OR GUEST UPGRADE) ====================
  const handleRegister = async (e) => {
    e.preventDefault();
    resetFeedback();

    if (!fullName.trim() || !email.trim() || !password) {
      setError('Full Name, Email, and Password are required.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        // If upgrading an active anonymous session, link existing guest profile
        ...(currentUser?.is_anonymous && currentUser?.userId
          ? { anonymousUserId: currentUser.userId }
          : {}),
      };

      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      // Routes immediately to Student Details Creation ('creation') in App.js
      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message || 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  };

  // ==================== 3. EMAIL OTP LOGIN ====================
  const handleSendOtp = async (e) => {
    e.preventDefault();
    resetFeedback();

    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code');
      }

      setOtpSent(true);
      setInfoMessage('A 6-digit verification code has been sent to your email.');
    } catch (err) {
      setError(err.message || 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    resetFeedback();

    if (!otp.trim()) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Invalid verification code');
      }

      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // ==================== 4. ANONYMOUS / GUEST SESSION ====================
  const handleAnonymousGuest = async () => {
    resetFeedback();
    setGuestLoading(true);
    try {
      const res = await apiFetch('/api/auth/anonymous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to start guest session');
      }

      // Routes directly to Student Details Creation ('creation')
      onLoginSuccess(data.user, data.token);
    } catch (err) {
      setError(err.message || 'Unable to start guest session.');
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '440px',
        margin: '2.5rem auto',
        padding: '2rem',
        background: '#ffffff',
        borderRadius: '14px',
        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
        border: '1px solid #e2e8f0',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: '0 0 6px 0', color: '#0f172a', fontSize: '22px' }}>
          {isUpgradingGuest ? 'Upgrade Guest Account' : 'CBC Manager Portal'}
        </h2>
        <p style={{ margin: 0, color: '#64748b', fontSize: '13.5px' }}>
          {isUpgradingGuest
            ? 'Register an account to keep access to your student profile & exams'
            : 'Sign in or register to create your student profile and access CBC Manager'}
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: '6px',
          background: '#f1f5f9',
          padding: '4px',
          borderRadius: '8px',
          marginBottom: '1.25rem',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setAuthMode('login');
            resetFeedback();
          }}
          style={{
            padding: '8px',
            border: 'none',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: authMode === 'login' ? '#1e3a8a' : 'transparent',
            color: authMode === 'login' ? '#ffffff' : '#475569',
          }}
        >
          Login
        </button>

        <button
          type="button"
          onClick={() => {
            setAuthMode('register');
            resetFeedback();
          }}
          style={{
            padding: '8px',
            border: 'none',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: authMode === 'register' ? '#1e3a8a' : 'transparent',
            color: authMode === 'register' ? '#ffffff' : '#475569',
          }}
        >
          Register
        </button>

        <button
          type="button"
          onClick={() => {
            setAuthMode('otp');
            setOtpSent(false);
            resetFeedback();
          }}
          style={{
            padding: '8px',
            border: 'none',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
            background: authMode === 'otp' ? '#1e3a8a' : 'transparent',
            color: authMode === 'otp' ? '#ffffff' : '#475569',
          }}
        >
          Email OTP
        </button>
      </div>

      {/* Error & Info Alerts */}
      {error && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            padding: '10px 12px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '1rem',
          }}
        >
          {error}
        </div>
      )}

      {infoMessage && (
        <div
          style={{
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1d4ed8',
            padding: '10px 12px',
            borderRadius: '8px',
            fontSize: '13px',
            marginBottom: '1rem',
          }}
        >
          {infoMessage}
        </div>
      )}

      {/* TAB 1: PASSWORD LOGIN FORM */}
      {authMode === 'login' && (
        <form onSubmit={handlePasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '4px',
              padding: '11px',
              background: '#1e3a8a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      )}

      {/* TAB 2: REGISTER NEW STUDENT ACCOUNT FORM */}
      {authMode === 'register' && (
        <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Password (min 6 characters)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password..."
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '4px',
              padding: '11px',
              background: '#059669',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading
              ? 'Creating Account...'
              : isUpgradingGuest
                ? 'Complete Account Upgrade'
                : 'Register & Create Student Profile'}
          </button>
        </form>
      )}

      {/* TAB 3: EMAIL OTP VERIFICATION FORM */}
      {authMode === 'otp' && (
        <form
          onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
          style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
              Registered Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter whitelisted email..."
              disabled={otpSent}
              required
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            />
          </div>

          {otpSent && (
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '4px' }}>
                6-Digit Verification Code
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP..."
                maxLength={6}
                required
                style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box', letterSpacing: '3px', fontWeight: 700 }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '4px',
              padding: '11px',
              background: '#1e3a8a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading
              ? 'Please wait...'
              : otpSent
                ? 'Verify Code & Continue'
                : 'Send Verification Code'}
          </button>
        </form>
      )}

      {/* GUEST / ANONYMOUS ACCESS OPTION (Hidden if already in a Guest session) */}
      {!isUpgradingGuest && (
        <div
          style={{
            marginTop: '1.5rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid #e2e8f0',
            textAlign: 'center',
          }}
        >
          <p style={{ margin: '0 0 10px 0', fontSize: '12.5px', color: '#64748b' }}>
            New applicant without an account?
          </p>
          <button
            type="button"
            onClick={handleAnonymousGuest}
            disabled={guestLoading}
            style={{
              width: '100%',
              padding: '10px',
              background: '#f8fafc',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: guestLoading ? 'not-allowed' : 'pointer',
            }}
          >
            {guestLoading ? 'Starting Guest Session...' : 'Continue as Guest (Create Student Profile)'}
          </button>
        </div>
      )}
    </div>
  );
}