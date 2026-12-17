/**
 * ============================================================================
 * @file StudentPhoneField.jsx
 * @description Student mobile phone input with a compact country dial-code
 *              picker (~5-character width, defaulting to +91), 10–12 digit
 *              country-aware phone limits/validation, and country-aware Pin /
 *              Postal Code validation.
 * ============================================================================
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Country } from 'country-state-city';
import {
  isValidPhoneNumber,
  validatePhoneNumberLength,
  getExampleNumber,
} from 'libphonenumber-js/max';
import examples from 'libphonenumber-js/mobile/examples';
import './StudentPhoneField.css';

// Minimum and maximum allowed national phone digits across countries
export const MIN_PHONE_DIGITS = 10;
export const MAX_PHONE_DIGITS = 12;

// Build sorted country dial-code list with India (+91) pinned first for student admissions
const ALL_DIAL_ENTRIES = Country.getAllCountries()
  .filter((c) => c.phonecode)
  .map((c) => {
    const cleanCode = String(c.phonecode).replace(/^\+/, '').split('-')[0].trim();
    return {
      isoCode: c.isoCode,
      name: c.name,
      dialCode: `+${cleanCode}`,
    };
  })
  .sort((a, b) => {
    if (a.isoCode === 'IN') return -1;
    if (b.isoCode === 'IN') return 1;
    return a.name.localeCompare(b.name);
  });

/**
 * Resolves the active country dial-code entry from the student's selected
 * country name or explicit dial code, falling back to India (+91).
 */
export function resolveDialCodeEntry({ countryName = 'India', dialCode = '' } = {}) {
  const trimmedCode = String(dialCode || '').trim();
  const trimmedCountry = String(countryName || '').trim().toLowerCase();

  if (trimmedCode) {
    const byCodeAndCountry = ALL_DIAL_ENTRIES.find(
      (e) => e.dialCode === trimmedCode && e.name.toLowerCase() === trimmedCountry
    );
    if (byCodeAndCountry) return byCodeAndCountry;

    const byCode = ALL_DIAL_ENTRIES.find((e) => e.dialCode === trimmedCode);
    if (byCode) return byCode;
  }

  if (trimmedCountry) {
    const byCountry = ALL_DIAL_ENTRIES.find(
      (e) => e.name.toLowerCase() === trimmedCountry
    );
    if (byCountry) return byCountry;
  }

  return ALL_DIAL_ENTRIES[0]; // Default: IN | +91
}

/**
 * Computes a sample mobile number and allowed min/max national digit length
 * (clamped to 10–12 digits) for the selected country.
 */
export function getCountryPhoneMeta(isoCode = 'IN') {
  try {
    const exampleObj = getExampleNumber(isoCode, examples);
    const rawExample = exampleObj?.nationalNumber
      ? String(exampleObj.nationalNumber).replace(/\D/g, '')
      : '9876543210';

    let detectedMax = rawExample.length;
    for (let len = Math.max(1, rawExample.length); len <= 15; len += 1) {
      const probe = '9'.repeat(len);
      const status = validatePhoneNumberLength(probe, isoCode);
      if (status === 'TOO_LONG') {
        break;
      }
      detectedMax = len;
    }

    const minDigits = MIN_PHONE_DIGITS;
    const maxDigits = Math.min(
      MAX_PHONE_DIGITS,
      Math.max(minDigits, detectedMax)
    );

    const example =
      rawExample.length >= minDigits
        ? rawExample.slice(0, maxDigits)
        : rawExample.padEnd(minDigits, '8').slice(0, maxDigits);

    return {
      example,
      minDigits,
      maxDigits,
    };
  } catch {
    return {
      example: '9876543210',
      minDigits: MIN_PHONE_DIGITS,
      maxDigits: MAX_PHONE_DIGITS,
    };
  }
}

/**
 * Validates a student's phone number against the selected country code and
 * enforces 10–12 digits. Returns an error message or an empty string when valid.
 */
export function validateCountryPhoneNumber({
  phone = '',
  countryName = 'India',
  dialCode = '+91',
} = {}) {
  const digits = String(phone || '').replace(/\D/g, '');
  const entry = resolveDialCodeEntry({ countryName, dialCode });
  const { example, minDigits, maxDigits } = getCountryPhoneMeta(entry.isoCode);

  if (!digits) {
    return 'Phone Number is required.';
  }

  if (digits.length < minDigits) {
    return `${entry.name} (${entry.dialCode}) phone number must be at least ${minDigits} digits (e.g., ${example}).`;
  }

  if (digits.length > maxDigits) {
    return `${entry.name} (${entry.dialCode}) phone number must be at most ${maxDigits} digits (e.g., ${example}).`;
  }

  if (entry.isoCode === 'IN') {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return `Please enter a valid 10-digit Indian (${entry.dialCode}) mobile number starting with 6–9 (e.g., ${example}).`;
    }
    return '';
  }

  if (!isValidPhoneNumber(digits, entry.isoCode)) {
    return `Please enter a valid ${entry.name} (${entry.dialCode}) phone number (${minDigits}–${maxDigits} digits, e.g., ${example}).`;
  }

  return '';
}

/**
 * Returns Pin / Postal Code validation rules for a country or dial code.
 */
export function getPostalCodeRule({ countryName = 'India', dialCode = '+91' } = {}) {
  const entry = resolveDialCodeEntry({ countryName, dialCode });
  const iso = String(entry.isoCode || 'IN').toUpperCase();

  if (iso === 'IN') {
    return {
      isoCode: iso,
      countryName: entry.name,
      regex: /^[1-9]\d{5}$/,
      maxLength: 6,
      inputMode: 'numeric',
      label: '6-digit Indian Pin Code',
      example: '500001',
    };
  }

  if (iso === 'US' || iso === 'PR') {
    return {
      isoCode: iso,
      countryName: entry.name,
      regex: /^\d{5}(-\d{4})?$/,
      maxLength: 10,
      inputMode: 'text',
      label: '5-digit US ZIP Code',
      example: '10001',
    };
  }

  if (iso === 'GB') {
    return {
      isoCode: iso,
      countryName: entry.name,
      regex: /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i,
      maxLength: 8,
      inputMode: 'text',
      label: 'UK Postcode',
      example: 'SW1A 1AA',
    };
  }

  if (iso === 'CA') {
    return {
      isoCode: iso,
      countryName: entry.name,
      regex: /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i,
      maxLength: 7,
      inputMode: 'text',
      label: 'Canadian Postal Code',
      example: 'K1A 0B1',
    };
  }

  if (iso === 'AU' || iso === 'NZ' || iso === 'PH' || iso === 'ID') {
    return {
      isoCode: iso,
      countryName: entry.name,
      regex: /^\d{4,6}$/,
      maxLength: 6,
      inputMode: 'numeric',
      label: `4 to 6-digit ${entry.name} Postal Code`,
      example: '2000',
    };
  }

  return {
    isoCode: iso,
    countryName: entry.name,
    regex: /^[A-Z0-9\s-]{4,10}$/i,
    maxLength: 10,
    inputMode: 'text',
    label: `${entry.name} (${entry.dialCode}) Pin / Postal Code`,
    example: '10001',
  };
}

/**
 * Validates a Pin / Postal Code against the selected country / dial code.
 * Returns an error message string when invalid, or an empty string when valid.
 */
export function validatePostalCodeByCountry({
  pinCode = '',
  countryName = 'India',
  dialCode = '+91',
  required = true,
} = {}) {
  const trimmed = String(pinCode || '').trim();
  const rule = getPostalCodeRule({ countryName, dialCode });

  if (!trimmed) {
    return required ? 'Pin Code is required.' : '';
  }

  if (!rule.regex.test(trimmed)) {
    return `Enter a valid ${rule.label} (e.g., ${rule.example}).`;
  }

  return '';
}

export default function StudentPhoneField({
  phone = '',
  dialCode = '+91',
  countryName = 'India',
  onPhoneChange,
  onDialCodeChange,
  error = '',
  required = true,
}) {
  // Dial-code popover visibility, filter string, and blur-tracking state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [touched, setTouched] = useState(false);
  const containerRef = useRef(null);

  const activeEntry = useMemo(
    () => resolveDialCodeEntry({ countryName, dialCode }),
    [countryName, dialCode]
  );

  const phoneMeta = useMemo(
    () => getCountryPhoneMeta(activeEntry.isoCode),
    [activeEntry.isoCode]
  );

  // Live validation feedback once interacted with or non-empty
  const liveError = useMemo(() => {
    if (!touched && !phone) return '';
    return validateCountryPhoneNumber({
      phone,
      countryName: activeEntry.name,
      dialCode: activeEntry.dialCode,
    });
  }, [touched, phone, activeEntry]);

  const displayedError = error || liveError;

  // Filter dial-code entries by country name, ISO code, or calling code
  const filteredOptions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ALL_DIAL_ENTRIES;
    return ALL_DIAL_ENTRIES.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.isoCode.toLowerCase().includes(q) ||
        item.dialCode.toLowerCase().includes(q)
    );
  }, [searchTerm]);

  // Close the dial-code dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Sanitize digits and clamp length to the selected country's max digits
  const handleDigitsInput = (e) => {
    setTouched(true);
    const cleaned = e.target.value.replace(/\D/g, '').slice(0, phoneMeta.maxDigits);
    onPhoneChange?.(cleaned);
  };

  // Update dial code and clamp any existing digits to the new country's limit
  const handleSelectDial = (item) => {
    const nextMeta = getCountryPhoneMeta(item.isoCode);
    const trimmedPhone = String(phone || '')
      .replace(/\D/g, '')
      .slice(0, nextMeta.maxDigits);
    if (trimmedPhone) {
      setTouched(true);
    }
    if (onDialCodeChange) {
      onDialCodeChange(item.dialCode);
    }
    if (trimmedPhone !== phone && onPhoneChange) {
      onPhoneChange(trimmedPhone);
    }
    setDropdownOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="sfs-field" ref={containerRef}>
      <label className="sfs-label">
        Phone Number (Mob) {required && <span className="sfs-req">*</span>}
      </label>

      <div className="spf-input-row">
        {/* Compact ~5-char Country Dial-Code Trigger */}
        <button
          type="button"
          onClick={() => setDropdownOpen((prev) => !prev)}
          className={`sfs-input spf-dial-trigger ${displayedError ? 'sfs-input-error' : ''}`}
          title={`${activeEntry.name} (${activeEntry.dialCode})`}
        >
          <span className="spf-dial-code-text">{activeEntry.dialCode}</span>
          <span className="spf-dial-caret">▼</span>
        </button>

        {/* Country Dial-Code Search Popover */}
        {dropdownOpen && (
          <div className="spf-dropdown-menu">
            <div className="spf-dropdown-search-wrap">
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search country or +code..."
                className="sfs-input spf-dropdown-search-input"
              />
            </div>

            <div className="spf-dropdown-list">
              {filteredOptions.length === 0 ? (
                <div className="spf-dropdown-empty">No matching country code</div>
              ) : (
                filteredOptions.map((item) => {
                  const selected =
                    item.isoCode === activeEntry.isoCode &&
                    item.dialCode === activeEntry.dialCode;
                  return (
                    <button
                      key={`${item.isoCode}-${item.dialCode}`}
                      type="button"
                      onClick={() => handleSelectDial(item)}
                      className={`spf-dropdown-option ${selected ? 'selected' : ''}`}
                    >
                      <span>{item.name}</span>
                      <span className="spf-option-code">
                        {item.isoCode} | {item.dialCode}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Student Phone Digit Input (10–12 digits based on selected country code) */}
        <input
          type="tel"
          inputMode="numeric"
          maxLength={phoneMeta.maxDigits}
          value={phone}
          onChange={handleDigitsInput}
          onBlur={() => setTouched(true)}
          placeholder={`e.g., ${phoneMeta.example} (${phoneMeta.minDigits}-${phoneMeta.maxDigits} digits)`}
          className={`sfs-input spf-phone-digits-input ${displayedError ? 'sfs-input-error' : ''}`}
        />
      </div>

      {displayedError && <span className="sfs-error-text">{displayedError}</span>}
    </div>
  );
}