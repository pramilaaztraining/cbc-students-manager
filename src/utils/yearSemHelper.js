/**
 * ============================================================================
 * @file src/utils/yearSemHelper.js
 * @description Canonical Year / Semester Normalization & Deduplication Utility
 *
 * Responsibilities:
 *  - Normalizes Year / Semester labels that arrive from static templates and
 *    dynamic curriculum/assignment records with inconsistent separators
 *    (such as em-dash `—`, en-dash `–`, hyphen `-`, bullet `•`, middle dot `·`,
 *    or pipe `|`).
 *  - Generates a canonical comparison key (`getCanonicalYearSemKey`) so
 *    equivalent labels like `"First Year — First Semester"` and
 *    `"First Year • First Semester"` resolve to the same semester and never
 *    render as duplicate dropdown options.
 *  - Formats option labels consistently (`formatYearSemLabel`) for clean UI
 *    display across curriculum, semester assignments, and exam screens.
 * ============================================================================
 */

/**
 * Converts a Year / Semester string into a separator-insensitive,
 * whitespace-normalized, lowercase key for deduplication and filtering.
 *
 * Examples:
 *  - "First Year — First Semester" -> "first year first semester"
 *  - "First Year • First Semester" -> "first year first semester"
 *
 * @param {string} rawValue - Raw Year / Semester label or filter value.
 * @returns {string} Canonical lookup key.
 */
export function getCanonicalYearSemKey(rawValue) {
  return String(rawValue || '')
    .toLowerCase()
    .replace(/[—–•·|-]/g, ' ') // Unify punctuation/separator variants into spaces
    .replace(/\s+/g, ' ') // Collapse repeated spaces/newlines
    .trim();
}

/**
 * Formats a Year / Semester label using a single consistent visual separator
 * while collapsing stray whitespace around punctuation.
 *
 * @param {string} rawLabel - Raw Year / Semester string.
 * @param {string} [separator=' — '] - Preferred visual separator between parts.
 * @returns {string} Consistently formatted label.
 */
export function formatYearSemLabel(rawLabel, separator = ' — ') {
  return String(rawLabel || '')
    .replace(/\s*[—–•·|-]\s*/g, separator) // Standardize separator style
    .replace(/\s+/g, ' ') // Normalize spacing
    .trim();
}

/**
 * Deduplicates a mixed list of Year / Semester strings or option objects by
 * canonical semester identity while preserving first-seen ordering.
 *
 * @param {Array<string | { value?: string, label?: string }>} rawOptions
 *   Combined static and dynamic Year / Semester options.
 * @param {string} [separator=' — ']
 *   Consistent separator used for rendered option values and labels.
 * @returns {Array<{ value: string, label: string, canonicalKey: string }>}
 *   Deduplicated option descriptors ready for `<select>` rendering.
 */
export function buildUniqueYearSemOptions(rawOptions = [], separator = ' — ') {
  const seenCanonicalKeys = new Set();
  const uniqueOptions = [];

  for (const optionItem of rawOptions) {
    // Support both plain strings and `{ value, label }` option objects
    const rawText =
      typeof optionItem === 'string'
        ? optionItem
        : optionItem?.label ?? optionItem?.value ?? '';

    const displayLabel = formatYearSemLabel(rawText, separator);
    const canonicalKey = getCanonicalYearSemKey(displayLabel);

    // Skip empty entries, default "ALL SEMESTERS" sentinel labels, and duplicates
    if (
      !canonicalKey ||
      canonicalKey === 'all semesters' ||
      seenCanonicalKeys.has(canonicalKey)
    ) {
      continue;
    }

    seenCanonicalKeys.add(canonicalKey);
    uniqueOptions.push({
      value: displayLabel,
      label: displayLabel,
      canonicalKey,
    });
  }

  return uniqueOptions;
}