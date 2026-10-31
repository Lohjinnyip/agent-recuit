import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Download, FileText, Mail, RefreshCw, Trash2 } from 'lucide-react';
import { Button, IconButton, Panel, PanelHeader, Skeleton } from './ui.jsx';
import Modal from './Modal.jsx';
import { useToast } from './Toast.jsx';
import { useApi } from '../hooks/useApi.js';
import { api } from '../api/client.js';
import { aiErrorToast } from '../lib/aiErrors.js';
import { timeAgo } from '../lib/format.js';

const MIN_DESCRIPTION = 80;

export default function JobDocuments({ job, onStatus }) {
  const toast = useToast();
  const { data: docs, reload } = useApi(`/documents?job_id=${job.id}`);
  const [busy, setBusy] = useState(null);
  const [letterId, setLetterId] = useState(null);
  const hasDescription = (job.description || '').trim().length >= MIN_DESCRIPTION;

  async function generate(kind) {
    setBusy(kind);
    try {
      const doc = await api(`/ai/${kind === 'resume' ? 'tailor' : 'cover-letter'}/${job.id}`, { method: 'POST' });
      await reload();
      if (kind === 'resume') {
        toast({
          title: `Tailored resume ready · ATS ${doc.ats.score}%`,
          description: doc.warnings.length ? `${doc.warnings.length} item(s) to review before sending.` : `Up from ${doc.ats.original_score}% for your original.`,
          tone: doc.warnings.length ? 'neutral' : 'success',
          action: ['Discovered', 'Shortlisted'].includes(job.status) ? { label: 'Mark Ready to Apply', onClick: () => onStatus('Ready to Apply') } : undefined,
        });
      } else {
        setLetterId(doc.id);
      }
    } catch (err) {
      aiErrorToast(toast, err);
    } finally {
      setBusy(null);
    }
  }

  async function remove(doc) {
    await api(`/documents/${doc.id}`, { method: 'DELETE' });
    reload();
    toast({ title: doc.kind === 'resume' ? 'Resume version deleted' : 'Cover letter deleted' });
  }

  return (
    <Panel>
      <PanelHeader title="Application documents" description="Generated from your master profile for this role" />
      <div className="flex flex-wrap gap-2 border-b border-line p-3">
        <Button size="sm" icon={FileText} loading={busy === 'resume'} disabled={!hasDescription || !!busy} onClick={() => generate('resume')}>
          {busy === 'resume' ? 'Tailoring…' : 'Tailor resume'}
        </Button>
        <Button size="sm" icon={Mail} loading={busy === 'cover'} disabled={!hasDescription || !!busy} onClick={() => generate('cover')}>
          {busy === 'cover' ? 'Writing…' : 'Cover letter'}
        </Button>
      </div>
      {!docs ? (
        <div className="space-y-2 p-3">
          <Skeleton className="h-9" />
        </div>
      ) : docs.length === 0 ? (
        <p className="px-4 py-3.5 text-xs leading-relaxed text-fg-3">
          {hasDescription ? 'Nothing generated yet.' : 'Add the full job description to enable tailoring.'}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {docs.map((d) => (
            <li key={d.id} className="group flex items-center gap-3 px-4 py-2.5">
              {d.kind === 'resume' ? <FileText className="size-4 shrink-0 text-fg-3" /> : <Mail className="size-4 shrink-0 text-fg-3" />}
              <div className="min-w-0 flex-1">
                {d.kind === 'resume' ? (
                  <Link to={`/resume?doc=${d.id}`} className="block truncate text-[14px] text-fg hover:underline">
                    Tailored resume
                  </Link>
                ) : (
                  <button onClick={() => setLetterId(d.id)} className="block truncate text-left text-[14px] text-fg hover:underline">
                    Cover letter
                  </button>
                )}
                <div className="text-xs text-fg-4">
                  {timeAgo(d.created_at)}
                  {d.ats_score != null && ` · ATS ${d.ats_score}%`}
                  {d.words != null && ` · ${d.words} words`}
                  {d.warnings > 0 && <span className="text-warning"> · {d.warnings} to review</span>}
                </div>
              </div>
              <a href={`/api/documents/${d.id}/pdf`} target="_blank" rel="noreferrer">
                <IconButton icon={Download} label="Download PDF" />
              </a>
              <IconButton icon={Trash2} label="Delete" onClick={() => remove(d)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-danger" />
            </li>
          ))}
        </ul>
      )}
      {letterId && <CoverLetterModal id={letterId} onClose={() => setLetterId(null)} onRegenerate={() => generate('cover')} regenerating={busy === 'cover'} />}
    </Panel>
  );
}

function CoverLetterModal({ id, onClose, onRegenerate, regenerating }) {
  const toast = useToast();
  const { data: doc } = useApi(`/documents/${id}`);
  const letter = doc?.letter;
  const plain = letter ? [letter.greeting, ...letter.paragraphs, letter.closing].join('\n\n') : '';

  return (
    <Modal
      title="Cover letter"
      description={doc ? `${doc.job.title} · ${doc.job.company} · ${doc.words} words` : undefined}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="sm" icon={RefreshCw} loading={regenerating} onClick={onRegenerate}>
            Regenerate
          </Button>
          <Button
            size="sm"
            icon={Copy}
            disabled={!letter}
            onClick={async () => {
              await navigator.clipboard.writeText(plain);
              toast({ title: 'Copied to clipboard', tone: 'success' });
            }}
          >
            Copy text
          </Button>
          <a href={`/api/documents/${id}/pdf`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="primary" icon={Download}>
              PDF
            </Button>
          </a>
        </>
      }
    >
      {!letter ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <article className="space-y-3.5 text-[15px] leading-relaxed text-fg-2">
          <p className="text-xs text-fg-3">Subject: {letter.subject}</p>
          <p>{letter.greeting}</p>
          {letter.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p>{letter.closing}</p>
          <p className="text-xs text-fg-4">Read it through and adjust anything that doesn't sound like you before sending.</p>
        </article>
      )}
    </Modal>
  );
}
