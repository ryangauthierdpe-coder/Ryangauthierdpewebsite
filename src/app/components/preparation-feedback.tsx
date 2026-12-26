import { useId, useRef, useState, type FormEvent } from 'react';
import { sendWebsiteMessage } from '../utils/send-website-message';
import { GENERAL_INQUIRY_PRIVACY } from '../booking-copy';
import { primaryLink, secondaryLink } from './site-ui';
import { guideTitleCase } from './preparation-editorial';

const categories = ['Accuracy or discrepancy', 'Missing information', 'Usability', 'Technical issue', 'General suggestion'];
const inputClass = 'mt-1 block min-h-11 w-full rounded-md border border-slate-500 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';

type FeedbackContext = { guideTitle: string; revision: string; pathway?: string };

export function PreparationFeedback({ guideTitle, revision, pathway }: FeedbackContext) {
  const id = useId();
  const categoryInput = useRef<HTMLSelectElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error' | 'empty'>('idle');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const text = (key: string) => String(values.get(key) ?? '').trim();
    const comments = text('comments');
    const category = text('category');
    if (!categories.includes(category) || !comments) {
      setStatus('empty');
      form.querySelector('textarea')?.focus();
      return;
    }
    setStatus('sending');
    try {
      await sendWebsiteMessage({
        kind: 'preparation-feedback',
        name: text('name'),
        email: text('email'),
        message: [
          `Guide: ${guideTitle}`,
          `Guide revision: ${revision}`,
          ...(pathway ? [`Certification pathway: ${pathway}`] : []),
          `Feedback category: ${category}`,
          '',
          comments,
        ].join('\n'),
      });
      form.reset();
      setStatus('success');
      if (form.contains(document.activeElement)) categoryInput.current?.focus();
    } catch {
      setStatus('error');
    }
  }

  return <section aria-labelledby={`${id}-heading`} className="space-y-3 rounded-lg border border-stone-300 bg-white p-4 text-sm leading-relaxed text-slate-700 print:hidden sm:px-6">
    <h2 id={`${id}-heading`} className="text-lg font-semibold text-slate-950">Help Improve This Resource</h2>
    <p className="max-w-3xl">This preparation guide is actively maintained and continually refined to better serve applicants and flight instructors.</p>
    <p className="max-w-3xl">If you identify a discrepancy, omission, technical issue, or opportunity to improve its usability, functionality, or accuracy, I welcome your feedback. Your input helps me make this a more valuable resource for the aviation community.</p>
    <button type="button" className={secondaryLink} aria-expanded={open} aria-controls={`${id}-form`}
      onClick={() => setOpen(value => !value)}>{open ? 'Hide Feedback Form' : 'Share Feedback'}</button>
    <div id={`${id}-form`} hidden={!open}>
      <form className="max-w-xl space-y-3 border-t border-stone-200 pt-4" onSubmit={submit} aria-describedby={`${id}-privacy`}>
        <p id={`${id}-privacy`}>The guide title, revision, and selected pathway are included automatically. Your checklist, worksheet values, and private notes are not sent. {GENERAL_INQUIRY_PRIVACY}</p>
        <fieldset disabled={status === 'sending'} className="space-y-3">
          <label className="block font-semibold">Feedback Category
            <select ref={categoryInput} name="category" required defaultValue="" className={inputClass}>
              <option value="" disabled>Select a Category</option>
              {categories.map(category => <option key={category} value={category}>{guideTitleCase(category)}</option>)}
            </select>
          </label>
          <label className="block font-semibold">Feedback or Comments
            <textarea name="comments" required rows={4} maxLength={3000} className={`${inputClass} resize-y`} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0 font-semibold">Name <span className="font-normal">(optional)</span>
              <input name="name" type="text" autoComplete="name" maxLength={100} className={inputClass} />
            </label>
            <label className="block min-w-0 font-semibold">Email Address <span className="font-normal">(optional)</span>
              <input name="email" type="email" autoComplete="email" maxLength={254} className={inputClass} />
            </label>
          </div>
        </fieldset>
        <button type="submit" disabled={status === 'sending'} className={`${primaryLink} disabled:cursor-wait`}>
          {status === 'sending' ? 'Sending…' : 'Send Feedback'}
        </button>
        <div role="status" className="font-medium">
          {status === 'success' && <p className="text-emerald-900">Thank you. Your feedback was sent.</p>}
          {status === 'empty' && <p className="text-red-800">Enter your feedback before sending.</p>}
          {status === 'error' && <p className="text-red-800">Feedback could not be sent. Your comments are still here; please try again.</p>}
        </div>
      </form>
    </div>
  </section>;
}
