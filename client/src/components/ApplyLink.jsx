import { ArrowUpRight, Mail } from 'lucide-react';
import { useToast } from './Toast.jsx';
import { cx } from './ui.jsx';
import { BEFORE_APPLIED, siteName } from '../lib/apply.js';

const STYLES = {
  primary: 'h-10 px-4 text-sm bg-accent text-white hover:bg-[#9a8cf8] shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]',
  secondary: 'h-8 px-3 text-[14px] border border-line-strong bg-raised text-fg hover:bg-[#1e1e22] hover:border-[#36363d]',
  compact: 'h-7 px-2.5 text-xs border border-line-strong text-fg-2 hover:border-accent/50 hover:text-fg hover:bg-accent/[0.06]',
};

/**
 * Opens the posting (or a pre-addressed email) in a new tab. You submit the application
 * on the employer's site yourself; afterwards we offer to mark the role as Applied.
 */
export default function ApplyLink({ job, onMarkApplied, variant = 'compact', email, className }) {
  const toast = useToast();
  const href = email ? email.href : job.url;
  if (!href) return <span className="text-xs text-fg-4">No link</span>;

  const via = email ? 'email' : siteName(job.url);

  function afterOpen() {
    if (!onMarkApplied || !BEFORE_APPLIED.includes(job.status)) return;
    toast({
      title: `Opened ${via === 'email' ? 'your email app' : via}`,
      description: `Once you've submitted your application for ${job.title}, mark it here.`,
      action: { label: 'Mark as Applied', onClick: onMarkApplied },
    });
  }

  return (
    <a
      href={href}
      target={email ? undefined : '_blank'}
      rel="noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        afterOpen();
      }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors',
        STYLES[variant],
        className,
      )}
    >
      {email ? <Mail className="size-3.5" /> : null}
      {variant === 'compact' ? via : email ? `Email ${email.address}` : `Apply on ${via}`}
      {!email && <ArrowUpRight className="size-3.5" />}
    </a>
  );
}
