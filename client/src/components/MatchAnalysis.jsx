import { useState } from 'react';
import { Check, Minus, RefreshCw, Sparkles, X } from 'lucide-react';
import { Button, Panel, PanelHeader, cx } from './ui.jsx';
import { MatchRing } from './Match.jsx';
import { useToast } from './Toast.jsx';
import { api } from '../api/client.js';
import { aiErrorToast } from '../lib/aiErrors.js';
import { matchTier } from '../lib/constants.js';
import { timeAgo } from '../lib/format.js';

const MIN_DESCRIPTION = 80;

const RECOMMENDATION_TONE = {
  Apply: 'bg-success',
  'Apply with preparation': 'bg-info',
  'Low priority': 'bg-warning',
  Skip: 'bg-danger',
};
const RISK_TONE = { low: 'text-success', medium: 'text-warning', high: 'text-danger', unknown: 'text-fg-3' };
const SKILL_ICON = {
  matched: { icon: Check, className: 'bg-success/15 text-success', label: 'Matched' },
  partial: { icon: Minus, className: 'bg-warning/15 text-warning', label: 'Partial' },
  missing: { icon: X, className: 'bg-danger/15 text-danger', label: 'Missing' },
};

export default function MatchAnalysis({ job, onAnalysed }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const m = job.match;
  const hasDescription = (job.description || '').trim().length >= MIN_DESCRIPTION;

  async function analyse() {
    setLoading(true);
    try {
      const result = await api(`/ai/match/${job.id}`, { method: 'POST' });
      await onAnalysed();
      toast({ title: `Scored ${result.score}% · ${result.category}`, description: result.recommendation, tone: 'success' });
    } catch (err) {
      aiErrorToast(toast, err);
    } finally {
      setLoading(false);
    }
  }

  if (!m) {
    return (
      <Panel>
        <PanelHeader title="Match analysis" description="Scored against your master profile" />
        <div className="flex flex-col items-start gap-3 p-4">
          <p className="max-w-lg text-[13px] leading-relaxed text-fg-3">
            {hasDescription
              ? 'The AI reads this posting like a hiring manager: which requirements you meet, where you fall short, whether to expect a live coding test, and whether to apply.'
              : 'Paste the full job description into this role first. The analysis is only as good as the posting it reads.'}
          </p>
          <Button variant="primary" size="sm" icon={Sparkles} loading={loading} disabled={!hasDescription} onClick={analyse}>
            {loading ? 'Analysing…' : 'Analyse match'}
          </Button>
        </div>
      </Panel>
    );
  }

  const tier = matchTier(m.score);
  return (
    <Panel>
      <PanelHeader
        title="Match analysis"
        description={`Analysed ${timeAgo(m.analysed_at)}`}
        action={
          <Button size="sm" variant="ghost" icon={RefreshCw} loading={loading} onClick={analyse}>
            Re-analyse
          </Button>
        }
      />

      <div className="grid gap-px border-b border-line bg-line sm:grid-cols-[auto_1fr_1fr_1fr]">
        <div className="flex items-center gap-3 bg-surface px-4 py-3.5">
          <MatchRing score={m.score} size={44} />
          <div className="leading-tight">
            <div className="text-xs text-fg-3">Score</div>
            <div className="text-[13px] font-medium text-fg">{tier?.label}</div>
          </div>
        </div>
        <Fact label="Recommendation">
          <span className="inline-flex items-center gap-2">
            <span className={cx('size-1.5 rounded-full', RECOMMENDATION_TONE[m.recommendation])} />
            {m.recommendation}
          </span>
        </Fact>
        <Fact label="Level fit">{m.seniority_fit}</Fact>
        <Fact label="Live-coding risk">
          <span className={cx('capitalize', RISK_TONE[m.live_coding_risk?.level])}>{m.live_coding_risk?.level}</span>
        </Fact>
      </div>

      <div className="space-y-5 p-4">
        <div>
          <p className="max-w-[72ch] text-[14px] leading-relaxed text-fg">{m.summary}</p>
          <p className="mt-2 max-w-[72ch] text-[13px] leading-relaxed text-fg-3">{m.recommendation_reason}</p>
        </div>

        {m.required_skills?.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-medium text-fg-2">Requirements</h3>
            <ul className="divide-y divide-line rounded-md border border-line">
              {m.required_skills.map((s) => {
                const meta = SKILL_ICON[s.status] ?? SKILL_ICON.missing;
                return (
                  <li key={s.skill} className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 px-3 py-2.5 sm:grid-cols-[auto_180px_1fr]">
                    <span className={cx('mt-0.5 grid size-4 place-items-center rounded-full', meta.className)} title={meta.label}>
                      <meta.icon className="size-2.5" strokeWidth={3} />
                    </span>
                    <span className="text-[13px] text-fg">{s.skill}</span>
                    <span className="col-start-2 text-xs leading-relaxed text-fg-3 sm:col-start-3">{s.evidence}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <List title="Strengths" items={m.strengths} dot="bg-success" />
          <List title="Gaps" items={m.gaps} dot="bg-warning" />
        </div>

        <List title="Why a recruiter might say no" items={m.rejection_risks} dot="bg-danger" />

        {m.live_coding_risk?.evidence && (
          <p className="rounded-md border border-line bg-canvas/40 px-3 py-2.5 text-xs leading-relaxed text-fg-3">
            <span className="text-fg-2">Technical assessment: </span>
            {m.live_coding_risk.evidence}
          </p>
        )}
      </div>
    </Panel>
  );
}

function Fact({ label, children }) {
  return (
    <div className="bg-surface px-4 py-3.5 leading-tight">
      <div className="text-xs text-fg-3">{label}</div>
      <div className="mt-1 text-[13px] text-fg">{children}</div>
    </div>
  );
}

function List({ title, items, dot }) {
  if (!items?.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-xs font-medium text-fg-2">{title}</h3>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[13px] leading-relaxed text-fg-2">
            <span className={cx('mt-[7px] size-1.5 shrink-0 rounded-full', dot)} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
