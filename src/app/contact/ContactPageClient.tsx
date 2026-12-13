'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  MessageCircle,
} from 'lucide-react';
import { FEATURE_INTERNSHIPS, FEATURE_SHOW_COURSE_FEES } from '@/lib/feature-flags';
import { instituteInfo } from '@/lib/data/institute';
import { courses, formatCourseFeeLabel } from '@/lib/data/courses';
import {
  ENQUIRY_MESSAGE_MAX,
  ENQUIRY_NAME_MAX,
  enquiryPhoneDigits,
  INTERNSHIP_ENQUIRY_SLUG,
  validateEnquiryCourseSlug,
  validateEnquiryEmail,
  validateEnquiryMessage,
  validateEnquiryName,
  validateEnquiryPhone,
} from '@/lib/contact-enquiry-validation';
import { CONTACT_ENQUIRY_RESET_EVENT } from '@/lib/contact-enquiry-reset';
import {
  getContactMailDelivery,
  submitContactEnquiry,
} from '@/lib/contact-enquiry-client-submit';
import { SuccessCheckmark } from '@/components/SuccessCheckmark';

function courseSlugFromContactSearchParams(
  sp: Pick<URLSearchParams, 'get'>
): string {
  const selectedCourse = sp.get('course');
  if (!selectedCourse) return '';
  if (
    FEATURE_INTERNSHIPS &&
    selectedCourse.trim() === INTERNSHIP_ENQUIRY_SLUG
  ) {
    return INTERNSHIP_ENQUIRY_SLUG;
  }
  const bySlug = courses.find((c) => c.slug === selectedCourse);
  if (bySlug) return selectedCourse;
  const byTitle = courses.find((c) => c.title === selectedCourse);
  return byTitle?.slug ?? '';
}

export default function ContactPageClient() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const prevPathnameRef = useRef<string | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    phone: '',
    email: '',
    course: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [smtpUnavailable, setSmtpUnavailable] = useState(false);
  /** loading → until GET /api/contact; smtp → Nodemailer POST; forms → browser FormSubmit */
  const [mailDelivery, setMailDelivery] = useState<
    'loading' | 'smtp' | 'forms'
  >('loading');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const successPanelRef = useRef<HTMLDivElement>(null);

  const whatsappHelpHref = `https://wa.me/${instituteInfo.contact.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
    "Hi ZS Soft Tech! I'd like to enquire about a course."
  )}`;
  const whatsappAfterSubmitHref = `https://wa.me/${instituteInfo.contact.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
    "Hi ZS Soft Tech! I just submitted the contact enquiry form."
  )}`;

  useEffect(() => {
    if (!submitted) return;
    successPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [submitted]);

  useEffect(() => {
    const selectedCourse = searchParams.get('course');
    if (!selectedCourse) return;
    if (
      FEATURE_INTERNSHIPS &&
      selectedCourse.trim() === INTERNSHIP_ENQUIRY_SLUG
    ) {
      setFormState((prev) => ({ ...prev, course: INTERNSHIP_ENQUIRY_SLUG }));
      return;
    }
    const bySlug = courses.find((c) => c.slug === selectedCourse);
    if (bySlug) {
      setFormState((prev) => ({ ...prev, course: selectedCourse }));
      return;
    }
    const byTitle = courses.find((c) => c.title === selectedCourse);
    if (byTitle) {
      setFormState((prev) => ({ ...prev, course: byTitle.slug }));
    }
  }, [searchParams]);

  const resetEnquiryFormForFreshVisit = useCallback(() => {
    setSubmitted(false);
    setSubmitting(false);
    setSubmitError(null);
    setSmtpUnavailable(false);
    setErrors({});
    setFormState({
      name: '',
      phone: '',
      email: '',
      course: courseSlugFromContactSearchParams(searchParams),
      message: '',
    });
  }, [searchParams]);

  /** Leaving and returning to /contact (or soft nav cache) must not keep the thank-you screen. */
  useEffect(() => {
    if (pathname === '/contact') {
      const prev = prevPathnameRef.current;
      prevPathnameRef.current = pathname;
      if (prev !== '/contact') {
        resetEnquiryFormForFreshVisit();
      }
    } else {
      prevPathnameRef.current = pathname;
    }
  }, [pathname, resetEnquiryFormForFreshVisit]);

  useEffect(() => {
    const onReset = () => resetEnquiryFormForFreshVisit();
    window.addEventListener(CONTACT_ENQUIRY_RESET_EVENT, onReset);
    return () =>
      window.removeEventListener(CONTACT_ENQUIRY_RESET_EVENT, onReset);
  }, [resetEnquiryFormForFreshVisit]);

  useEffect(() => {
    getContactMailDelivery().then(setMailDelivery);
  }, []);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    const nameErr = validateEnquiryName(formState.name);
    if (nameErr) newErrors.name = nameErr;
    const phoneErr = validateEnquiryPhone(formState.phone);
    if (phoneErr) newErrors.phone = phoneErr;
    const emailErr = validateEnquiryEmail(formState.email);
    if (emailErr) newErrors.email = emailErr;
    const courseErr = validateEnquiryCourseSlug(formState.course);
    if (courseErr) newErrors.course = courseErr;
    const messageErr = validateEnquiryMessage(formState.message);
    if (messageErr) newErrors.message = messageErr;
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSmtpUnavailable(false);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        name: formState.name.trim(),
        phone: enquiryPhoneDigits(formState.phone),
        email: formState.email.trim(),
        courseSlug: formState.course.trim(),
        message: formState.message.trim(),
      };

      let delivery: 'smtp' | 'forms' =
        mailDelivery === 'loading' ? 'forms' : mailDelivery;
      if (mailDelivery === 'loading') {
        delivery = await getContactMailDelivery();
        setMailDelivery(delivery);
      }
      const result = await submitContactEnquiry(payload, delivery);
      if (!result.ok) {
        if (result.smtpUnavailable) {
          setSmtpUnavailable(true);
          setSubmitError(result.error);
          if (process.env.NODE_ENV === 'development' && result.hint) {
            console.warn('[contact]', result.hint);
          }
          return;
        }
        setSubmitError(result.error);
        return;
      }
      setSubmitted(true);
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : 'Network error. Try again.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;
    const nextValue =
      name === 'phone'
        ? value.replace(/\D/g, '').slice(0, 10)
        : value;
    setFormState({ ...formState, [name]: nextValue });
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' });
    }
  };

  const contactInfo = [
    {
      icon: Phone,
      label: 'Phone',
      value: instituteInfo.contact.phone,
      href: `tel:${instituteInfo.contact.phone.replace(/\D/g, '')}`,
    },
    {
      icon: Mail,
      label: 'Email',
      value: instituteInfo.contact.email,
      href: `mailto:${instituteInfo.contact.email}`,
    },
    {
      icon: MapPin,
      label: 'Address',
      value: instituteInfo.address,
      href: '#',
    },
    {
      icon: Clock,
      label: 'Working Hours',
      value: instituteInfo.workingHours,
      href: '#',
    },
  ];

  const courseOptions = [
    ...courses.map((c) => {
      const fee = FEATURE_SHOW_COURSE_FEES ? formatCourseFeeLabel(c) : '';
      return {
        slug: c.slug,
        label: `${c.title} - ${c.duration}${fee ? ` | ${fee}` : ''}`,
      };
    }),
    ...(FEATURE_INTERNSHIPS
      ? [
          {
            slug: INTERNSHIP_ENQUIRY_SLUG,
            label: 'Internship Program - Classroom to career',
          },
        ]
      : []),
  ].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <section className="py-20 lg:py-28 bg-background relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-mesh opacity-60" />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <span className="section-label mb-4">Contact</span>
          <h1 className="page-heading text-foreground mb-4">
            Let&apos;s <span className="gradient-text">Talk</span>
          </h1>
          <p className="section-lead section-lead-center text-muted">
            Questions about courses, internships, or services? Send a message -
            we&apos;ll respond with clear next steps.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-10 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 space-y-4"
          >
            {contactInfo.map((info) => (
              <a
                key={info.label}
                href={info.href}
                className="premium-card flex items-start gap-4 p-5 hover:border-secondary/30 transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center flex-shrink-0 group-hover:from-primary/15 group-hover:to-secondary/15 transition-colors">
                  <info.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <div className="text-[11px] text-secondary uppercase tracking-[0.14em] font-semibold mb-1">
                    {info.label}
                  </div>
                  <div className="text-sm text-foreground font-medium leading-snug">{info.value}</div>
                </div>
              </a>
            ))}

            <a
              href={`https://wa.me/${instituteInfo.contact.whatsapp.replace(/\D/g, '')}?text=Hi%20ZS%20Soft%20Tech!%20I%27m%20interested%20in%20your%20courses.`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-5 rounded-2xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 transition-colors"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="currentColor" className="h-5 w-5" aria-hidden>
                  <path d="M24 4C13 4 4 13 4 24c0 3.6 1 6.9 2.7 9.8L4 44l10.5-2.7C17.2 43 20.5 44 24 44c11 0 20-9 20-20S35 4 24 4zm0 36c-3.1 0-6-.8-8.5-2.2l-.6-.4-6.2 1.6 1.6-6-.4-.6C8.7 30 8 27.1 8 24 8 15.2 15.2 8 24 8s16 7.2 16 16-7.2 16-16 16zm8.8-11.9c-.5-.2-2.8-1.4-3.2-1.6-.4-.1-.7-.2-1 .2-.3.5-1.2 1.6-1.5 1.9-.3.3-.5.3-1 .1-.5-.2-2-.7-3.8-2.3-1.4-1.2-2.3-2.7-2.6-3.2-.3-.5 0-.7.2-.9.2-.2.5-.5.7-.8.2-.2.3-.5.4-.8.1-.3 0-.6-.1-.8-.1-.2-1-2.4-1.4-3.3-.4-.8-.7-.7-1-.7h-.9c-.3 0-.8.1-1.2.6-.4.5-1.6 1.6-1.6 3.8s1.6 4.4 1.9 4.7c.2.3 3.1 4.8 7.6 6.7 1.1.5 1.9.7 2.5.9 1.1.3 2 .3 2.8.2.9-.1 2.8-1.1 3.1-2.2.4-1.1.4-2 .3-2.2-.1-.2-.5-.3-.9-.5z" />
                </svg>
              </span>
              <div>
                <div className="text-sm font-semibold text-emerald-700">
                  Chat on WhatsApp
                </div>
                <div className="text-xs text-muted">Usually replies within a few hours</div>
              </div>
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="lg:col-span-3"
          >
            {submitted ? (
              <div
                ref={successPanelRef}
                role="status"
                aria-live="polite"
                className="premium-panel relative overflow-hidden p-8 text-center sm:p-12"
              >
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-primary" />
                <SuccessCheckmark size="md" />
                <motion.h3
                  className="mb-2 text-2xl font-bold tracking-tight text-foreground"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.55, duration: 0.35 }}
                >
                  Thank You!
                </motion.h3>
                <motion.p
                  className="mx-auto max-w-md text-muted"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7, duration: 0.35 }}
                >
                  We&apos;ve received your enquiry. Our team will contact you
                  within 24 hours. For faster help, message us on WhatsApp.
                </motion.p>
                <motion.div
                  className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.85, duration: 0.35 }}
                >
                  <a
                    href={whatsappAfterSubmitHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-premium px-5 py-3 text-sm"
                  >
                    WhatsApp us
                  </a>
                  <button
                    type="button"
                    onClick={resetEnquiryFormForFreshVisit}
                    className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-slate-50"
                  >
                    Send another enquiry
                  </button>
                </motion.div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="premium-panel p-8 sm:p-10 space-y-5 relative overflow-hidden"
              >
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-primary" />
                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="name"
                      className="form-label"
                    >
                      Full Name *
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      maxLength={ENQUIRY_NAME_MAX}
                      value={formState.name}
                      onChange={handleChange}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'name-error' : undefined}
                      className={`form-control ${errors.name ? 'form-control-error' : ''}`}
                      placeholder="Your full name"
                    />
                    {errors.name && (
                      <p id="name-error" className="form-error">
                        {errors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="phone"
                      className="form-label"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="tel"
                      maxLength={10}
                      value={formState.phone}
                      onChange={handleChange}
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? 'phone-error' : undefined}
                      className={`form-control ${errors.phone ? 'form-control-error' : ''}`}
                      placeholder="10 digits, starts with 6-9"
                    />
                    {errors.phone && (
                      <p id="phone-error" className="form-error">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="form-label"
                  >
                    Email Address *
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    value={formState.email}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    className={`form-control ${errors.email ? 'form-control-error' : ''}`}
                    placeholder="your@email.com"
                  />
                  {errors.email && (
                    <p id="email-error" className="form-error">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="course"
                    className="form-label"
                  >
                    Interested Course *
                  </label>
                  <select
                    id="course"
                    name="course"
                    value={formState.course}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.course)}
                    aria-describedby={errors.course ? 'course-error' : undefined}
                    className={`form-control ${errors.course ? 'form-control-error' : ''} ${!formState.course ? 'text-muted' : ''}`}
                  >
                    <option value="">Select a course</option>
                    {courseOptions.map((opt) => (
                      <option key={opt.slug} value={opt.slug} className="bg-card text-foreground">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {errors.course && (
                    <p id="course-error" className="form-error">
                      {errors.course}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="message"
                    className="form-label"
                  >
                    Message *
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    rows={4}
                    maxLength={ENQUIRY_MESSAGE_MAX}
                    value={formState.message}
                    onChange={handleChange}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={
                      errors.message
                        ? 'message-error'
                        : 'message-char-hint'
                    }
                    className={`form-control resize-none ${errors.message ? 'form-control-error' : ''}`}
                    placeholder="Your questions or requirements (required)"
                    required
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
                    {errors.message ? (
                      <p id="message-error" className="form-error">
                        {errors.message}
                      </p>
                    ) : (
                      <span id="message-char-hint" className="text-xs text-muted">
                        {formState.message.length} / {ENQUIRY_MESSAGE_MAX}{' '}
                        characters
                      </span>
                    )}
                  </div>
                </div>

                {submitError && (
                  <div className="space-y-3" role="alert">
                    <p className="text-sm text-amber-400/95 text-center">{submitError}</p>
                    {smtpUnavailable && (
                      <div className="flex flex-wrap justify-center gap-2">
                        <a
                          href={whatsappHelpHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600/90 text-white text-sm font-semibold hover:bg-green-600"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </a>
                        <a
                          href={`tel:${instituteInfo.contact.phone.replace(/\D/g, '')}`}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border/60 text-foreground text-sm font-semibold hover:bg-background-alt"
                        >
                          <Phone className="w-4 h-4" />
                          Call {instituteInfo.contact.phone}
                        </a>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || mailDelivery === 'loading'}
                  className="btn-premium w-full disabled:opacity-60 disabled:pointer-events-none disabled:transform-none"
                >
                  <Send className="w-4 h-4" />
                  {mailDelivery === 'loading'
                    ? 'Preparing...'
                    : submitting
                      ? 'Sending...'
                      : 'Submit Enquiry'}
                </button>

                <p className="text-xs text-center text-muted">
                  By submitting, you agree to receive communications from ZS Soft Tech.
                </p>
              </form>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
