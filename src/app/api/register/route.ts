import { NextResponse } from 'next/server';
import {
  isSmtpConfigured,
  sendStudentRegistrationEmail,
  sendStudentRegistrationViaFormSubmit,
  type ContactMailAttachment,
} from '@/lib/contact-mail';
import {
  isAllowedResumeMeta,
  validateStudentRegistration,
  type CurrentYearOption,
  type StudentRegistrationPayload,
} from '@/lib/student-registration';

export const runtime = 'nodejs';

function stringField(value: FormDataEntryValue | null | unknown): string {
  return typeof value === 'string' ? value : '';
}

function payloadFromFields(fields: Record<string, string>): StudentRegistrationPayload {
  return {
    fullName: fields.fullName ?? '',
    mobile: fields.mobile ?? '',
    email: fields.email ?? '',
    collegeName: fields.collegeName ?? '',
    degree: fields.degree ?? '',
    branch: fields.branch ?? '',
    currentYear: (fields.currentYear ?? '') as CurrentYearOption | '',
    graduationYear: fields.graduationYear ?? '',
    percentageOrCgpa: fields.percentageOrCgpa ?? '',
    skillsKnown: fields.skillsKnown ?? '',
    resumeFileName: fields.resumeFileName || undefined,
  };
}

/**
 * POST /api/register - student registration form delivery (SMTP or FormSubmit).
 * Accepts JSON or multipart/form-data (with optional resume file).
 */
export async function POST(request: Request) {
  const contentType = request.headers.get('content-type') || '';
  let payload: StudentRegistrationPayload;
  let attachment: ContactMailAttachment | null = null;

  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const resume = form.get('resume');
      let resumeFileName: string | undefined;

      if (resume instanceof File && resume.size > 0) {
        const resumeErr = isAllowedResumeMeta({
          name: resume.name,
          size: resume.size,
          type: resume.type,
        });
        if (resumeErr) {
          return NextResponse.json(
            { error: resumeErr, fields: { resume: resumeErr } },
            { status: 400 }
          );
        }
        const buffer = Buffer.from(await resume.arrayBuffer());
        attachment = {
          filename: resume.name,
          content: buffer,
          contentType: resume.type || undefined,
        };
        resumeFileName = resume.name;
      }

      payload = payloadFromFields({
        fullName: stringField(form.get('fullName')),
        mobile: stringField(form.get('mobile')),
        email: stringField(form.get('email')),
        collegeName: stringField(form.get('collegeName')),
        degree: stringField(form.get('degree')),
        branch: stringField(form.get('branch')),
        currentYear: stringField(form.get('currentYear')),
        graduationYear: stringField(form.get('graduationYear')),
        percentageOrCgpa: stringField(form.get('percentageOrCgpa')),
        skillsKnown: stringField(form.get('skillsKnown')),
        resumeFileName: resumeFileName ?? '',
      });
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
      }
      if (!body || typeof body !== 'object') {
        return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
      }
      const b = body as Record<string, unknown>;
      payload = payloadFromFields({
        fullName: stringField(b.fullName),
        mobile: stringField(b.mobile),
        email: stringField(b.email),
        collegeName: stringField(b.collegeName),
        degree: stringField(b.degree),
        branch: stringField(b.branch),
        currentYear: stringField(b.currentYear),
        graduationYear: stringField(b.graduationYear),
        percentageOrCgpa: stringField(b.percentageOrCgpa),
        skillsKnown: stringField(b.skillsKnown),
        resumeFileName: stringField(b.resumeFileName),
      });
    }
  } catch {
    return NextResponse.json(
      { error: 'Could not read registration form data.' },
      { status: 400 }
    );
  }

  const errors = validateStudentRegistration(payload);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json(
      { error: Object.values(errors)[0], fields: errors },
      { status: 400 }
    );
  }

  const registration: StudentRegistrationPayload = {
    ...payload,
    fullName: payload.fullName.trim(),
    email: payload.email.trim(),
    collegeName: payload.collegeName.trim(),
    degree: payload.degree.trim(),
    branch: payload.branch.trim(),
    graduationYear: payload.graduationYear.trim(),
    percentageOrCgpa: payload.percentageOrCgpa.trim(),
    skillsKnown: payload.skillsKnown.trim(),
    resumeFileName: attachment?.filename ?? payload.resumeFileName,
  };
  const mailOptions = attachment ? { attachments: [attachment] } : undefined;

  try {
    if (isSmtpConfigured()) {
      await sendStudentRegistrationEmail(registration, mailOptions);
      return NextResponse.json({ ok: true, via: 'smtp' });
    }
    await sendStudentRegistrationViaFormSubmit(registration, mailOptions);
    return NextResponse.json({ ok: true, via: 'forms' });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Could not send registration.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
