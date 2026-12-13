import {
  enquiryPhoneDigits,
  validateEnquiryEmail,
  validateEnquiryName,
  validateEnquiryPhone,
} from '@/lib/contact-enquiry-validation';

export const CURRENT_YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  'Final Year',
] as const;
export type CurrentYearOption = (typeof CURRENT_YEAR_OPTIONS)[number];

export const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const RESUME_ACCEPT =
  '.pdf,.doc,.docx,image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const FIELD_LIMITS = {
  fullName: 120,
  collegeName: 160,
  degree: 80,
  branch: 80,
  percentageOrCgpa: 40,
  skillsKnown: 500,
} as const;

export type StudentRegistrationPayload = {
  fullName: string;
  mobile: string;
  email: string;
  collegeName: string;
  degree: string;
  branch: string;
  currentYear: CurrentYearOption | '';
  graduationYear: string;
  percentageOrCgpa: string;
  skillsKnown: string;
  resumeFileName?: string;
};

export type RegistrationFieldKey =
  | keyof StudentRegistrationPayload
  | 'resume';

const NAME_CHARS_RE = /^[A-Za-z][A-Za-z .'-]*$/;
const COLLEGE_CHARS_RE = /^[A-Za-z0-9][A-Za-z0-9 .,&'()/-]*$/;
const TEXT_CHARS_RE = /^[A-Za-z0-9][A-Za-z0-9 .,&'()+/-]*$/;

function requiredText(
  value: string,
  label: string,
  min: number,
  max: number,
  pattern: RegExp,
  patternHint: string
): string | null {
  const t = value.trim();
  if (!t) return `${label} is required`;
  if (t.length < min) return `${label} must be at least ${min} characters`;
  if (t.length > max) return `${label} must be ${max} characters or fewer`;
  if (!pattern.test(t)) return patternHint;
  return null;
}

export function validateFullName(value: string): string | null {
  const base = validateEnquiryName(value);
  if (base) return base === 'Name is required' ? 'Full name is required' : base;
  const t = value.trim();
  if (!NAME_CHARS_RE.test(t)) {
    return 'Use letters only (spaces, apostrophes, and hyphens are allowed)';
  }
  if (!t.includes(' ') && t.length < 3) {
    return 'Enter your full name';
  }
  return null;
}

export function validateMobile(value: string): string | null {
  return validateEnquiryPhone(value);
}

export function validateEmail(value: string): string | null {
  return validateEnquiryEmail(value);
}

export function validateCollegeName(value: string): string | null {
  return requiredText(
    value,
    'College name',
    2,
    FIELD_LIMITS.collegeName,
    COLLEGE_CHARS_RE,
    'Enter a valid college / university name'
  );
}

export function validateDegree(value: string): string | null {
  return requiredText(
    value,
    'Degree',
    2,
    FIELD_LIMITS.degree,
    TEXT_CHARS_RE,
    'Enter a valid degree (e.g. B.Tech, Degree, B.Sc)'
  );
}

export function validateBranch(value: string): string | null {
  return requiredText(
    value,
    'Branch / stream',
    2,
    FIELD_LIMITS.branch,
    TEXT_CHARS_RE,
    'Enter a valid branch / stream (e.g. CSE, ECE, IT)'
  );
}

export function validateCurrentYear(value: string): string | null {
  if (!value.trim()) return 'Current year is required';
  if (!CURRENT_YEAR_OPTIONS.includes(value as CurrentYearOption)) {
    return 'Select a valid current year';
  }
  return null;
}

export function validateGraduationYear(value: string): string | null {
  const t = value.trim();
  if (!t) return 'Graduation year is required';
  if (!/^\d{4}$/.test(t)) return 'Enter a 4-digit year (e.g. 2027)';
  return null;
}

export function validatePercentageOrCgpa(value: string): string | null {
  const t = value.trim();
  if (!t) return 'Percentage / CGPA is required';
  if (t.length > FIELD_LIMITS.percentageOrCgpa) {
    return `Keep percentage / CGPA under ${FIELD_LIMITS.percentageOrCgpa} characters`;
  }

  // Allow decimals like 8.25 CGPA or 78.5%
  const cleaned = t
    .replace(/%/gi, '')
    .replace(/cgpa/gi, '')
    .replace(/gpa/gi, '')
    .trim()
    .replace(/,/g, '');

  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return 'Enter a valid number (decimals allowed), e.g. 8.25 or 78.5%';
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return 'Enter a valid percentage (0-100) or CGPA (0-10)';
  }

  // Heuristic: values up to 10 are treated as CGPA; above that as percentage.
  if (num <= 10) {
    if (num < 0 || num > 10) return 'CGPA must be between 0 and 10';
    return null;
  }
  if (num < 0 || num > 100) return 'Percentage must be between 0 and 100';
  return null;
}

export function validateSkillsKnown(value: string): string | null {
  const t = value.trim();
  if (!t) return null;
  if (t.length > FIELD_LIMITS.skillsKnown) {
    return `Skills must be ${FIELD_LIMITS.skillsKnown} characters or fewer`;
  }
  return null;
}

export function validateRegistrationField(
  key: RegistrationFieldKey,
  values: StudentRegistrationPayload,
  resumeFile?: File | null
): string | null {
  switch (key) {
    case 'fullName':
      return validateFullName(values.fullName);
    case 'mobile':
      return validateMobile(values.mobile);
    case 'email':
      return validateEmail(values.email);
    case 'collegeName':
      return validateCollegeName(values.collegeName);
    case 'degree':
      return validateDegree(values.degree);
    case 'branch':
      return validateBranch(values.branch);
    case 'currentYear':
      return validateCurrentYear(values.currentYear);
    case 'graduationYear':
      return validateGraduationYear(values.graduationYear);
    case 'percentageOrCgpa':
      return validatePercentageOrCgpa(values.percentageOrCgpa);
    case 'skillsKnown':
      return validateSkillsKnown(values.skillsKnown);
    case 'resume':
      return resumeFile ? isAllowedResumeFile(resumeFile) : null;
    case 'resumeFileName':
      return null;
    default:
      return null;
  }
}

export function validateStudentRegistration(
  values: StudentRegistrationPayload,
  resumeFile?: File | null
): Record<string, string> {
  const keys: RegistrationFieldKey[] = [
    'fullName',
    'mobile',
    'email',
    'collegeName',
    'degree',
    'branch',
    'currentYear',
    'graduationYear',
    'percentageOrCgpa',
    'skillsKnown',
    'resume',
  ];
  const errors: Record<string, string> = {};
  for (const key of keys) {
    const err = validateRegistrationField(key, values, resumeFile);
    if (err) errors[key] = err;
  }
  return errors;
}

export type RegistrationEmailField = { label: string; value: string };

/** Structured fields for registration emails (no duplicate summary/message dump). */
export function getRegistrationEmailFields(
  payload: StudentRegistrationPayload
): RegistrationEmailField[] {
  return [
    { label: 'Full Name', value: payload.fullName.trim() },
    { label: 'Mobile', value: enquiryPhoneDigits(payload.mobile) },
    { label: 'Email', value: payload.email.trim() },
    { label: 'College', value: payload.collegeName.trim() },
    { label: 'Degree', value: payload.degree.trim() },
    { label: 'Branch / Stream', value: payload.branch.trim() },
    { label: 'Current Year', value: payload.currentYear || '-' },
    { label: 'Graduation Year', value: payload.graduationYear.trim() },
    { label: 'Percentage / CGPA', value: payload.percentageOrCgpa.trim() },
    { label: 'Skills Known', value: payload.skillsKnown.trim() || '-' },
    {
      label: 'Resume',
      value: payload.resumeFileName?.trim() || 'Not uploaded',
    },
  ];
}

export function getRegistrationEmailSubject(
  payload: StudentRegistrationPayload
): string {
  const name = payload.fullName.trim() || 'Student';
  return `ZS Soft Tech Student Registration - ${name}`;
}

export function formatRegistrationMessage(
  payload: StudentRegistrationPayload
): string {
  return getRegistrationEmailFields(payload)
    .map((field) => `${field.label}: ${field.value}`)
    .join('\n');
}

const RESUME_DOC_EXTS = ['.pdf', '.doc', '.docx'] as const;
const RESUME_IMAGE_EXTS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
  '.heic',
  '.heif',
] as const;

export function isAllowedResumeMeta(meta: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  const name = meta.name.toLowerCase();
  const type = (meta.type ?? '').toLowerCase();
  const okExt =
    RESUME_DOC_EXTS.some((ext) => name.endsWith(ext)) ||
    RESUME_IMAGE_EXTS.some((ext) => name.endsWith(ext));
  const okType =
    type.startsWith('image/') ||
    type === 'application/pdf' ||
    type === 'application/msword' ||
    type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  if (!okExt && !okType) {
    return 'Upload a PDF, Word document, or image file';
  }
  if (meta.size <= 0) {
    return 'Resume file is empty. Choose another file.';
  }
  if (meta.size > RESUME_MAX_BYTES) {
    return 'Resume must be 5 MB or smaller';
  }
  return null;
}

export function isAllowedResumeFile(file: File): string | null {
  return isAllowedResumeMeta({
    name: file.name,
    size: file.size,
    type: file.type,
  });
}

/** Keep only digits for mobile input (max 10). */
export function sanitizeMobileInput(value: string): string {
  return enquiryPhoneDigits(value).slice(0, 10);
}

/** Keep only digits for graduation year (max 4). */
export function sanitizeGraduationYearInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 4);
}
