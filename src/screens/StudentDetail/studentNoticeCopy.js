/**
 * ============================================================================
 * @file src/screens/StudentDetail/studentNoticeCopy.js
 * @description Centralized bilingual (English + Telugu) confirmation, error,
 *              and toast popup copy builders plus auto-dismiss timing constants
 *              for StudentFormScreen and StudentNoticePopup.
 * ============================================================================
 */

import { isBtcCourse } from './StudentFormConstants';

export const AUTO_DISMISS_SUCCESS_MS = 2200;
export const AUTO_DISMISS_ERROR_MS = 4500; // Set to 0 to keep error popups sticky until dismissed
export const POPUP_TICK_MS = 100;

export function buildBilingualErrorCopy(notice) {
  const titleEn = notice?.title || 'Unable to Save Changes';
  const messageEn =
    notice?.message || 'Something went wrong. Please review your details and try again.';

  const lower = `${titleEn} ${messageEn}`.toLowerCase();
  let titleTe = 'మార్పులను సేవ్ చేయడం సాధ్యపడలేదు';
  let messageTe =
    'ఏదో సమస్య ఏర్పడింది. దయచేసి మీ వివరాలను సరిచూసి మళ్లీ ప్రయత్నించండి.';

  if (lower.includes('duplicate') || lower.includes('already exists')) {
    titleTe = 'విద్యార్థి వివరాలు ఇప్పటికే ఉన్నాయి';
    messageTe =
      'ఈ పేరు మరియు ఫోన్ నంబర్‌తో విద్యార్థి ప్రొఫైల్ ఇప్పటికే నమోదై ఉంది.';
  } else if (
    lower.includes('batch') &&
    (lower.includes('closed') || lower.includes('required'))
  ) {
    titleTe = 'బ్యాచ్ సమస్య';
    messageTe =
      'ఎంచుకున్న బ్యాచ్ మూసివేయబడింది లేదా అడ్మిషన్ కోసం సరైన బ్యాచ్ అవసరం.';
  } else if (
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('server')
  ) {
    titleTe = 'సర్వర్ / నెట్‌వర్క్ సమస్య';
    messageTe =
      'సర్వర్‌తో కనెక్ట్ కాలేకపోయాము. దయచేసి ఇంటర్నెట్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.';
  } else if (
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('permission')
  ) {
    titleTe = 'అనుమతి లేదు';
    messageTe = 'ఈ చర్యను పూర్తి చేయడానికి మీకు తగిన అనుమతి లేదు.';
  }

  return { titleEn, titleTe, messageEn, messageTe };
}

export function buildBilingualSuccessCopy(notice) {
  const name = notice?.studentName || 'Student';
  const course = notice?.course || 'Course';
  const source = notice?.source;
  const type = notice?.type;

  if (source === 'grid') {
    if (type === 'rejected') {
      return {
        pillEn: 'APPLICATION REJECTED',
        pillTe: 'దరఖాస్తు తిరస్కరించబడింది',
        titleEn: `${name}'s application has been marked as Rejected.`,
        titleTe: `${name} గారి దరఖాస్తు తిరస్కరించబడినట్లు గుర్తించబడింది.`,
        bodyEn: 'The student directory table below has been updated automatically.',
        bodyTe: 'క్రింది విద్యార్థి జాబితా పట్టిక స్వయంచాలకంగా నవీకరించబడింది.',
      };
    }
    if (type === 'deleted') {
      return {
        pillEn: 'RECORD DELETED',
        pillTe: 'రికార్డ్ తొలగించబడింది',
        titleEn: `${name}'s profile has been deleted.`,
        titleTe: `${name} గారి ప్రొఫైల్ తొలగించబడింది.`,
        bodyEn: 'The student directory table below has been updated automatically.',
        bodyTe: 'క్రింది విద్యార్థి జాబితా పట్టిక స్వయంచాలకంగా నవీకరించబడింది.',
      };
    }
    return {
      pillEn: 'PROFILE UPDATED',
      pillTe: 'ప్రొఫైల్ నవీకరించబడింది',
      titleEn: `Thank you! ${name}'s profile changes have been saved.`,
      titleTe: `ధన్యవాదాలు! ${name} గారి ప్రొఫైల్ మార్పులు సేవ్ చేయబడ్డాయి.`,
      bodyEn: 'The student directory table below has been updated automatically.',
      bodyTe: 'క్రింది విద్యార్థి జాబితా పట్టిక స్వయంచాలకంగా నవీకరించబడింది.',
    };
  }

  if (type === 'updated') {
    return {
      pillEn: 'PROFILE UPDATED',
      pillTe: 'ప్రొఫైల్ నవీకరించబడింది',
      titleEn: `Thank you, ${name}! Your profile changes have been saved.`,
      titleTe: `ధన్యవాదాలు, ${name}! మీ ప్రొఫైల్ మార్పులు సేవ్ చేయబడ్డాయి.`,
      bodyEn:
        'Your profile details are saved in the table below where you can review or update them anytime.',
      bodyTe:
        'మీ ప్రొఫైల్ వివరాలు క్రింది పట్టికలో సేవ్ చేయబడ్డాయి; మీరు ఎప్పుడైనా చూడవచ్చు లేదా నవీకరించవచ్చు.',
    };
  }

  return {
    pillEn: 'APPLICATION SUBMITTED',
    pillTe: 'దరఖాస్తు సమర్పించబడింది',
    titleEn: `Thank you, ${name}! Your ${course} application has been received.`,
    titleTe: `ధన్యవాదాలు, ${name}! మీ ${course} దరఖాస్తు అందింది.`,
    bodyEn: notice?.isGuest
      ? 'Your application is safely saved and visible in My Student Profile below.'
      : 'Your profile details are saved in the table below where you can review or update them anytime.',
    bodyTe: notice?.isGuest
      ? 'మీ దరఖాస్తు సురక్షితంగా సేవ్ చేయబడింది మరియు క్రింది నా విద్యార్థి ప్రొఫైల్‌లో కనిపిస్తుంది.'
      : 'మీ ప్రొఫైల్ వివరాలు క్రింది పట్టికలో సేవ్ చేయబడ్డాయి; మీరు ఎప్పుడైనా చూడవచ్చు లేదా నవీకరించవచ్చు.',
  };
}

export function shouldShowBatchTagInSuccess(notice) {
  return Boolean(isBtcCourse(notice?.course) && notice?.batch);
}