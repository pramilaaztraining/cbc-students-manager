/**
 * ============================================================================
 * @file StudentPhoneField.jsx
 * @description Student mobile phone input with searchable country dial codes
 *              (defaulting to India +91) and automatic country-based digit
 *              length limits and validation powered by libphonenumber-js.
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
 * Automatically determines a sample mobile number and maximum allowed national
 * digit count for the given country using libphonenumber metadata.
 */
export function getCountryPhoneMeta(isoCode = 'IN') {
  try {
    const exampleObj = getExampleNumber(isoCode, examples);
    const exampleNational = exampleObj?.nationalNumber
      ? String(exampleObj.nationalNumber)
      : '9876543210';

    // Probe lengths up to E.164 max (15) to find the true maximum allowed national length
    let maxDigits = exampleNational.length;
    for (let len = exampleNational.length; len <= 15; len += 1) {
      const probe = '9'.repeat(len);
      const status = validatePhoneNumberLength(probe, isoCode);
      if (status === 'TOO_LONG') {
        break;
      }
      maxDigits = len;
    }

    return {
      example: exampleNational,
      maxDigits,
    };
  } catch {
    return {
      example: '9876543210',
      maxDigits: 15,
    };
  }
}

/**
 * Validates a student's phone number against the selected country's numbering rules.
 * Returns an error message string when invalid, or an empty string when valid.
 */
export function validateCountryPhoneNumber({
  phone = '',
  countryName = 'India',
  dialCode = '+91',
} = {}) {
  const digits = String(phone || '').replace(/\D/g, '');
  const entry = resolveDialCodeEntry({ countryName, dialCode });
  const { example } = getCountryPhoneMeta(entry.isoCode);

  if (!digits) {
    return 'Phone Number is required.';
  }

  const lengthStatus = validatePhoneNumberLength(digits, entry.isoCode);

  if (lengthStatus === 'TOO_SHORT') {
    return `${entry.name} (${entry.dialCode}) number is too short (e.g., ${example}).`;
  }

  if (lengthStatus === 'TOO_LONG') {
    return `${entry.name} (${entry.dialCode}) number is too long (e.g., ${example}).`;
  }

  if (lengthStatus === 'INVALID_LENGTH') {
    return `Invalid digit length for ${entry.name} (${entry.dialCode}) (e.g., ${example}).`;
  }

  if (!isValidPhoneNumber(digits, entry.isoCode)) {
    return `Please enter a valid ${entry.name} (${entry.dialCode}) mobile number (e.g., ${example}).`;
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

  // Show live validation feedback once the user interacts with or enters digits
  const liveError = useMemo(() => {
    if (!touched && !phone) return '';
    return validateCountryPhoneNumber({
      phone,
      countryName: activeEntry.name,
      dialCode: activeEntry.dialCode,
    });
  }, [touched, phone, activeEntry]);

  const displayedError = error || liveError;

  // Filter countries by country name, ISO code, or calling code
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

  // Close the country dial-code dropdown when clicking outside the component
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

  // Strip non-digits and cap input at the selected country's maximum digit count
  const handleDigitsInput = (e) => {
    setTouched(true);
    const cleaned = e.target.value.replace(/\D/g, '').slice(0, phoneMeta.maxDigits);
    onPhoneChange(cleaned);
  };

  // Update dial code and trim any excess digits if switching to a shorter-digit country
  const handleSelectDial = (item) => {
    const nextMeta = getCountryPhoneMeta(item.isoCode);
    const trimmedPhone = String(phone || '').replace(/\D/g, '').slice(0, nextMeta.maxDigits);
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
        {/* Searchable Country Dial-Code Trigger */}
        <button
          type="button"
          onClick={() => setDropdownOpen((prev) => !prev)}
          className={`sfs-input spf-dial-trigger ${displayedError ? 'sfs-input-error' : ''}`}
          title={`${activeEntry.name} (${activeEntry.dialCode})`}
        >
          <span>
            {activeEntry.isoCode} | {activeEntry.dialCode}
          </span>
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

        {/* Student Phone Digit Input */}
        <input
          type="tel"
          inputMode="numeric"
          maxLength={phoneMeta.maxDigits}
          value={phone}
          onChange={handleDigitsInput}
          onBlur={() => setTouched(true)}
          placeholder={`e.g., ${phoneMeta.example} (${phoneMeta.maxDigits} digits)`}
          className={`sfs-input ${displayedError ? 'sfs-input-error' : ''}`}
        />
      </div>

      {displayedError && <span className="sfs-error-text">{displayedError}</span>}
    </div>
  );
}
