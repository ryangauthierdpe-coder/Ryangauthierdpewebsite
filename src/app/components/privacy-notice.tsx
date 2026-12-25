import { examinerEmail } from '../site-metadata';

export function PrivacyNotice({ context }: { context: 'booking' | 'contact' | 'chat' | 'footer' }) {
  const details = {
    booking: 'This form collects your contact details, appointment preferences, and, when applicable, IACRA FTN, aircraft details, and prior test information to review and coordinate your appointment.',
    contact: 'This form collects your name, email, phone number, and message so Ryan can respond to your inquiry.',
    chat: 'This form collects your name, email, and message so Ryan can respond to your inquiry.',
    footer: 'Booking and contact forms collect contact information and the details you provide to respond to inquiries, review requests, and coordinate appointments. Booking records are stored in Supabase; email and calendar services are used for appointment communications and scheduling.',
  };
  return <p className={`text-sm ${context === 'footer' ? 'text-slate-300' : 'text-gray-700'}`}>
    <strong>Draft privacy notice:</strong> {details[context]} {context !== 'footer' ? 'Please do not include passwords or unrelated sensitive information.' : <>Questions? <a className="underline" href={examinerEmail()}>Contact Ryan</a>.</>}
  </p>;
}
