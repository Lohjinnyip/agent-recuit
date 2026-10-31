import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import ApplyLink from '../components/ApplyLink.jsx';
import { extractEmails, mailtoLink, siteName } from '../lib/apply.js';
import { Page } from '../components/Layout.jsx';
import { Button, ErrorNote, IconButton, Input, Panel, PanelHeader, Skeleton, Textarea, cx } from '../components/ui.jsx';
import { StatusDot, StatusMenu } from '../components/Status.jsx';
import { MatchRing } from '../components/Match.jsx';
import CompanyMark from '../components/CompanyMark.jsx';
import Modal from '../components/Modal.jsx';
import MatchAnalysis from '../components/MatchAnalysis.jsx';
import JobDocuments from '../components/JobDocuments.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../components/Toast.jsx';
import { api } from '../api/client.js';
import { matchTier, nextAction } from '../lib/constants.js';
import { formatDate, timeAgo } from '../lib/format.js';

const SOURCES = { manual: 'Added manually', jsearch: 'Job Discovery' };

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: job, error, reload } = useApi(`/jobs/${id}`);
  const { data: profile } = useApi('/profile');
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (job) setNotes(job.notes || '');
  }, [job]);

  async function update(body, message) {
    try {
      await api(`/jobs/${id}`, { method: 'PATCH', body });
      await reload();
      if (message) toast({ title: message, tone: 'success' });
    } catch (e) {
      toast({ title: 'Update failed', description: e.message, tone: 'error' });
    }
  }

  async function remove() {
    await api(`/jobs/${id}`, { method: 'DELETE' });
    toast({ title: 'Role deleted', description: `${job.title} · ${job.company}` });
    navigate('/jobs');
  }

  const back = (
    <Link to="/jobs" className="inline-flex items-center gap-1.5 text-fg-3 transition-colors hover:text-fg">
      <ArrowLeft className="size-3.5" /> Applications
    </Link>
  );

  if (error)
    return (
      <Page title={back}>
        <ErrorNote message={error} />
      </Page>
    );

  if (!job)
    return (
      <Page title={back}>
        <Skeleton className="mb-3 h-8 w-96" />
        <Skeleton className="mb-8 h-4 w-64" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-96 rounded-lg lg:col-span-2" />
          <Skeleton className="h-96 rounded-lg" />
        </div>
      </Page>
    );

  const next = nextAction(job);
  const tier = matchTier(job.score);
  const meta = [job.location, job.work_mode !== job.location && job.work_mode, job.salary].filter(Boolean);
  const emails = extractEmails(job.description);

  return (
    <Page
      title={back}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete role" onClick={() => setConfirmDelete(true)} className="hover:text-danger" />
        </>
      }
    >
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start">
        <CompanyMark name={job.company} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="text-[14px] text-fg-2">{job.company}</div>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-fg">{job.title}</h2>
          {meta.length > 0 && <div className="mt-2 text-[14px] text-fg-3">{meta.join('  ·  ')}</div>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ApplyLink job={job} variant="primary" onMarkApplied={() => update({ status: 'Applied' }, 'Marked as Applied')} />
            {emails.map((address) => (
              <ApplyLink
                key={address}
                job={job}
                variant="secondary"
                email={{ address, href: mailtoLink(address, job, profile?.name) }}
                onMarkApplied={() => update({ status: 'Applied' }, 'Marked as Applied')}
              />
            ))}
            {!job.url && emails.length === 0 && (
              <span className="text-[14px] text-fg-3">No link or email saved. Add the posting URL so you can apply from here.</span>
            )}
          </div>
          {job.url && emails.length === 0 && (
            <p className="mt-2 text-xs text-fg-4">No recruiter email in this posting. Apply through the {siteName(job.url)} page.</p>
          )}
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
          <MatchRing score={job.score} size={40} />
          <div className="pr-1 leading-tight">
            <div className="text-xs text-fg-3">Match</div>
            <div className="text-[14px] font-medium text-fg">{tier ? tier.label : 'Not scored'}</div>
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <MatchAnalysis job={job} onAnalysed={reload} />

          <Panel>
            <PanelHeader title="Job description" />
            <div className="p-4">
              {job.description ? (
                <div className="max-w-[68ch] whitespace-pre-wrap text-[14px] leading-[1.7] text-fg-2">{job.description}</div>
              ) : (
                <p className="text-[14px] text-fg-3">No description saved. Paste the posting into the role so it can be scored.</p>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <JobDocuments job={job} onStatus={(status) => update({ status }, `Moved to ${status}`)} />

          <Panel>
            <PanelHeader title="Details" />
            <dl className="divide-y divide-line text-[14px]">
              <Row label="Status">
                <StatusMenu value={job.status} align="end" onChange={(status) => update({ status }, `Moved to ${status}`)} />
              </Row>
              <Row label="Next action">
                <span className={cx(next.tone === 'warning' ? 'text-warning' : next.tone === 'success' ? 'text-success' : 'text-fg-2')}>{next.label}</span>
              </Row>
              {job.status === 'Interview' && (
                <Row label="Interview">
                  <Input
                    type="datetime-local"
                    className="h-7 w-[188px] text-xs"
                    defaultValue={job.interview_at || ''}
                    onBlur={(e) => e.target.value !== (job.interview_at || '') && update({ interview_at: e.target.value }, 'Interview date saved')}
                  />
                </Row>
              )}
              <Row label="Applied">{job.applied_at ? formatDate(job.applied_at) : <span className="text-fg-4">—</span>}</Row>
              <Row label="Added">{formatDate(job.created_at)}</Row>
              {job.posted_at && <Row label="Posted">{formatDate(job.posted_at)}</Row>}
              {job.experience && <Row label="Experience">{job.experience}</Row>}
              <Row label="Source">{SOURCES[job.source] || job.source}</Row>
            </dl>
          </Panel>

          <Panel>
            <PanelHeader title="Notes" description="Contacts, dates, follow-ups" />
            <div className="space-y-2.5 p-3">
              <Textarea className="min-h-28" placeholder="Add a note…" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="flex justify-end">
                <Button size="sm" disabled={notes === (job.notes || '')} onClick={() => update({ notes }, 'Notes saved')}>
                  Save notes
                </Button>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="History" />
            <ol className="relative space-y-4 p-4 before:absolute before:top-6 before:bottom-6 before:left-[19px] before:w-px before:bg-line-strong">
              {job.history.map((h) => (
                <li key={h.id} className="relative flex items-start gap-3">
                  <span className="relative z-10 mt-1 grid size-2 place-items-center ring-4 ring-surface">
                    <StatusDot status={h.to_status} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] text-fg">{h.to_status}</div>
                    {h.note && <div className="text-xs text-fg-3">{h.note}</div>}
                  </div>
                  <span className="tabular shrink-0 font-mono text-[12px] text-fg-4">{timeAgo(h.created_at)}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      {confirmDelete && (
        <Modal
          title="Delete this role?"
          description={`${job.title} at ${job.company}, its notes and history will be removed. This can't be undone.`}
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button className="bg-danger text-white hover:bg-danger/90" onClick={remove}>
                Delete role
              </Button>
            </>
          }
        />
      )}
    </Page>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 px-4 py-1.5">
      <dt className="text-fg-3">{label}</dt>
      {/* no overflow clipping here: the status dropdown renders inside this cell */}
      <dd className="min-w-0 text-right text-fg-2">{children}</dd>
    </div>
  );
}
