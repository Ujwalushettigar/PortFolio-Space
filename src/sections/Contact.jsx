import { useState } from 'react';
import { CONTACT_DATA } from '../data/portfolio';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT_ENDPOINT = import.meta.env.VITE_CONTACT_ENDPOINT?.trim() || '';

export default function Contact({ accentColor = '#60a5fa' }) {
  const [formState, setFormState] = useState({
    name: '',
    email: '',
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: 'idle', text: '' });
  const [copied, setCopied] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!formState.name.trim()) {
      nextErrors.name = 'Please enter your name.';
    }
    if (!formState.email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(formState.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (formState.message.trim().length < 10) {
      nextErrors.message = 'Please enter a message of at least 10 characters.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const buildMailtoHref = () => {
    const subject = encodeURIComponent(
      `[Portfolio Contact] Message from ${formState.name.trim() || 'Visitor'}`
    );
    const body = encodeURIComponent(
      `Name: ${formState.name.trim()}\nEmail: ${formState.email.trim()}\n\n${formState.message.trim()}`
    );
    return `mailto:${CONTACT_DATA.email}?subject=${subject}&body=${body}`;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    if (CONTACT_ENDPOINT) {
      setStatus({ type: 'submitting', text: 'Sending message…' });
      try {
        const response = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            name: formState.name.trim(),
            email: formState.email.trim(),
            message: formState.message.trim(),
          }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        setStatus({
          type: 'success',
          text: 'Message sent successfully. Thank you for reaching out!',
        });
        setFormState({ name: '', email: '', message: '' });
        setErrors({});
      } catch {
        setStatus({
          type: 'error',
          text: 'Could not reach the form endpoint. Use “Open Email App” below to send directly.',
        });
      }
      return;
    }

    // No hosted endpoint configured: compose mailto fallback cleanly
    const href = buildMailtoHref();
    setStatus({
      type: 'fallback',
      text: 'Direct email draft prepared — click “Open Email App” below or copy the email address.',
    });
    window.location.href = href;
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_DATA.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatus({
        type: 'error',
        text: `Copy unavailable in this browser — email is ${CONTACT_DATA.email}.`,
      });
    }
  };

  const updateField = (field) => (event) => {
    const value = event.target.value;
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-200">
      <p className="text-sm text-slate-300">{CONTACT_DATA.invitation}</p>

      {/* Direct Email & Copy Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/65 px-3.5 py-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-slate-400">
            Direct Email
          </div>
          <a
            href={`mailto:${CONTACT_DATA.email}`}
            className="mt-0.5 block truncate font-mono text-sm font-medium text-white hover:underline"
          >
            {CONTACT_DATA.email}
          </a>
        </div>
        <button
          type="button"
          onClick={handleCopyEmail}
          className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-blue-300/50 hover:bg-blue-400/15"
        >
          {copied ? 'Copied' : 'Copy Email'}
        </button>
      </div>

      {/* Validated Contact Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label="Contact Ujwal U Shettigar"
        className="space-y-3 rounded-xl border border-white/10 bg-slate-950/60 p-4"
      >
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1 block text-xs font-medium text-slate-300"
          >
            Name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            value={formState.name}
            onChange={updateField('name')}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
            placeholder="Your name"
            className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          {errors.name && (
            <p id="contact-name-error" className="mt-1 text-xs text-rose-300">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="mb-1 block text-xs font-medium text-slate-300"
          >
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            value={formState.email}
            onChange={updateField('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          {errors.email && (
            <p id="contact-email-error" className="mt-1 text-xs text-rose-300">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-message"
            className="mb-1 block text-xs font-medium text-slate-300"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={3}
            value={formState.message}
            onChange={updateField('message')}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'contact-message-error' : undefined}
            placeholder="Write a brief message…"
            className="w-full resize-y rounded-lg border border-white/15 bg-slate-900/90 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          {errors.message && (
            <p id="contact-message-error" className="mt-1 text-xs text-rose-300">
              {errors.message}
            </p>
          )}
        </div>

        {status.text && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-lg border px-3 py-2 text-xs ${
              status.type === 'success'
                ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-200'
                : status.type === 'error'
                  ? 'border-rose-400/35 bg-rose-400/10 text-rose-200'
                  : 'border-blue-400/35 bg-blue-400/10 text-blue-100'
            }`}
          >
            {status.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={status.type === 'submitting'}
            style={{ borderColor: `${accentColor}88` }}
            className="rounded-lg border bg-blue-500/20 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500/30 disabled:opacity-50"
          >
            {status.type === 'submitting'
              ? 'Sending…'
              : CONTACT_ENDPOINT
                ? 'Send Message'
                : 'Send via Email App'}
          </button>

          <a
            href={buildMailtoHref()}
            className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.1]"
          >
            Open Email App ↗
          </a>
        </div>
      </form>

      {/* Social & Coding Profiles */}
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          External Channels
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CONTACT_DATA.links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 transition hover:border-blue-300/45 hover:bg-white/[0.06]"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white">
                  {link.label}
                </div>
                <div className="truncate font-mono text-xs text-slate-400">
                  {link.value}
                </div>
              </div>
              <span className="ml-2 shrink-0 text-xs text-slate-400">↗</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
