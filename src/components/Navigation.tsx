'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu,
  X,
  Phone,
  Mail,
  ChevronDown,
  Code2,
  Brain,
  Cloud,
  BarChart3,
  Network,
  TestTube,
  Stethoscope,
  Bot,
  Building2,
  LayoutDashboard,
  LogOut,
} from 'lucide-react';
import { FEATURE_INTERNSHIPS } from '@/lib/feature-flags';
import { instituteInfo, courseCategories } from '@/lib/data/institute';
import ContactUsLink from '@/components/ContactUsLink';
import { clearSession, getSession, type StudentSession } from '@/lib/auth';
import SignOutConfirmDialog from '@/components/SignOutConfirmDialog';

const categoryIcons: Record<string, React.ReactNode> = {
  'Automation & Agentic AI': <Bot className="w-4 h-4" />,
  'Full Stack Development': <Code2 className="w-4 h-4" />,
  'DevOps & Cloud': <Cloud className="w-4 h-4" />,
  'Data Science & AI': <Brain className="w-4 h-4" />,
  Testing: <TestTube className="w-4 h-4" />,
  'Enterprise & ERP': <Building2 className="w-4 h-4" />,
  Healthcare: <Stethoscope className="w-4 h-4" />,
  Architecture: <Network className="w-4 h-4" />,
};

export default function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showMegaMenu, setShowMegaMenu] = useState(false);
  const [mobileCoursesOpen, setMobileCoursesOpen] = useState(false);
  const [session, setSession] = useState<StudentSession | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    const syncSession = () => setSession(getSession());
    syncSession();
    window.addEventListener('storage', syncSession);
    window.addEventListener('zs-auth-change', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      window.removeEventListener('zs-auth-change', syncSession);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      setMobileCoursesOpen(false);
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const requestLogout = () => {
    setSignOutOpen(true);
  };

  const confirmLogout = () => {
    clearSession();
    setSession(null);
    setIsOpen(false);
    setSignOutOpen(false);
    window.location.assign('/login');
  };

  return (
    <>
      {/* Top Bar - HIDDEN per user request */}
      {/* <div className="bg-gradient-primary text-white py-2 hidden md:block">...</div> */}

      {/* Main Navbar */}
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className={`sticky top-0 z-50 transition-all duration-300 border-b border-border/70 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-xl shadow-md shadow-secondary/5'
            : 'bg-white'
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-[100px]">
            {/* Logo */}
            <Link
              href="/"
              className="flex items-center shrink-0 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              <Image
                src="/zs-logo-header-transparent.png"
                alt="ZS Soft Tech"
                width={470}
                height={246}
                className="h-16 sm:h-20 w-auto object-contain"
                priority
                unoptimized
              />
            </Link>

            {/* Desktop Links */}
            <div className="hidden lg:flex items-center gap-1">
              <Link
                href="/"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
              >
                Home
              </Link>

              {/* Courses Mega Menu Trigger - z-index when open so panel isn't covered by sibling nav links */}
              <div
                className={`relative ${showMegaMenu ? 'z-[100]' : ''}`}
                onMouseEnter={() => setShowMegaMenu(true)}
                onMouseLeave={() => setShowMegaMenu(false)}
              >
                <Link
                  href="/courses"
                  className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5 flex items-center gap-1"
                >
                  Courses
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showMegaMenu ? 'rotate-180' : ''
                    }`}
                  />
                </Link>

                <AnimatePresence>
                  {showMegaMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                      className="absolute left-1/2 top-full z-[100] w-[720px] max-h-[80vh] -translate-x-1/2 pt-2"
                    >
                      {/* pt-2 bridges trigger → panel so pointer stays inside hover target (no dead gap from mt-2) */}
                      <div className="max-h-[calc(80vh-0.5rem)] overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl shadow-secondary/10">
                        <div className="columns-1 sm:columns-2 gap-x-8">
                          {courseCategories.map((cat) => (
                            <div key={cat.title} className="mb-6 break-inside-avoid">
                              <div className="mb-3 flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                                  {categoryIcons[cat.title] || (
                                    <BarChart3 className="h-4 w-4" />
                                  )}
                                </div>
                                <h3 className="text-sm font-semibold text-foreground">
                                  {cat.title}
                                </h3>
                              </div>
                              <div className="space-y-1">
                                {cat.items.map((item) => (
                                  <Link
                                    key={item.href}
                                    href={item.href}
                                    className="block rounded-lg px-3 py-2 text-sm text-muted transition-all hover:bg-secondary/5 hover:text-secondary"
                                  >
                                    {item.name}
                                  </Link>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                          <p className="text-xs text-muted">
                            {instituteInfo.stats.coursesOffered} courses
                          </p>
                          <Link
                            href="/courses"
                            className="text-xs font-medium text-secondary transition-colors hover:text-secondary/80"
                          >
                            View All Courses →
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {FEATURE_INTERNSHIPS && (
                <Link
                  href="/internships"
                  className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
                >
                  Internships
                </Link>
              )}

              <Link
                href="/blog"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
              >
                Blogs
              </Link>

              <Link
                href="/services"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
              >
                Services
              </Link>

              <Link
                href="/about"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
              >
                About Us
              </Link>

              <Link
                href="/register"
                className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5"
              >
                Register Now
              </Link>

              <ContactUsLink className="px-4 py-2 text-foreground/80 hover:text-primary transition-colors font-medium text-sm rounded-lg hover:bg-secondary/5">
                Contact Us
              </ContactUsLink>

              {session ? (
                <div className="ml-2 flex items-center gap-2">
                  <Link
                    href="/lms"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-primary text-white rounded-xl font-semibold text-sm hover:opacity-95 transition-opacity shadow-lg shadow-primary/25 tracking-wide"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    LMS
                  </Link>
                  <button
                    type="button"
                    onClick={requestLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-border text-sm font-medium text-muted hover:text-red-600 hover:border-red-200 transition-colors"
                    aria-label="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="ml-2 flex items-center gap-2">
                  <Link
                    href="/register"
                    className="px-4 py-2.5 rounded-xl border border-border text-sm font-semibold text-foreground hover:border-secondary/30 hover:bg-secondary/5 transition-colors"
                  >
                    Register Now
                  </Link>
                  <Link
                    href="/login"
                    className="px-5 py-2.5 bg-gradient-primary text-white rounded-xl font-semibold text-sm hover:opacity-95 transition-opacity shadow-lg shadow-primary/25 tracking-wide"
                  >
                    Login
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="lg:hidden p-2 text-foreground hover:text-primary transition-colors"
              aria-label="Toggle menu"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:hidden bg-white border-t border-border overflow-hidden"
            >
              <div className="container mx-auto px-4 py-6 space-y-1 max-h-[80vh] overflow-y-auto">
                <Link
                  href="/"
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Home
                </Link>

                <div className="border-b border-border pb-1">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-2 py-3 px-4 text-left text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                    aria-expanded={mobileCoursesOpen}
                    aria-controls="mobile-courses-panel"
                    id="mobile-courses-trigger"
                    onClick={() => setMobileCoursesOpen((o) => !o)}
                  >
                    <span>Courses</span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-muted transition-transform duration-200 ${
                        mobileCoursesOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {mobileCoursesOpen && (
                      <motion.div
                        id="mobile-courses-panel"
                        role="region"
                        aria-labelledby="mobile-courses-trigger"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="relative z-10 pt-1 pb-2">
                          <Link
                            href="/courses"
                            className="relative z-10 block rounded-lg px-4 py-2 text-sm font-medium text-secondary transition-all hover:bg-secondary/5"
                            onClick={() => setIsOpen(false)}
                          >
                            View all courses
                          </Link>
                          {courseCategories.map((cat) => (
                            <div key={cat.title} className="py-2">
                              <div className="flex items-center gap-2 px-4 mb-1">
                                <div className="w-6 h-6 rounded-md bg-secondary/10 flex items-center justify-center text-secondary">
                                  {categoryIcons[cat.title] || (
                                    <BarChart3 className="w-3 h-3" />
                                  )}
                                </div>
                                <span className="text-xs font-semibold text-muted uppercase tracking-wider">
                                  {cat.title}
                                </span>
                              </div>
                              {cat.items.map((item) => (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  className="block py-2 pl-12 pr-4 text-sm text-muted hover:text-primary hover:bg-secondary/5 rounded-lg transition-all"
                                  onClick={() => setIsOpen(false)}
                                >
                                  {item.name}
                                </Link>
                              ))}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {FEATURE_INTERNSHIPS && (
                  <Link
                    href="/internships"
                    className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                    onClick={() => setIsOpen(false)}
                  >
                    Internships
                  </Link>
                )}

                <Link
                  href="/blog"
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Blogs
                </Link>
                <Link
                  href="/services"
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Services
                </Link>
                <Link
                  href="/about"
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  About Us
                </Link>
                <Link
                  href="/register"
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Register Now
                </Link>
                <ContactUsLink
                  className="block py-3 px-4 text-foreground hover:text-primary hover:bg-secondary/5 rounded-lg transition-all font-medium"
                  onClick={() => setIsOpen(false)}
                >
                  Contact Us
                </ContactUsLink>

                <div className="pt-4 space-y-3">
                  {session ? (
                    <>
                      <Link
                        href="/lms"
                        className="flex w-full items-center justify-center gap-2 py-3 bg-gradient-primary text-white rounded-xl font-semibold text-center shadow-lg shadow-primary/25"
                        onClick={() => setIsOpen(false)}
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        Open LMS
                      </Link>
                      <button
                        type="button"
                        onClick={requestLogout}
                        className="flex w-full items-center justify-center gap-2 py-3 rounded-xl border border-border font-medium text-muted hover:text-red-600 hover:border-red-200 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign out
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/register"
                        className="block w-full py-3 rounded-xl border border-border font-semibold text-center text-foreground hover:border-secondary/30 hover:bg-secondary/5 transition-colors"
                        onClick={() => setIsOpen(false)}
                      >
                        Register Now
                      </Link>
                      <Link
                        href="/login"
                        className="block w-full py-3 bg-gradient-primary text-white rounded-xl font-semibold text-center shadow-lg shadow-primary/25"
                        onClick={() => setIsOpen(false)}
                      >
                        Login
                      </Link>
                    </>
                  )}
                </div>

                <div className="pt-4 border-t border-border flex flex-col gap-2 text-sm text-muted">
                  <a href={`tel:${instituteInfo.contact.phone.replace(/\D/g, '')}`} className="flex items-center gap-2 hover:text-primary">
                    <Phone className="w-4 h-4" /> {instituteInfo.contact.phone}
                  </a>
                  <a href={`mailto:${instituteInfo.contact.email}`} className="flex items-center gap-2 hover:text-primary">
                    <Mail className="w-4 h-4" /> {instituteInfo.contact.email}
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      <SignOutConfirmDialog
        open={signOutOpen}
        onCancel={() => setSignOutOpen(false)}
        onConfirm={confirmLogout}
      />
    </>
  );
}
