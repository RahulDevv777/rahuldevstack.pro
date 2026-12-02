import { useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { education, profile } from '../data/content';
import {
  formatPhone,
  otpErrorMessage,
  sendOtp,
  verifyOtp,
} from '../lib/otp';

const CV_URL = `${import.meta.env.BASE_URL}Rahuldev_Muthamsetty_Resume.pdf`;
const CV_NAME = CV_URL.split('/').pop() ?? 'Rahuldev_Muthamsetty_Resume.pdf';
const CV_META = 'PDF · 29 KB · one page';

type PhoneStage = 'idle' | 'form' | 'sent' | 'revealed';

const LinkedinGlyph = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm6.5 0h3.8v1.7h.05c.53-.95 1.83-1.95 3.77-1.95C20.6 8.75 22 10.6 22 14v7h-4v-6.2c0-1.5-.03-3.4-2.1-3.4-2.1 0-2.4 1.6-2.4 3.3V21h-4V9Z" />
  </svg>
);

interface FloatingNavProps {
  page: number;
  menuIndex: number;
  hidden: boolean;
  onNavigate: (page: number, menuIndex?: number) => void;
}

const SECTIONS = [
  { label: 'About', index: 0 },
  { label: 'Projects', index: 1 },
  { label: 'Education', index: 2 },
  { label: 'Skills', index: 3 },
];

export const FloatingNav = ({
  page,
  menuIndex,
  hidden,
  onNavigate,
}: FloatingNavProps) => {
  const menuActive = page === 1 ? menuIndex : -1;
  const showMenuKey = page === 2;
  const activeSection = hidden ? -1 : menuActive;
  const assetsActive = page === 2 || (page === 1 && menuIndex === 4);
  const contactActive = page === 3;

  return (
    <nav
      className={`site-nav ${hidden || page === 0 ? 'is-hidden' : ''}`}
      aria-label="Portfolio pages"
    >
      {showMenuKey ? (
        <button
          type="button"
          className="nav-brand"
          onClick={() => onNavigate(1, 4)}
          aria-label="Back to the sections"
        >
          <span aria-hidden="true">↑</span> menu
        </button>
      ) : (
        <button
          type="button"
          className="nav-brand"
          onClick={() => onNavigate(0)}
          aria-label="Rahuldev Muthamsetty — back to the top"
        >
          RM
        </button>
      )}

      <span className="nav-rule" aria-hidden="true" />

      {SECTIONS.map((section) => (
        <button
          key={section.label}
          type="button"
          className={`nav-link ${activeSection === section.index ? 'is-active' : ''}`}
          aria-current={activeSection === section.index ? 'true' : undefined}
          onClick={() => onNavigate(1, section.index)}
        >
          {section.label}
        </button>
      ))}

      <button
        type="button"
        className={`nav-link ${assetsActive ? 'is-active' : ''}`}
        aria-current={assetsActive ? 'true' : undefined}
        onClick={() => onNavigate(2)}
      >
        Assets
      </button>

      <button
        type="button"
        className={`nav-link ${contactActive ? 'is-active' : ''}`}
        aria-current={contactActive ? 'true' : undefined}
        onClick={() => onNavigate(3)}
      >
        Contact
      </button>
    </nav>
  );
};

interface ContactPageProps {
  active: boolean;
}

const STATUS = [
  { label: 'Currently', value: 'Java full stack' },
  { label: 'Next', value: 'Data structures & algorithms' },
  { label: 'Open to', value: 'Adapt and learn new things' },
];

const MARQUEE = Array.from(
  new Set([
    'Java full stack',
    'Data structures & algorithms',
    'Open to relocation',
    ...profile.competencies,
    ...profile.languages.map((language) => language.name),
    ...education.map((entry) => entry.institution),
    ...education.map((entry) => entry.qualification),
  ]),
);

export const ContactPage = ({ active }: ContactPageProps) => {
  const [copied, setCopied] = useState(false);
  const [phoneStage, setPhoneStage] = useState<PhoneStage>('idle');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorEmail, setVisitorEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [requestId, setRequestId] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [revealedPhone, setRevealedPhone] = useState('');
  const [phoneCopied, setPhoneCopied] = useState(false);

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phoneBusy) return;
    setPhoneError('');
    setPhoneBusy(true);
    try {
      const result = await sendOtp(visitorPhone, visitorEmail);
      setRequestId(result.requestId);
      setOtpCode('');
      setPhoneStage('sent');
    } catch (error) {
      setPhoneError(otpErrorMessage(error));
    } finally {
      setPhoneBusy(false);
    }
  };

  const confirmCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phoneBusy) return;
    setPhoneError('');
    setPhoneBusy(true);
    try {
      const result = await verifyOtp(requestId, otpCode);
      setRevealedPhone(result.phone);
      setPhoneStage('revealed');
    } catch (error) {
      setPhoneError(otpErrorMessage(error));
    } finally {
      setPhoneBusy(false);
    }
  };

  const copyPhone = () => {
    navigator.clipboard
      ?.writeText(revealedPhone)
      .then(() => {
        setPhoneCopied(true);
        window.setTimeout(() => setPhoneCopied(false), 2200);
      })
      .catch(() => undefined);
  };

  const copyEmail = () => {
    navigator.clipboard
      ?.writeText(profile.email)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      })
      .catch(() => undefined);
  };

  return (
    <section
      id="contact"
      className={`panel contact-page ${active ? 'is-active' : ''}`}
      aria-labelledby="contact-heading"
      inert={active ? undefined : true}
    >
      <div className="contact-inner">
        <header className="contact-head">
          <span className="contact-eyebrow">
            <span className="contact-dot" aria-hidden="true" />
            Open to opportunities
          </span>
          <h2 id="contact-heading" className="contact-title">
            Let&rsquo;s connect.
          </h2>
          <p className="contact-lede">
            Java full stack in progress. Data structures and algorithms next.
            Real products in between — I&rsquo;d like the next one to be with
            your team.
          </p>
          <div className="contact-status">
            {STATUS.map((item) => (
              <span className="contact-status-item" key={item.label}>
                <span className="contact-status-label">{item.label}</span>
                <span className="contact-status-value">{item.value}</span>
              </span>
            ))}
          </div>
        </header>

        <div className="contact-cards">
          <article
            className="contact-card"
            style={{ '--d': '0ms' } as CSSProperties}
          >
            <div className="cc-top">
              <span className="cc-icon">
                <Mail size={18} strokeWidth={1.7} />
              </span>
              <h3 className="cc-title">Email</h3>
              <p className="cc-desc">
                Fastest way to reach me for interview invites, role details, or
                a quick question.
              </p>
              <span className="cc-value">{profile.email}</span>
            </div>
            <div className="cc-actions">
              <a
                className="c-btn c-btn-primary"
                href={`mailto:${profile.email}`}
              >
                <Mail size={14} strokeWidth={1.8} />
                <span>Send email</span>
              </a>
              <button
                type="button"
                className="c-btn c-btn-ghost"
                onClick={copyEmail}
                aria-label="Copy email address to clipboard"
              >
                {copied ? (
                  <Check size={14} strokeWidth={2} />
                ) : (
                  <Copy size={14} strokeWidth={1.8} />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </article>

          <article
            className="contact-card"
            style={{ '--d': '110ms' } as CSSProperties}
          >
            <div className="cc-top">
              <span className="cc-icon">
                <LinkedinGlyph />
              </span>
              <h3 className="cc-title">LinkedIn</h3>
              <p className="cc-desc">
                The full background — projects, coursework, and the people
                I&rsquo;ve built with.
              </p>
              <span className="cc-value">{profile.linkedin}</span>
            </div>
            <div className="cc-actions">
              <a
                className="c-btn c-btn-primary c-btn-wide"
                href={profile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <LinkedinGlyph />
                <span>Connect on LinkedIn</span>
                <ArrowUpRight size={14} strokeWidth={1.8} className="c-btn-end" />
              </a>
            </div>
          </article>

          <article
            className="contact-card"
            style={{ '--d': '220ms' } as CSSProperties}
          >
            <div className="cc-top">
              <span className="cc-icon">
                <Phone size={18} strokeWidth={1.7} />
              </span>
              <h3 className="cc-title">Phone</h3>
              <p className="cc-desc">
                Protected number. Verify with a one-time code and it unlocks for
                this visit.
              </p>
              <span className="cc-value">
                {phoneStage === 'revealed' ? (
                  <a className="cc-phone" href={`tel:${revealedPhone}`}>
                    {formatPhone(revealedPhone)}
                  </a>
                ) : (
                  <span className="cc-phone-locked">
                    +91 &bull;&bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull;&bull;
                  </span>
                )}
              </span>
            </div>

            {phoneStage === 'idle' ? (
              <div className="cc-actions">
                <button
                  type="button"
                  className="c-btn c-btn-primary"
                  onClick={() => {
                    setPhoneError('');
                    setPhoneStage('form');
                  }}
                >
                  <ShieldCheck size={14} strokeWidth={1.8} />
                  <span>Reveal number</span>
                </button>
              </div>
            ) : null}

            {phoneStage === 'form' ? (
              <form className="cc-form" onSubmit={requestCode}>
                <label className="cc-field">
                  <span>Your phone</span>
                  <input
                    className="cc-input"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+91 98765 43210"
                    value={visitorPhone}
                    onChange={(event) => setVisitorPhone(event.target.value)}
                    required
                  />
                </label>
                <label className="cc-field">
                  <span>Your email</span>
                  <input
                    className="cc-input"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    value={visitorEmail}
                    onChange={(event) => setVisitorEmail(event.target.value)}
                    required
                  />
                </label>
                <div className="cc-actions">
                  <button
                    type="submit"
                    className="c-btn c-btn-primary"
                    disabled={phoneBusy}
                  >
                    <Mail size={14} strokeWidth={1.8} />
                    <span>{phoneBusy ? 'Sending code…' : 'Send code'}</span>
                  </button>
                  <button
                    type="button"
                    className="c-btn c-btn-ghost"
                    onClick={() => {
                      setPhoneError('');
                      setPhoneStage('idle');
                    }}
                  >
                    Cancel
                  </button>
                </div>
                <p className="cc-note">
                  The 6-digit code goes to your email. Your number is logged to
                  keep this line spam-free.
                </p>
                {phoneError ? (
                  <p className="cc-error" role="alert">
                    {phoneError}
                  </p>
                ) : null}
              </form>
            ) : null}

            {phoneStage === 'sent' ? (
              <form className="cc-form" onSubmit={confirmCode}>
                <label className="cc-field">
                  <span>6-digit code</span>
                  <input
                    className="cc-input cc-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otpCode}
                    onChange={(event) =>
                      setOtpCode(event.target.value.replace(/\D/g, ''))
                    }
                    required
                  />
                </label>
                <div className="cc-actions">
                  <button
                    type="submit"
                    className="c-btn c-btn-primary"
                    disabled={phoneBusy}
                  >
                    <Check size={14} strokeWidth={2} />
                    <span>{phoneBusy ? 'Checking…' : 'Verify & reveal'}</span>
                  </button>
                  <button
                    type="button"
                    className="c-btn c-btn-ghost"
                    onClick={() => {
                      setPhoneError('');
                      setPhoneStage('form');
                    }}
                  >
                    Change
                  </button>
                </div>
                <p className="cc-note">
                  Code sent to {visitorEmail}. It expires in 10 minutes.
                </p>
                {phoneError ? (
                  <p className="cc-error" role="alert">
                    {phoneError}
                  </p>
                ) : null}
              </form>
            ) : null}

            {phoneStage === 'revealed' ? (
              <div className="cc-actions">
                <a
                  className="c-btn c-btn-primary"
                  href={`tel:${revealedPhone}`}
                >
                  <Phone size={14} strokeWidth={1.8} />
                  <span>Call</span>
                </a>
                <button
                  type="button"
                  className="c-btn c-btn-ghost"
                  onClick={copyPhone}
                  aria-label="Copy phone number to clipboard"
                >
                  {phoneCopied ? (
                    <Check size={14} strokeWidth={2} />
                  ) : (
                    <Copy size={14} strokeWidth={1.8} />
                  )}
                  <span>{phoneCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ) : null}
          </article>
        </div>

        <div className="cv-strip" style={{ '--d': '360ms' } as CSSProperties}>
          <div className="cv-strip-info">
            <span className="cc-icon">
              <FileText size={18} strokeWidth={1.7} />
            </span>
            <div>
              <div className="cv-strip-title">
                Official resume document (PDF)
              </div>
              <div className="cv-strip-meta">
                {CV_NAME} · {CV_META} · verified for recruiters
              </div>
            </div>
          </div>
          <div className="cv-strip-actions">
            <a
              className="c-btn c-btn-ghost"
              href={CV_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText size={14} strokeWidth={1.8} />
              <span>View CV</span>
            </a>
            <a className="c-btn c-btn-primary" href={CV_URL} download={CV_NAME}>
              <Download size={14} strokeWidth={1.8} />
              <span>Download resume</span>
            </a>
          </div>
        </div>
      </div>

      {/* Endless resume ticker — the CV's own words, looping under the page. */}
      <div className="contact-marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div className="marquee-group" key={copy}>
              {MARQUEE.map((item) => (
                <span className="marquee-cell" key={`${copy}-${item}`}>
                  <span className="marquee-item">{item}</span>
                  <span className="marquee-sep" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
