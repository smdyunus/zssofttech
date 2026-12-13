'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Loader2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { instituteInfo } from '@/lib/data/institute';
import {
  CURRENT_YEAR_OPTIONS,
  FIELD_LIMITS,
  RESUME_ACCEPT,
  isAllowedResumeFile,
  sanitizeGraduationYearInput,
  sanitizeMobileInput,
  validateRegistrationField,
  validateStudentRegistration,
  type CurrentYearOption,
  type RegistrationFieldKey,
  type StudentRegistrationPayload,
} from '@/lib/student-registration';

const initialForm: StudentRegistrationPayload = {
  fullName: '',
  mobile: '',
  email: '',
  collegeName: '',
  degree: '',
  branch: '',
  currentYear: 'Final Year',
  graduationYear: '',
  percentageOrCgpa: '',
  skillsKnown: '',
  resumeFileName: undefined,
};

const FIELD_ORDER: RegistrationFieldKey[] = [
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

const fieldClass = (hasError: boolean) =>
  `w-full rounded-xl border bg-slate-50/80 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-orange-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 ${
    hasError ? 'border-red-400' : 'border-slate-200'
  }`;

export default function RegisterPageClient() {
  const [form, setForm] = useState<StudentRegistrationPayload>(initialForm);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const formTopRef = useRef<HTMLDivElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Partial<Record<RegistrationFieldKey, HTMLElement | null>>>(
    {}
  );

  useEffect(() => {
    if (!submitted) return;
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [submitted]);

  const whatsappHref = `https://wa.me/${instituteInfo.contact.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
    'Hi ZS Soft Tech! I just submitted the student registration form.'
  )}`;

  const setFieldError = (key: RegistrationFieldKey, message: string | null) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  };

  const validateField = (
    key: RegistrationFieldKey,
    nextForm: StudentRegistrationPayload = form,
    nextResume: File | null = resumeFile
  ) => {
    const message = validateRegistrationField(key, nextForm, nextResume);
    setFieldError(key, message);
    return message;
  };

  const updateField = <K extends keyof StudentRegistrationPayload>(
    key: K,
    value: StudentRegistrationPayload[K]
  ) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (touched[key as string] || errors[key as string]) {
        const message = validateRegistrationField(
          key as RegistrationFieldKey,
          next,
          resumeFile
        );
        setFieldError(key as RegistrationFieldKey, message);
      }
      return next;
    });
    if (submitError) setSubmitError(null);
  };

  const handleBlur = (key: RegistrationFieldKey) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    validateField(key);
  };

  const handleResumeChange = (file: File | null) => {
    setTouched((prev) => ({ ...prev, resume: true }));
    if (!file) {
      setResumeFile(null);
      setForm((prev) => ({ ...prev, resumeFileName: undefined }));
      setFieldError('resume', null);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      return;
    }
    const resumeErr = isAllowedResumeFile(file);
    if (resumeErr) {
      setResumeFile(null);
      setForm((prev) => ({ ...prev, resumeFileName: undefined }));
      setFieldError('resume', resumeErr);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      return;
    }
    setResumeFile(file);
    setForm((prev) => ({ ...prev, resumeFileName: file.name }));
    setFieldError('resume', null);
  };

  const scrollToFirstError = (nextErrors: Record<string, string>) => {
    const firstKey = FIELD_ORDER.find((key) => nextErrors[key]);
    if (!firstKey) {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const el = fieldRefs.current[firstKey];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if ('focus' in el && typeof el.focus === 'function') {
        window.setTimeout(() => el.focus(), 250);
      }
      return;
    }
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload: StudentRegistrationPayload = {
      ...form,
      resumeFileName: resumeFile?.name,
    };
    const nextErrors = validateStudentRegistration(payload, resumeFile);
    setErrors(nextErrors);
    setTouched(
      FIELD_ORDER.reduce<Record<string, boolean>>((acc, key) => {
        acc[key] = true;
        return acc;
      }, {})
    );

    if (Object.keys(nextErrors).length > 0) {
      scrollToFirstError(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const body = new FormData();
      body.append('fullName', payload.fullName.trim());
      body.append('mobile', sanitizeMobileInput(payload.mobile));
      body.append('email', payload.email.trim());
      body.append('collegeName', payload.collegeName.trim());
      body.append('degree', payload.degree.trim());
      body.append('branch', payload.branch.trim());
      body.append('currentYear', payload.currentYear);
      body.append('graduationYear', payload.graduationYear.trim());
      body.append('percentageOrCgpa', payload.percentageOrCgpa.trim());
      body.append('skillsKnown', payload.skillsKnown.trim());
      if (resumeFile) {
        body.append('resume', resumeFile, resumeFile.name);
      }

      const res = await fetch('/api/register', {
        method: 'POST',
        body,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
      };
      if (!res.ok) {
        if (data.fields) {
          setErrors(data.fields);
          scrollToFirstError(data.fields);
        } else {
          formTopRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
        setSubmitError(
          data.error || 'Could not submit registration. Please try again.'
        );
        return;
      }
      setSubmitted(true);
      setForm(initialForm);
      setResumeFile(null);
      setErrors({});
      setTouched({});
      if (resumeInputRef.current) resumeInputRef.current.value = '';
    } catch {
      setSubmitError(
        'Network error. Please check your connection or WhatsApp us directly.'
      );
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setSubmitting(false);
    }
  };

  const showError = (key: RegistrationFieldKey) =>
    Boolean(errors[key] && (touched[key] || submitting || Object.keys(touched).length > 0));

  return (
    <section className="relative min-h-[calc(100vh-5.5rem)] overflow-hidden bg-slate-50">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(232,93,4,0.07),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(30,58,95,0.08),transparent_50%)]" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.08)]"
        >
          <div
            ref={formTopRef}
            className="scroll-mt-24 border-b border-slate-100 bg-[linear-gradient(145deg,#0f172a_0%,#1e3a5f_55%,#1e293b_100%)] px-6 py-8 text-white sm:px-8"
          >
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-300/90">
              Register now
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                  Student registration
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Share your academic details with {instituteInfo.name}. Our
                  team will review your profile and guide you on courses,
                  internships, and career support.
                </p>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-primary shadow-md shadow-orange-500/20">
                <UserPlus className="h-6 w-6 text-white" />
              </div>
            </div>
          </div>

          <div className="px-6 py-8 sm:px-8 sm:py-10">
            {submitted ? (
              <div
                role="status"
                aria-live="polite"
                className="mx-auto max-w-xl rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8"
              >
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900">
                  Registration received
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Thank you. Our team will contact you soon on your mobile or
                  email. For faster help, message us on WhatsApp.
                </p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <a href={whatsappHref} className="btn-premium px-5 py-3 text-sm">
                    WhatsApp us
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Submit another form
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-8" noValidate>
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-slate-500" />
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Personal details
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="fullName"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.fullName = el;
                        }}
                        id="fullName"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        maxLength={FIELD_LIMITS.fullName}
                        value={form.fullName}
                        onChange={(e) => updateField('fullName', e.target.value)}
                        onBlur={() => handleBlur('fullName')}
                        className={fieldClass(showError('fullName'))}
                        placeholder="Enter your full name"
                        aria-invalid={showError('fullName')}
                        aria-describedby={
                          showError('fullName') ? 'fullName-error' : undefined
                        }
                      />
                      {showError('fullName') && (
                        <p id="fullName-error" className="mt-1 text-xs text-red-500">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="mobile"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Mobile Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.mobile = el;
                        }}
                        id="mobile"
                        name="mobile"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={10}
                        value={form.mobile}
                        onChange={(e) =>
                          updateField('mobile', sanitizeMobileInput(e.target.value))
                        }
                        onBlur={() => handleBlur('mobile')}
                        className={fieldClass(showError('mobile'))}
                        placeholder="10-digit mobile number"
                        aria-invalid={showError('mobile')}
                        aria-describedby={
                          showError('mobile') ? 'mobile-error' : 'mobile-help'
                        }
                      />
                      <p id="mobile-help" className="mt-1.5 text-xs text-slate-500">
                        Indian mobile number, 10 digits starting with 6-9.
                      </p>
                      {showError('mobile') && (
                        <p id="mobile-error" className="mt-1 text-xs text-red-500">
                          {errors.mobile}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="email"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.email = el;
                        }}
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        value={form.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        onBlur={() => handleBlur('email')}
                        className={fieldClass(showError('email'))}
                        placeholder="you@example.com"
                        aria-invalid={showError('email')}
                        aria-describedby={
                          showError('email') ? 'email-error' : undefined
                        }
                      />
                      {showError('email') && (
                        <p id="email-error" className="mt-1 text-xs text-red-500">
                          {errors.email}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-slate-500" />
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Academic details
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="collegeName"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        College Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.collegeName = el;
                        }}
                        id="collegeName"
                        name="collegeName"
                        type="text"
                        maxLength={FIELD_LIMITS.collegeName}
                        value={form.collegeName}
                        onChange={(e) =>
                          updateField('collegeName', e.target.value)
                        }
                        onBlur={() => handleBlur('collegeName')}
                        className={fieldClass(showError('collegeName'))}
                        placeholder="Your college / university name"
                        aria-invalid={showError('collegeName')}
                        aria-describedby={
                          showError('collegeName')
                            ? 'collegeName-error'
                            : undefined
                        }
                      />
                      {showError('collegeName') && (
                        <p
                          id="collegeName-error"
                          className="mt-1 text-xs text-red-500"
                        >
                          {errors.collegeName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="degree"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Degree <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.degree = el;
                        }}
                        id="degree"
                        name="degree"
                        type="text"
                        maxLength={FIELD_LIMITS.degree}
                        value={form.degree}
                        onChange={(e) => updateField('degree', e.target.value)}
                        onBlur={() => handleBlur('degree')}
                        className={fieldClass(showError('degree'))}
                        placeholder="e.g. B.Tech, Degree, B.Sc, MCA"
                        aria-invalid={showError('degree')}
                        aria-describedby={
                          showError('degree') ? 'degree-error' : 'degree-help'
                        }
                      />
                      <p id="degree-help" className="mt-1.5 text-xs text-slate-500">
                        Enter your programme name, such as B.Tech or Degree.
                      </p>
                      {showError('degree') && (
                        <p id="degree-error" className="mt-1 text-xs text-red-500">
                          {errors.degree}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="branch"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Branch / Stream <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.branch = el;
                        }}
                        id="branch"
                        name="branch"
                        type="text"
                        maxLength={FIELD_LIMITS.branch}
                        value={form.branch}
                        onChange={(e) => updateField('branch', e.target.value)}
                        onBlur={() => handleBlur('branch')}
                        className={fieldClass(showError('branch'))}
                        placeholder="e.g. CSE, ECE, IT, Mechanical"
                        aria-invalid={showError('branch')}
                        aria-describedby={
                          showError('branch') ? 'branch-error' : 'branch-help'
                        }
                      />
                      <p id="branch-help" className="mt-1.5 text-xs text-slate-500">
                        Enter your branch or stream as shown on your college records.
                      </p>
                      {showError('branch') && (
                        <p id="branch-error" className="mt-1 text-xs text-red-500">
                          {errors.branch}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="currentYear"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Current Year <span className="text-red-500">*</span>
                      </label>
                      <select
                        ref={(el) => {
                          fieldRefs.current.currentYear = el;
                        }}
                        id="currentYear"
                        name="currentYear"
                        value={form.currentYear}
                        onChange={(e) =>
                          updateField(
                            'currentYear',
                            e.target.value as CurrentYearOption | ''
                          )
                        }
                        onBlur={() => handleBlur('currentYear')}
                        className={fieldClass(showError('currentYear'))}
                        aria-invalid={showError('currentYear')}
                        aria-describedby={
                          showError('currentYear')
                            ? 'currentYear-error'
                            : undefined
                        }
                      >
                        <option value="">Select year</option>
                        {CURRENT_YEAR_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                      {showError('currentYear') && (
                        <p
                          id="currentYear-error"
                          className="mt-1 text-xs text-red-500"
                        >
                          {errors.currentYear}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="graduationYear"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Graduation Year <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.graduationYear = el;
                        }}
                        id="graduationYear"
                        name="graduationYear"
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={form.graduationYear}
                        onChange={(e) =>
                          updateField(
                            'graduationYear',
                            sanitizeGraduationYearInput(e.target.value)
                          )
                        }
                        onBlur={() => handleBlur('graduationYear')}
                        className={fieldClass(showError('graduationYear'))}
                        placeholder="e.g. 2027"
                        aria-invalid={showError('graduationYear')}
                        aria-describedby={
                          showError('graduationYear')
                            ? 'graduationYear-error'
                            : 'graduationYear-help'
                        }
                      />
                      <p
                        id="graduationYear-help"
                        className="mt-1.5 text-xs text-slate-500"
                      >
                        Enter your graduation year as 4 digits (any year).
                      </p>
                      {showError('graduationYear') && (
                        <p
                          id="graduationYear-error"
                          className="mt-1 text-xs text-red-500"
                        >
                          {errors.graduationYear}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="percentageOrCgpa"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Percentage / CGPA <span className="text-red-500">*</span>
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.percentageOrCgpa = el;
                        }}
                        id="percentageOrCgpa"
                        name="percentageOrCgpa"
                        type="text"
                        maxLength={FIELD_LIMITS.percentageOrCgpa}
                        value={form.percentageOrCgpa}
                        onChange={(e) =>
                          updateField('percentageOrCgpa', e.target.value)
                        }
                        onBlur={() => handleBlur('percentageOrCgpa')}
                        className={fieldClass(showError('percentageOrCgpa'))}
                        placeholder="e.g. 78% or 8.2 CGPA"
                        aria-invalid={showError('percentageOrCgpa')}
                        aria-describedby={
                          showError('percentageOrCgpa')
                            ? 'percentageOrCgpa-error'
                            : 'percentageOrCgpa-help'
                        }
                      />
                      <p
                        id="percentageOrCgpa-help"
                        className="mt-1.5 text-xs text-slate-500"
                      >
                        Enter percentage (0-100) or CGPA (0-10). Decimals are allowed (e.g. 8.25, 78.5%).
                      </p>
                      {showError('percentageOrCgpa') && (
                        <p
                          id="percentageOrCgpa-error"
                          className="mt-1 text-xs text-red-500"
                        >
                          {errors.percentageOrCgpa}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <Upload className="h-4 w-4 text-slate-500" />
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Optional details
                    </h2>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="skillsKnown"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Skills Known
                      </label>
                      <textarea
                        ref={(el) => {
                          fieldRefs.current.skillsKnown = el;
                        }}
                        id="skillsKnown"
                        name="skillsKnown"
                        rows={3}
                        maxLength={FIELD_LIMITS.skillsKnown}
                        value={form.skillsKnown}
                        onChange={(e) =>
                          updateField('skillsKnown', e.target.value)
                        }
                        onBlur={() => handleBlur('skillsKnown')}
                        className={fieldClass(showError('skillsKnown'))}
                        placeholder="e.g. Java, Python, HTML/CSS, Communication"
                        aria-invalid={showError('skillsKnown')}
                        aria-describedby={
                          showError('skillsKnown')
                            ? 'skillsKnown-error'
                            : 'skillsKnown-help'
                        }
                      />
                      <p
                        id="skillsKnown-help"
                        className="mt-1.5 text-xs text-slate-500"
                      >
                        Optional. List key skills separated by commas (
                        {form.skillsKnown.trim().length}/{FIELD_LIMITS.skillsKnown}
                        ).
                      </p>
                      {showError('skillsKnown') && (
                        <p
                          id="skillsKnown-error"
                          className="mt-1 text-xs text-red-500"
                        >
                          {errors.skillsKnown}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="resume"
                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
                      >
                        Resume Upload
                      </label>
                      <input
                        ref={(el) => {
                          resumeInputRef.current = el;
                          fieldRefs.current.resume = el;
                        }}
                        id="resume"
                        name="resume"
                        type="file"
                        accept={RESUME_ACCEPT}
                        onChange={(e) =>
                          handleResumeChange(e.target.files?.[0] ?? null)
                        }
                        onBlur={() => handleBlur('resume')}
                        className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                        aria-invalid={showError('resume')}
                        aria-describedby={
                          showError('resume') ? 'resume-error' : 'resume-help'
                        }
                      />
                      <p id="resume-help" className="mt-1.5 text-xs text-slate-500">
                        Optional. PDF, Word (.doc, .docx), or any image, up to 5 MB.
                        {resumeFile ? ` Selected: ${resumeFile.name}` : ''}
                      </p>
                      {showError('resume') && (
                        <p id="resume-error" className="mt-1 text-xs text-red-500">
                          {errors.resume}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <p className="text-sm text-red-700">{submitError}</p>
                  </div>
                )}

                <div className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">
                    Required fields are marked with *. Campus support:{' '}
                    {instituteInfo.contact.phone}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-premium disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        Submit registration
                        <UserPlus className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
