import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { sendWebsiteMessage } from '../utils/send-website-message';
import { secondaryLink } from './site-ui';
import { EXAMINER } from '../site-metadata';

export function ChatBox({ inline = false }: { inline?: boolean }) {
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
  const opened = useRef(false);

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
      
      // Close the chat box after 2 seconds
      setTimeout(() => {
        setIsOpen(false);
        setSubmitStatus('idle');
      }, 2000);
    } catch (error) {
      console.error('Error sending message:', error);
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Floating Chat Button */}
      {!isOpen && (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen(true)}
          className={inline ? secondaryLink : 'fixed bottom-6 right-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full p-4 shadow-lg transition-all duration-200 hover:scale-110 z-50'}
          aria-label={inline ? undefined : 'Send Message'}
        >
          <MessageCircle aria-hidden="true" size={inline ? 16 : 24} />
          {inline && 'Contact Ryan'}
        </button>
      )}

      {/* Chat Box */}
      {isOpen && (
        <div onKeyDown={event => { if (event.key === 'Escape') close(); }}
          className={inline ? 'flex w-full min-w-0 max-w-lg flex-col rounded-lg border border-stone-300 bg-white' : 'fixed bottom-4 right-4 w-[calc(100%-2rem)] max-w-96 max-h-[calc(100dvh-2rem)] bg-white rounded-lg shadow-2xl border border-gray-200 z-50 flex flex-col sm:bottom-6 sm:right-6'}>
          {/* Header */}
          <div className="bg-emerald-800 text-white px-4 py-2 rounded-t-lg flex justify-between items-center shrink-0">
            <div>
              <h3 className="font-semibold text-lg">Contact Ryan</h3>
              <p className="text-sm text-emerald-100">Send a quick message</p>
            </div>
            <button
              type="button"
              onClick={close}
              className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-white"
              aria-label="Close Chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Contact Form */}
          <form onSubmit={handleContactSubmit} className="min-h-0 space-y-4 overflow-y-auto p-4">
            <div>
              <label htmlFor="chat-name" className="block text-sm font-medium text-gray-700 mb-1">
                Your Name
              </label>
              <input
                ref={firstFieldRef}
                id="chat-name"
                type="text"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="min-h-11 w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label htmlFor="chat-email" className="block text-sm font-medium text-gray-700 mb-1">
                Your Email
              </label>
              <input
                id="chat-email"
                type="email"
                required
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="min-h-11 w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                placeholder="john@example.com"
              />
              <p className="text-sm text-gray-600 mt-1">So Ryan can reply to you</p>
            </div>

            <div>
              <label htmlFor="chat-message" className="block text-sm font-medium text-gray-700 mb-1">
                Message
              </label>
              <textarea
                id="chat-message"
                required
                rows={4}
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                className="w-full px-3 py-2 border border-gray-400 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700 resize-y"
                placeholder="Type your message here..."
              />
            </div>

            {/* Status Messages */}
            {submitStatus === 'success' && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-md text-sm">
                Message sent successfully! Ryan will reply to your email soon.
              </div>
            )}

            {submitStatus === 'error' && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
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
        </div>
      )}
    </>
  );
}
