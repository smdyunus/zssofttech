import {
  DEFAULT_FORMSUBMIT_INBOX,
  getContactEnquirySubjectPrefix,
} from '@/lib/contact-defaults';
import { enquiryCourseTitleFromSlug } from '@/lib/contact-enquiry-validation';
import {
  formatRegistrationMessage,
  getRegistrationEmailFields,
  getRegistrationEmailSubject,
  type StudentRegistrationPayload,
} from '@/lib/student-registration';

/**
 * Who receives enquiry emails (SMTP `to:`).
 * Set `CONTACT_RECIPIENT_EMAIL` in Vercel (comma-separated for multiple). If unset, defaults to
 * `CONTACT_SMTP_USER` so the inbox matches the sending account.
 */
function getContactRecipientEmails(fallbackSmtpUser: string): string[] {
  const raw = stripSurroundingQuotes(process.env.CONTACT_RECIPIENT_EMAIL);
  if (raw) {
    const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (list.length > 0) return list;
  }
  return [fallbackSmtpUser];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function courseLabelFromSlug(slug: string): string {
  return enquiryCourseTitleFromSlug(slug);
}

export type ContactPayload = {
  name: string;
  phone: string;
  email: string;
  courseSlug: string;
  message: string;
};

export type ContactMailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type ContactMailOptions = {
  attachments?: ContactMailAttachment[];
};

/** Avoid `.env` mistakes like CONTACT_SMTP_PASS="xxxx" keeping literal quotes in the value. */
function stripSurroundingQuotes(raw: string | undefined): string {
  const t = (raw ?? '').trim();
  if (t.length >= 2) {
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1).trim();
    }
  }
  return t;
}

/** Gmail app passwords are 16 chars; Google often shows them with spaces - spaces are stripped for SMTP. */
function normalizeSmtpPassword(raw: string | undefined): string {
  const t = stripSurroundingQuotes(raw);
  if (!t) return '';
  return t.replace(/\s+/g, '');
}

/** Template / example values should not count as real SMTP (avoids 535 when placeholder left in .env.local). */
function isPlaceholderSmtpPassword(pass: string): boolean {
  const p = pass.toLowerCase();
  return (
    /^REPLACE_WITH/i.test(pass) ||
    p === 'your-16-char-app-password' ||
    p.includes('paste_your') ||
    p.includes('changeme')
  );
}

function smtpUserFromEnv(): string {
  return stripSurroundingQuotes(process.env.CONTACT_SMTP_USER);
}

function smtpPasswordFromEnv(): string {
  return normalizeSmtpPassword(process.env.CONTACT_SMTP_PASS);
}

export function isSmtpConfigured(): boolean {
  const pass = smtpPasswordFromEnv();
  return Boolean(smtpUserFromEnv() && pass && !isPlaceholderSmtpPassword(pass));
}

export async function sendContactEnquiryEmail(
  payload: ContactPayload,
  options?: ContactMailOptions
): Promise<void> {
  const user = smtpUserFromEnv();
  const pass = smtpPasswordFromEnv();
  if (!user || !pass || isPlaceholderSmtpPassword(pass)) {
    throw new Error('Email is not configured (missing CONTACT_SMTP_USER / CONTACT_SMTP_PASS).');
  }

  const host = process.env.CONTACT_SMTP_HOST?.trim() || 'smtp.gmail.com';
  const portRaw = process.env.CONTACT_SMTP_PORT?.trim();
  const portNum = portRaw ? Number(portRaw) : NaN;
  const port =
    Number.isFinite(portNum) && portNum > 0 && portNum <= 65535
      ? portNum
      : 465;
  const secure =
    process.env.CONTACT_SMTP_SECURE === 'true'
      ? true
      : process.env.CONTACT_SMTP_SECURE === 'false'
        ? false
        : port === 465;

  const from =
    stripSurroundingQuotes(process.env.CONTACT_FROM) ||
    `ZS Soft Tech Website <${user}>`;

  const courseTitle = courseLabelFromSlug(payload.courseSlug);
  const subjectPrefix = getContactEnquirySubjectPrefix();
  const subject = `${subjectPrefix} - ${courseTitle}`;
  const attachments = options?.attachments ?? [];

  const safeName = escapeHtml(payload.name);
  const safePhone = escapeHtml(payload.phone);
  const safeEmail = escapeHtml(payload.email || '-');
  const safeCourse = escapeHtml(courseTitle);
  const safeMessage = escapeHtml(payload.message || '-').replace(/\n/g, '<br/>');
  const attachmentNote =
    attachments.length > 0
      ? `\nAttachments: ${attachments.map((a) => a.filename).join(', ')}`
      : '';

  const text = [
    subjectPrefix,
    '',
    `Name: ${payload.name}`,
    `Phone: ${payload.phone}`,
    `Email: ${payload.email || '-'}`,
    `Course: ${courseTitle}`,
    '',
    'Message:',
    payload.message || '-',
    attachmentNote,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;line-height:1.5;color:#111">
  <h2 style="margin:0 0 12px">${escapeHtml(subjectPrefix)}</h2>
  <table style="border-collapse:collapse;font-size:14px">
    <tr><td style="padding:4px 12px 4px 0;color:#666">Name</td><td><strong>${safeName}</strong></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#666">Phone</td><td><strong>${safePhone}</strong></td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#666">Email</td><td>${safeEmail}</td></tr>
    <tr><td style="padding:4px 12px 4px 0;color:#666">Course</td><td>${safeCourse}</td></tr>
  </table>
  <p style="margin:16px 0 4px;color:#666;font-size:13px">Message</p>
  <div style="border-left:3px solid #3b82f6;padding:8px 12px;background:#f8fafc">${safeMessage}</div>
  ${
    attachments.length > 0
      ? `<p style="margin:16px 0 0;font-size:13px;color:#666">Attached: ${attachments
          .map((a) => escapeHtml(a.filename))
          .join(', ')}</p>`
      : ''
  }
</body></html>`;

  const { default: nodemailer } = await import('nodemailer');
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: getContactRecipientEmails(user).join(', '),
    replyTo: payload.email.trim() || undefined,
    subject,
    text,
    html,
    attachments: attachments.map((a) => ({
      filename: a.filename,
      content: a.content,
      contentType: a.contentType,
    })),
  });
}

/** FormSubmit inbox: server prefers CONTACT_*; aligns with client NEXT_PUBLIC_FORMSUBMIT_EMAIL when set. */
function getFormSubmitInbox(): string {
  return (
    process.env.CONTACT_FORMSUBMIT_EMAIL?.trim() ||
    process.env.NEXT_PUBLIC_FORMSUBMIT_EMAIL?.trim() ||
    DEFAULT_FORMSUBMIT_INBOX
  );
}

/**
 * When SMTP env vars are not set, deliver via FormSubmit (no app password needed).
 * Inbox must be activated once at https://formsubmit.co
 * Set CONTACT_FORMSUBMIT_EMAIL or NEXT_PUBLIC_FORMSUBMIT_EMAIL (see contact-defaults.ts).
 */
export async function sendContactViaFormSubmit(
  payload: ContactPayload,
  options?: ContactMailOptions
): Promise<void> {
  const inbox = getFormSubmitInbox();
  const courseTitle = courseLabelFromSlug(payload.courseSlug);
  const subjectPrefix = getContactEnquirySubjectPrefix();
  const url = `https://formsubmit.co/ajax/${encodeURIComponent(inbox)}`;
  const attachments = options?.attachments ?? [];
  const em = payload.email.trim();

  let res: Response;
  if (attachments.length > 0) {
    const form = new FormData();
    form.append('name', payload.name);
    form.append('phone', payload.phone);
    form.append('email', payload.email || '-');
    form.append('course', courseTitle);
    form.append('message', payload.message || '-');
    form.append('_subject', `${subjectPrefix} - ${courseTitle}`);
    form.append('_captcha', 'false');
    if (em) {
      form.append('_replyto', em);
      form.append('_cc', em);
    }
    for (const attachment of attachments) {
      const bytes = new Uint8Array(attachment.content);
      form.append(
        'attachment',
        new Blob([bytes], {
          type: attachment.contentType || 'application/octet-stream',
        }),
        attachment.filename
      );
    }
    res = await fetch(url, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: form,
    });
  } else {
    const body: Record<string, string> = {
      name: payload.name,
      phone: payload.phone,
      email: payload.email || '-',
      course: courseTitle,
      message: payload.message || '-',
      _subject: `${subjectPrefix} - ${courseTitle}`,
      _captcha: 'false',
    };
    if (em) {
      body._replyto = em;
      body._cc = em;
    }

    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
  }

  const raw = await res.text();
  let parsed: { success?: string; message?: string } = {};
  try {
    parsed = JSON.parse(raw) as { success?: string; message?: string };
  } catch {
    /* FormSubmit may return plain text */
  }

  if (!res.ok) {
    throw new Error(
      parsed.message || `FormSubmit request failed (${res.status})`
    );
  }
  if (parsed.success === 'false') {
    throw new Error(parsed.message || 'FormSubmit rejected the submission');
  }
}

function buildSmtpTransportConfig() {
  const user = smtpUserFromEnv();
  const pass = smtpPasswordFromEnv();
  if (!user || !pass || isPlaceholderSmtpPassword(pass)) {
    throw new Error(
      'Email is not configured (missing CONTACT_SMTP_USER / CONTACT_SMTP_PASS).'
    );
  }

  const host = process.env.CONTACT_SMTP_HOST?.trim() || 'smtp.gmail.com';
  const portRaw = process.env.CONTACT_SMTP_PORT?.trim();
  const portNum = portRaw ? Number(portRaw) : NaN;
  const port =
    Number.isFinite(portNum) && portNum > 0 && portNum <= 65535
      ? portNum
      : 465;
  const secure =
    process.env.CONTACT_SMTP_SECURE === 'true'
      ? true
      : process.env.CONTACT_SMTP_SECURE === 'false'
        ? false
        : port === 465;

  const from =
    stripSurroundingQuotes(process.env.CONTACT_FROM) ||
    `ZS Soft Tech Website <${user}>`;

  return { user, pass, host, port, secure, from };
}

/** Dedicated student-registration email: one clean field table, no duplicate message dump. */
export async function sendStudentRegistrationEmail(
  payload: StudentRegistrationPayload,
  options?: ContactMailOptions
): Promise<void> {
  const { user, pass, host, port, secure, from } = buildSmtpTransportConfig();
  const fields = getRegistrationEmailFields(payload);
  const subject = getRegistrationEmailSubject(payload);
  const attachments = options?.attachments ?? [];
  const resumeNote =
    attachments.length > 0
      ? attachments.map((a) => a.filename).join(', ')
      : payload.resumeFileName?.trim() || 'Not uploaded';

  const text = [
    'ZS Soft Tech - Student Registration',
    '',
    ...fields.map((field) => `${field.label}: ${field.value}`),
    attachments.length > 0 ? `Attached file: ${resumeNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const rowsHtml = fields
    .map(
      (field) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #eef2f7;color:#64748b;width:160px;vertical-align:top">${escapeHtml(field.label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eef2f7;color:#0f172a;font-weight:600">${escapeHtml(field.value)}</td>
        </tr>`
    )
    .join('');

  const html = `
<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;color:#0f172a">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
    <div style="padding:20px 24px;background:linear-gradient(135deg,#0f172a,#1e3a5f);color:#fff">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#fdba74">Student Registration</p>
      <h2 style="margin:0;font-size:22px;line-height:1.3">${escapeHtml(payload.fullName.trim())}</h2>
      <p style="margin:8px 0 0;font-size:14px;color:#cbd5e1">${escapeHtml(payload.email.trim())} · ${escapeHtml(enquiryPhoneDigitsSafe(payload.mobile))}</p>
    </div>
    <div style="padding:8px 12px 20px">
      <table style="width:100%;border-collapse:collapse;font-size:14px">${rowsHtml}</table>
      ${
        attachments.length > 0
          ? `<p style="margin:16px 12px 0;font-size:13px;color:#64748b">Resume attached: <strong style="color:#0f172a">${escapeHtml(resumeNote)}</strong></p>`
          : `<p style="margin:16px 12px 0;font-size:13px;color:#64748b">Resume: Not uploaded</p>`
      }
    </div>
  </div>
</body></html>`;

  const { default: nodemailer } = await import('nodemailer');
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: getContactRecipientEmails(user).join(', '),
    replyTo: payload.email.trim() || undefined,
    subject,
    text,
    html,
    attachments: attachments.map((a) => ({
      filename: a.filename,
      content: a.content,
      contentType: a.contentType,
    })),
  });
}

function enquiryPhoneDigitsSafe(mobile: string): string {
  return mobile.replace(/\D/g, '');
}

/** FormSubmit path for registration: send labeled fields (not a nested message dump). */
export async function sendStudentRegistrationViaFormSubmit(
  payload: StudentRegistrationPayload,
  options?: ContactMailOptions
): Promise<void> {
  const inbox = getFormSubmitInbox();
  const url = `https://formsubmit.co/ajax/${encodeURIComponent(inbox)}`;
  const subject = getRegistrationEmailSubject(payload);
  const fields = getRegistrationEmailFields(payload);
  const attachments = options?.attachments ?? [];
  const em = payload.email.trim();

  const form = new FormData();
  form.append('_subject', subject);
  form.append('_captcha', 'false');
  form.append('_template', 'table');
  if (em) {
    form.append('_replyto', em);
    form.append('_cc', em);
  }
  for (const field of fields) {
    form.append(field.label, field.value);
  }
  // Keep a compact plain fallback for clients that only show "message"
  form.append('Summary', formatRegistrationMessage(payload));

  for (const attachment of attachments) {
    const bytes = new Uint8Array(attachment.content);
    form.append(
      'attachment',
      new Blob([bytes], {
        type: attachment.contentType || 'application/octet-stream',
      }),
      attachment.filename
    );
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    body: form,
  });

  const raw = await res.text();
  let parsed: { success?: string; message?: string } = {};
  try {
    parsed = JSON.parse(raw) as { success?: string; message?: string };
  } catch {
    /* ignore */
  }

  if (!res.ok) {
    throw new Error(
      parsed.message || `FormSubmit request failed (${res.status})`
    );
  }
  if (parsed.success === 'false') {
    throw new Error(parsed.message || 'FormSubmit rejected the submission');
  }
}
