import { X } from 'lucide-react';
import { useId, useRef, useState, type RefObject } from 'react';
import { projectId, publicAnonKey } from '../utils/supabase/config';
import { EXAMINER } from '../site-metadata';
import { GENERAL_INQUIRY_PRIVACY } from '../booking-copy';
import { useModalFocus } from './use-modal-focus';

interface ContactModalProps {
  trigger: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  onClose: () => void;
  subject?: string;
}

export function ContactModal({ isOpen, onClose, subject = 'General Inquiry', trigger }: ContactModalProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const firstField = useRef<HTMLInputElement>(null);
  useModalFocus(isOpen, dialog, firstField, trigger);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const close = () => { setSubmitStatus('idle'); onClose(); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      const response = await fetch(
        `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/contact`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({
            ...formData,
            subject
          }),
        }
      );

      if (!response.ok) throw new Error('Failed to send message');

      setSubmitStatus('success');
      setFormData({ name: '', email: '', phone: '', message: '' });
    } catch {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-subject`}
      onCancel={event => { event.preventDefault(); close(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg bg-white text-slate-950 shadow-xl backdrop:bg-black/50">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 rounded-t-lg bg-emerald-800 p-4 text-white sm:p-6">
          <div>
            <h2 id={`${id}-title`} className="font-semibold text-xl">Send Ryan a Message</h2>
            <p id={`${id}-subject`} className="text-sm text-emerald-100 mt-1">{subject}</p>
          </div>
          <button
            type="button" onClick={close}
            className="grid size-11 shrink-0 place-items-center rounded-md text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-white"
            aria-label="Close Contact Dialog"
          >
            <X aria-hidden="true" className="w-6 h-6" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor={`${id}-name`} className="block text-sm font-medium text-gray-700 mb-1">
              Name *
            </label>
            <input
              type="text"
              ref={firstField} id={`${id}-name`} autoComplete="name"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
              placeholder="Your full name"
            />
          </div>

          <div>
            <label htmlFor={`${id}-email`} className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              id={`${id}-email`} autoComplete="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
              placeholder="your.email@example.com"
            />
          </div>

          <div>
            <label htmlFor={`${id}-phone`} className="block text-sm font-medium text-gray-700 mb-1">
              Phone Number *
            </label>
            <input
              type="tel"
              id={`${id}-phone`} autoComplete="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
              placeholder="(555) 123-4567"
            />
          </div>

          <div>
            <label htmlFor={`${id}-message`} className="block text-sm font-medium text-gray-700 mb-1">
              Message *
            </label>
            <textarea
              id={`${id}-message`}
              aria-describedby={`${id}-privacy`}
              required
              rows={4}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors resize-none"
              placeholder="Tell Ryan about your inquiry..."
            />
            <p id={`${id}-privacy`} className="mt-1 text-sm text-slate-700">{GENERAL_INQUIRY_PRIVACY}</p>
          </div>

          {/* Status Messages */}
          {submitStatus === 'success' && (
            <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg">
              ✓ Message sent successfully! Ryan will get back to you soon.
            </div>
          )}

          {submitStatus === 'error' && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
              ✗ Failed to send message. Please try again or email directly at {EXAMINER.email}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full rounded-lg bg-emerald-800 py-3 font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:bg-slate-600"
          >
            {isSubmitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
    </dialog>
  );
}
