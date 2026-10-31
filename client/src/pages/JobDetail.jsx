import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Brain, Building2, ExternalLink, MapPin, Monitor, Trash2 } from 'lucide-react';
import { useApi } from '../hooks/useApi.js';
import { api } from '../api/client.js';
import { StatusSelect } from './Jobs.jsx';
import { Button, Card, CardHeader, ErrorNote, MatchBadge, Spinner, StatusBadge, inputClass } from '../components/ui.jsx';
import { formatDate, timeAgo } from '../lib/format.js';

export default function JobDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: job, error, reload } = useApi(`/jobs/${id}`);
  const [notes, setNotes] = useState('');
  const [saveState, setSaveState] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (job) setNotes(job.notes || '');
  }, [job]);

  if (error) return <ErrorNote message={error} />;
  if (!job)
    return (
      <div className="grid place-items-center py-24">
        <Spinner />
      </div>
    );

  async function update(body) {
    setActionError('');
    try {
      await api(`/jobs/${job.id}`, { method: 'PATCH', body });
      await reload();
      return true;
    } catch (e) {
      setActionError(e.message);
      return false;
    }
  }

  async function saveNotes() {
    setSaveState('Saving…');
    setSaveState((await update({ notes })) ? 'Saved' : '');
  }

  async function remove() {
    if (!confirm(`Delete "${job.title}" at ${job.company}? This cannot be undone.`)) return;
    await api(`/jobs/${job.id}`, { method: 'DELETE' });
    navigate('/jobs');
  }

  const meta = [
    { icon: Building2, value: job.company },
    { icon: MapPin, value: job.location },
    { icon: Monitor, value: job.work_mode },
    { icon: Banknote, value: job.salary },
  ].filter((m) => m.value);

  return (
    <>
      <Link to="/jobs" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
        <ArrowLeft className="size-4" /> Back to tracker
      </Link>

      <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-white">{job.title}</h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {meta.map(({ icon: Icon, value }) => (
              <span key={value} className="inline-flex items-center gap-1.5">
                <Icon className="size-4" /> {value}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusSelect value={job.status} onChange={(status) => update({ status })} />
          {job.url && (
            <a href={job.url} target="_blank" rel="noreferrer">
              <Button variant="secondary" icon={ExternalLink}>
                Open posting
              </Button>
            </a>
          )}
          <Button variant="danger" icon={Trash2} onClick={remove} aria-label="Delete job" />
        </div>
      </header>

      <div className="mb-4">
        <ErrorNote message={actionError} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="AI match analysis" action={<MatchBadge score={job.score} showLabel />} />
            <div className="flex items-start gap-3 p-5 text-sm text-muted">
              <Brain className="mt-0.5 size-5 shrink-0 text-accent" />
              {job.match ? (
                <p>{job.match.summary}</p>
              ) : (
                <p>Not analysed yet. AI scoring against your master profile is connected in Stage 7.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Job description" />
            <div className="p-5">
              {job.description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{job.description}</p>
              ) : (
                <p className="text-sm text-muted">No description saved. Paste it in so the AI can score this job properly.</p>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Notes" subtitle="Recruiter contacts, interview dates, follow-ups" />
            <div className="space-y-3 p-5">
              <textarea
                className={`${inputClass} min-h-32`}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setSaveState('');
                }}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">{saveState}</span>
                <Button variant="secondary" onClick={saveNotes} disabled={notes === (job.notes || '')}>
                  Save notes
                </Button>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Status history" subtitle={`Added ${formatDate(job.created_at)}`} />
            <ol className="space-y-4 p-5">
              {job.history.map((h) => (
                <li key={h.id} className="flex items-start justify-between gap-3">
                  <div>
                    <StatusBadge status={h.to_status} />
                    {h.note && <p className="mt-1 text-xs text-muted">{h.note}</p>}
                  </div>
                  <span className="whitespace-nowrap text-xs text-muted">{timeAgo(h.created_at)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
