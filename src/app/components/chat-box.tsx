import { useEffect, useId, useRef, useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { sendWebsiteMessage } from '../utils/send-website-message';
import { secondaryLink } from './site-ui';
import { EXAMINER } from '../site-metadata';
import { GENERAL_INQUIRY_PRIVACY } from '../booking-copy';
import { useModalFocus } from './use-modal-focus';

export function ChatBox({ inline = false }: { inline?: boolean }) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opened = useRef(false);
  useModalFocus(isOpen && !inline, dialog, firstFieldRef, triggerRef);

  useEffect(() => {
    if (!inline) return;
    if (isOpen) {
      opened.current = true;
      firstFieldRef.current?.focus();
    } else if (opened.current) {
      triggerRef.current?.focus();
    }
  }, [inline, isOpen]);

  function close() {
    setIsOpen(false);
    setSubmitStatus('idle');
  }

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus('idle');

    try {
      await sendWebsiteMessage(contactForm);

      setSubmitStatus('success');
      setContactForm({ name: '', email: '', message: '' });
    } catch {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const panel = <>
          {/* Header */}
          <div className="bg-emerald-800 text-white px-4 py-2 rounded-t-lg flex justify-between items-center shrink-0">
            <div>
              <h2 id={`${id}-title`} className="font-semibold text-lg">Contact Ryan</h2>
              <p id={`${id}-description`} className="text-sm text-emerald-100">Send a quick message</p>
            </div>
            <button
              type="button"
              onClick={close}
              className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-white"
              aria-label="Close Message Panel"
            >
              <X aria-hidden="true" className="w-5 h-5" />
            </button>
          </div>

          {/* Contact Form */}
          <form onSubmit={handleContactSubmit} className="min-h-0 space-y-4 overflow-y-auto p-4">
            <div>
              <label htmlFor={`${id}-name`} className="block text-sm font-medium text-gray-700 mb-1">
                Your Name
              </label>
              <input
                ref={firstFieldRef}
                id={`${id}-name`} autoComplete="name"
                type="text"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="min-h-11 w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label htmlFor={`${id}-email`} className="block text-sm font-medium text-gray-700 mb-1">
                Your Email
              </label>
              <input
                id={`${id}-email`} autoComplete="email" aria-describedby={`${id}-email-help`}
                type="email"
                required
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="min-h-11 w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                placeholder="john@example.com"
              />
              <p id={`${id}-email-help`} className="text-sm text-gray-600 mt-1">So Ryan can reply to you</p>
            </div>

            <div>
              <label htmlFor={`${id}-message`} className="block text-sm font-medium text-gray-700 mb-1">
                Message
              </label>
              <textarea
                id={`${id}-message`}
                aria-describedby={`${id}-privacy`}
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700 resize-y"
                placeholder="Type your message here..."
              />
              <p id={`${id}-privacy`} className="mt-1 text-sm text-slate-700">{GENERAL_INQUIRY_PRIVACY}</p>
            </div>

            {/* Status Messages */}
            {submitStatus === 'success' && (
              <div role="status" className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-md text-sm">
                Message sent successfully! Ryan will reply to your email soon.
              </div>
            )}

            {submitStatus === 'error' && (
              <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md text-sm">
                Failed to send message. Please try again or email directly at {EXAMINER.email}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2 text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:bg-slate-700"
            >
              {isSubmitting ? (
                'Sending...'
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send Message
                </>
              )}
            </button>
          </form>
  </>;

  return <>
    <button ref={triggerRef} hidden={isOpen} type="button" onClick={() => setIsOpen(true)}
      aria-expanded={isOpen} aria-controls={isOpen ? `${id}-panel` : undefined}
      aria-haspopup={inline ? undefined : 'dialog'} aria-label={inline ? undefined : 'Send Message'}
      className={inline ? secondaryLink : 'fixed bottom-6 right-6 z-50 rounded-full bg-emerald-800 p-4 text-white shadow-lg hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800'}>
      <MessageCircle aria-hidden="true" size={inline ? 16 : 24} />{inline && 'Contact Ryan'}
    </button>
    {isOpen && (inline ?
      <section id={`${id}-panel`} aria-labelledby={`${id}-title`} onKeyDown={event => { if (event.key === 'Escape') close(); }}
        className="flex w-full min-w-0 max-w-lg flex-col rounded-lg border border-stone-300 bg-white">{panel}</section> :
      <dialog id={`${id}-panel`} ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
        onCancel={event => { event.preventDefault(); close(); }}
        className="fixed inset-auto right-4 bottom-4 m-0 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-96 flex-col rounded-lg border border-gray-200 bg-white text-slate-950 shadow-2xl backdrop:bg-black/30 open:flex sm:right-6 sm:bottom-6">
        {panel}
      </dialog>)}
  </>;
}
