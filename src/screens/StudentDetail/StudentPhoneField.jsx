/**
 * ============================================================================
 * @file StudentPhoneField.jsx
 * @description Searchable country dial-code selector (defaulting to India +91)
 *              + per-country phone number validation using libphonenumber-js.
 * ============================================================================
 */

import React, { useMemo } from 'react';
import { Country } from 'country-state-city';
import { isValidPhoneNumber, AsYouType } from 'libphonenumber-js';
import FilterableSelect from './FilterableSelect';

const ALL_COUNTRIES = Country.getAllCountries();

/**
 * Builds dial-code options formatted for FilterableSelect, with India placed
 * first at the top of the list for instant selection.
 */
export const PHONE_CODE_OPTIONS = ALL_COUNTRIES.filter((c) => c.phonecode)
  .map((c) => {
    const cleanCode = String(c.phonecode).replace(/[^\d+]/g, '').replace(/^\+?/, '+');
    return {
      value: `${c.isoCode}|${cleanCode}`,
      label: `${cleanCode} (${c.name} - ${c.isoCode})`,
      isoCode: c.isoCode,
      countryName: c.name,
      dialCode: cleanCode,
    };
  })
  .sort((a, b) => {
    if (a.isoCode === 'IN') return -1;
    if (b.isoCode === 'IN') return 1;
    return a.countryName.localeCompare(b.countryName);
  });

export const INDIA_DIAL_ENTRY =
  PHONE_CODE_OPTIONS.find((item) => item.isoCode === 'IN') || {
    value: 'IN|+91',
    label: '+91 (India - IN)',
    isoCode: 'IN',
    countryName: 'India',
    dialCode: '+91',
  };

/**
 * Resolves the active dial-code entry, strictly defaulting to India (+91).
 */
export function resolveDialCodeEntry({ countryName = 'India', dialCode = '' }) {
  const cleanCountry = String(countryName || '').trim().toLowerCase();
  const normalizedCode = dialCode
    ? String(dialCode).replace(/[^\d+]/g, '').replace(/^\+?/, '+')
    : '';

  // If both countryName and dialCode are empty, default straight to India (+91)
  if (!cleanCountry && !normalizedCode) {
    return INDIA_DIAL_ENTRY;
  }

  // If country is India and no custom dialCode override is provided, return India (+91)
  if (cleanCountry === 'india' && (!normalizedCode || normalizedCode === '+91')) {
    return INDIA_DIAL_ENTRY;
  }

  if (normalizedCode) {
    const exactMatch = PHONE_CODE_OPTIONS.find(
      (item) =>
        item.dialCode === normalizedCode &&
        item.countryName.toLowerCase() === cleanCountry
    );
    if (exactMatch) return exactMatch;

    const codeMatch = PHONE_CODE_OPTIONS.find((item) => item.dialCode === normalizedCode);
    if (codeMatch) return codeMatch;
  }

  if (cleanCountry) {
    const countryMatch = PHONE_CODE_OPTIONS.find(
      (item) => item.countryName.toLowerCase() === cleanCountry
    );
    if (countryMatch) return countryMatch;
  }

  return INDIA_DIAL_ENTRY;
}

/**
 * Validates a phone number against the selected country's numbering plan.
 * Returns an error message string if invalid, or '' if valid.
 */
export function validateCountryPhoneNumber({ phone, countryName = 'India', dialCode = '' }) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) {
    return 'Phone Number is required.';
  }

  const entry = resolveDialCodeEntry({ countryName, dialCode });
  const isoCode = entry?.isoCode || 'IN';
  const activeDial = entry?.dialCode || '+91';

  try {
    if (isValidPhoneNumber(digits, isoCode)) {
      return '';
    }
  } catch {
    // Fallback below if library encounters an edge input
  }

  return `Enter a valid phone number for ${entry?.countryName || countryName} (${activeDial}).`;
}

/**
 * Formats dial code + local digits into E.164 format (e.g., "+919876543210").
 */
export function formatInternationalPhone({ phone, countryName = 'India', dialCode = '' }) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const entry = resolveDialCodeEntry({ countryName, dialCode });
  const code = entry?.dialCode || '+91';
  return `${code}${digits}`;
}

export default function StudentPhoneField({
  phone,
  dialCode,
  countryName = 'India',
  onPhoneChange,
  onDialCodeChange,
  error = '',
  required = true,
}) {
  const activeEntry = useMemo(
    () => resolveDialCodeEntry({ countryName: countryName || 'India', dialCode }),
    [countryName, dialCode]
  );

  const currentIso = activeEntry?.isoCode || 'IN';

  const formattedPreview = useMemo(() => {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    try {
      const formatter = new AsYouType(currentIso);
      return formatter.input(digits);
    } catch {
      return digits;
    }
  }, [phone, currentIso]);

  const handleDigitsInput = (e) => {
    const cleanedDigits = e.target.value.replace(/\D/g, '').slice(0, 15);
    onPhoneChange(cleanedDigits);
  };

  return (
    <div className="sfs-field">
      <label className="sfs-label">
        Phone Number (Mob) {required && <span className="sfs-req">*</span>}
      </label>

      <div
        className="sfs-phone-input-group"
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
        }}
      >
        <div style={{ width: '205px', flexShrink: 0 }}>
          <FilterableSelect
            options={PHONE_CODE_OPTIONS}
            value={activeEntry?.value || 'IN|+91'}
            onChange={(selectedVal) => {
              const [, nextCode] = String(selectedVal || 'IN|+91').split('|');
              onDialCodeChange(nextCode || '+91');
            }}
            placeholder="+91 (India - IN)"
            searchPlaceholder="Search +91, India, US..."
            hasError={Boolean(error)}
          />
        </div>

        <input
          type="tel"
          name="phone"
          inputMode="numeric"
          autoComplete="off"
          value={formattedPreview}
          onChange={handleDigitsInput}
          placeholder={`Enter ${activeEntry?.countryName || 'India'} phone number...`}
          className={`sfs-input ${error ? 'sfs-input-error' : ''}`}
          style={{ flex: 1 }}
        />
      </div>

      {error && <span className="sfs-error-text">{error}</span>}
    </div>
  );
}