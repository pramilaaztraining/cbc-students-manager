import React, { useState } from 'react';
import './Login.css';
import { apiFetch, parseJsonSafely } from '../utils/api';

export default function Login({ currentUser, onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'otp'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setInfoMessage('');
    if (nextMode !== 'otp') {
      setOtpSent(false);
      setOtpCode('');
    }
  };

  // Standard Email + Password Sign In
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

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

  // New Student Account Registration
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage('Full Name, Email Address, and Password are required.');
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

  // Request or Verify Email OTP
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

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
          throw new Error(data.error || `Failed to send OTP (HTTP ${response.status}).`);
        }

        setOtpSent(true);
        setInfoMessage(data.message || 'A verification OTP has been sent to your email.');
      } else {
        if (!otpCode.trim()) {
          setErrorMessage('Please enter the verification OTP sent to your email.');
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

  // Guest / Anonymous Student Session
  const handleGuestContinue = async () => {
    setErrorMessage('');
    setInfoMessage('');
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
        <h2 className="login-title">CBC Manager Portal</h2>
        <p className="login-subtitle">
          Sign in or register to create your student profile and access CBC Manager
        </p>

        {/* Mode Switcher Tabs */}
        <div className="login-tabs" role="tablist">
          <button
            type="button"
            className={`login-tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={`login-tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
          <button
            type="button"
            className={`login-tab-btn ${mode === 'otp' ? 'active' : ''}`}
            onClick={() => switchMode('otp')}
          >
            Email OTP
          </button>
        </div>

        {errorMessage && (
          <div className="login-alert login-alert-error" role="alert">
            {errorMessage}
          </div>
        )}

        {infoMessage && (
          <div className="login-alert login-alert-info" role="status">
            {infoMessage}
          </div>
        )}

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
              <label htmlFor="reg-password">Password</label>
              <input
                id="reg-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password..."
                autoComplete="new-password"
                required
              />
            </div>

            <button type="submit" className="login-primary-btn" disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Student Account'}
            </button>
          </form>
        )}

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
                disabled={otpSent}
                required
              />
            </div>

            {otpSent && (
              <div className="login-field">
                <label htmlFor="otp-code">Verification OTP</label>
                <input
                  id="otp-code"
                  type="text"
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

        {currentUser && (
          <p className="login-current-note">
            Currently signed in as <strong>{currentUser.email || currentUser.anonymous_id}</strong>
          </p>
        )}
      </div>
    </div>
  );
}