import type { Metadata } from 'next';
import RegisterPageClient from './RegisterPageClient';

export const metadata: Metadata = {
  title: 'Student Registration',
  description:
    'Student registration at ZS Soft Tech, Nandyal. Share your college details and apply for training and career support.',
};

export default function RegisterPage() {
  return <RegisterPageClient />;
}
