import React, { useState } from 'react';
import './DonateScreen.css';
import { heroBannerImage, ProfStefenSureshPhonepeQr } from '../../assets/images';

const DONATION_CONFIG = {
  razorpayUrl: 'https://razorpay.com/',
  bankPortalUrl: 'https://www.onlinesbi.sbi/sbicollect/',
  upiId: 'cbc4abc@sbi',
  upiQrImage: ProfStefenSureshPhonepeQr,
  upiPayeeName: 'BOLLE SURESH BABU',
  financeEmail: 'stephensureshbabu01@gmail.com',
  bankDetails: {
    accountName: 'B Suresh Babu',
    accountNumber: '32055012211',
    ifscCode: 'SBIN0002765',
    bankAndBranch: 'State Bank of India, Nandyal Bazar',
    bankAddressLines: [
      'State Bank of India',
      'Nandyal Bazar Branch',
      'Nandyal, Andhra Pradesh, India',
    ],
    ddFavourOf: 'Christ Bible College (CBC), Bangalore',
  },
};

export default function DonateScreen() {
  const [copiedField, setCopiedField] = useState('');

  const handleCopy = (label, value) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 2200);
  };

  return (
    <div className="donate-screen-wrapper">
      {/* Section 1: Hero Banner */}
      <section
        className="donate-hero-banner"
        style={{
          '--donate-hero-bg': `url(${heroBannerImage})`,
        }}
        aria-label="Give to Christ Bible College"
      >
        <div className="donate-hero-content">
          <h1 className="donate-hero-title">
            Give to <span className="donate-hero-highlight">CBC</span>
          </h1>
          <p className="donate-hero-subtitle">
            Partner in Theological Education &amp; Kingdom Impact
          </p>
          <p className="donate-hero-description">
            Your generosity enables Christ Bible College (CBC), Bangalore to equip leaders, strengthen the
            Church, and support free Bible training across communities. Every contribution—big
            or small—helps shape lives for God&apos;s mission.
          </p>
        </div>
      </section>

      {/* Section 2: Ways to Give */}
      <section className="ways-to-give-section" aria-label="Ways to Give">
        <div className="ways-to-give-header">
          <h2>Ways to Give</h2>
          <span className="ways-to-give-underline" aria-hidden="true" />
        </div>

        <div className="ways-to-give-grid">
          {/* Column 01: Online Payments */}
          <article className="give-method-card">
            <div className="give-method-top">
              <span className="give-step-number">01</span>
              <h3 className="give-method-title">Online Payments</h3>
              <span className="give-method-tag">RECOMMENDED &amp; SECURE</span>
              <p className="give-method-desc">
                Fast and convenient via net banking, debit/credit cards, and payment gateways.
              </p>
            </div>

            <div className="give-method-actions">
              <a
                href={DONATION_CONFIG.razorpayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="give-btn-primary"
              >
                <span className="give-btn-main">Pay Now</span>
                <span className="give-btn-sub">Secured Online Gateway</span>
              </a>

              <a
                href={DONATION_CONFIG.bankPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="give-btn-outline"
              >
                ONLINE PAYMENT PORTAL
              </a>
            </div>
          </article>

          {/* Column 02: UPI Transfer */}
          <article className="give-method-card give-method-card--center">
            <div className="give-method-top">
              <span className="give-step-number">02</span>
              <h3 className="give-method-title">UPI Transfer</h3>
              <span className="give-method-tag">PHONEPE / QUICK INDIA PAYMENTS</span>
            </div>

            <div className="give-upi-qr-box">
              {DONATION_CONFIG.upiQrImage ? (
                <a
                  href={DONATION_CONFIG.upiQrImage}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Click to view full-size PhonePe QR Scanner"
                  className="give-upi-qr-link"
                >
                  <img
                    src={DONATION_CONFIG.upiQrImage}
                    alt={`PhonePe UPI QR Scanner - ${DONATION_CONFIG.upiPayeeName}`}
                    className="give-upi-qr-img"
                  />
                </a>
              ) : (
                <div className="give-upi-qr-placeholder" aria-label="UPI QR Code">
                  <svg viewBox="0 0 120 120" width="128" height="128" fill="#0f172a">
                    <rect x="10" y="10" width="32" height="32" fill="none" stroke="#0f172a" strokeWidth="6" />
                    <rect x="18" y="18" width="16" height="16" />
                    <rect x="78" y="10" width="32" height="32" fill="none" stroke="#0f172a" strokeWidth="6" />
                    <rect x="86" y="18" width="16" height="16" />
                    <rect x="10" y="78" width="32" height="32" fill="none" stroke="#0f172a" strokeWidth="6" />
                    <rect x="18" y="86" width="16" height="16" />
                  </svg>
                </div>
              )}

              <span className="give-upi-caption">
                Scan using <strong>PhonePe</strong> or any UPI App
              </span>

              {DONATION_CONFIG.upiQrImage && (
                <a
                  href={DONATION_CONFIG.upiQrImage}
                  download="CBC-PhonePe-QR-Scanner.jpg"
                  className="give-qr-download-btn"
                >
                  ⬇ Download QR Scanner
                </a>
              )}
            </div>

            <div className="give-upi-id-box">
              <span className="give-upi-label">UPI ID</span>
              <div className="give-upi-id-row">
                <strong className="give-upi-value">{DONATION_CONFIG.upiId}</strong>
                <button
                  type="button"
                  className="give-copy-chip"
                  onClick={() => handleCopy('upi', DONATION_CONFIG.upiId)}
                  title="Copy UPI ID"
                >
                  {copiedField === 'upi' ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </article>

          {/* Column 03: International */}
          <article className="give-method-card">
            <div className="give-method-top">
              <span className="give-step-number">03</span>
              <h3 className="give-method-title">International</h3>
              <span className="give-method-tag">OUTSIDE INDIA</span>
              <p className="give-method-desc">
                For donations from outside India, our finance and administrative team will guide
                you through the transfer process.
              </p>
            </div>

            <div className="give-method-actions">
              <a
                href={`mailto:${DONATION_CONFIG.financeEmail}?subject=International%20Contribution%20to%20Christ%20Bible%20College`}
                className="give-btn-primary give-btn-email"
              >
                ✉️ {DONATION_CONFIG.financeEmail.toUpperCase()}
              </a>
            </div>
          </article>
        </div>
      </section>

      {/* Section 3: Bank Transfer (India Only) */}
      <section className="bank-transfer-card" aria-label="Bank Transfer Details">
        <div className="bank-transfer-left">
          <h2 className="bank-transfer-heading">Bank Transfer</h2>
          <p className="bank-transfer-sub">(India Only)</p>
          <p className="bank-transfer-intro">
            For direct transfers from Indian bank accounts, please use the following details:
          </p>

          <div className="bank-details-table">
            <div className="bank-detail-row">
              <span className="bank-detail-label">ACCOUNT NAME</span>
              <span className="bank-detail-val">{DONATION_CONFIG.bankDetails.accountName}</span>
            </div>

            <div className="bank-detail-row">
              <span className="bank-detail-label">ACCOUNT NUMBER</span>
              <div className="bank-detail-val-group">
                <span className="bank-detail-val bank-detail-val--gold">
                  {DONATION_CONFIG.bankDetails.accountNumber}
                </span>
                <button
                  type="button"
                  className="bank-copy-btn"
                  onClick={() =>
                    handleCopy('account', DONATION_CONFIG.bankDetails.accountNumber)
                  }
                >
                  {copiedField === 'account' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="bank-detail-row">
              <span className="bank-detail-label">IFSC CODE</span>
              <div className="bank-detail-val-group">
                <span className="bank-detail-val">
                  {DONATION_CONFIG.bankDetails.ifscCode}
                </span>
                <button
                  type="button"
                  className="bank-copy-btn"
                  onClick={() => handleCopy('ifsc', DONATION_CONFIG.bankDetails.ifscCode)}
                >
                  {copiedField === 'ifsc' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="bank-detail-row">
              <span className="bank-detail-label">BANK &amp; BRANCH</span>
              <span className="bank-detail-val">
                {DONATION_CONFIG.bankDetails.bankAndBranch}
              </span>
            </div>
          </div>
        </div>

        <div className="bank-transfer-right">
          <div className="bank-address-box">
            <div className="bank-box-section">
              <h3 className="bank-box-heading bank-box-heading--blue">BANK ADDRESS</h3>
              {DONATION_CONFIG.bankDetails.bankAddressLines.map((line) => (
                <p key={line} className="bank-box-text">
                  {line}
                </p>
              ))}
            </div>

            <div className="bank-box-section">
              <h3 className="bank-box-heading bank-box-heading--coral">DEMAND DRAFT</h3>
              <p className="bank-box-text">Please make DD in favour of:</p>
              <p className="bank-box-text bank-box-text--bold">
                {DONATION_CONFIG.bankDetails.ddFavourOf}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}