import { useState } from 'react';
import { Page } from '../components/Layout.jsx';
import { Button, ErrorNote, Eyebrow, Skeleton, cx } from '../components/ui.jsx';
import { useApi } from '../hooks/useApi.js';
import { api } from '../api/client.js';

export default function Settings() {
  const { data: h, error } = useApi('/health');
  const [test, setTest] = useState({ state: 'idle', message: '' });

  async function testAI() {
    setTest({ state: 'loading', message: '' });
    try {
      const { provider, model } = await api('/ai/ping', { method: 'POST' });
      setTest({ state: 'ok', message: `Working · ${provider} ${model} responded` });
    } catch (err) {
      setTest({ state: 'error', message: err.message });
    }
  }

  return (
    <Page title="Settings" width="max-w-[860px]">
      <Eyebrow>Workspace</Eyebrow>
      <h2 className="mt-2 mb-8 text-[30px] font-semibold tracking-[-0.02em] text-fg">Settings</h2>
      <ErrorNote message={error} className="mb-6" />

      <Section title="Connections" description="Keys live in server/.env and never reach the browser.">
        <Item label={h ? `AI · ${h.ai.provider}` : 'AI'} hint="Match scoring, tailoring, cover letters and the advisor.">
          {h ? (
            <div className="flex items-center gap-3">
              <Status ok={h.ai.configured} text={h.ai.configured ? `Key set · ${h.ai.model}` : `Add ${h.ai.keyName}`} />
              {h.ai.configured && (
                <Button size="sm" loading={test.state === 'loading'} onClick={testAI}>
                  Test
                </Button>
              )}
            </div>
          ) : (
            <Skeleton className="h-4 w-32" />
          )}
        </Item>
        {test.message && (
          <div className={cx('px-4 py-3 text-xs leading-relaxed', test.state === 'ok' ? 'text-success' : 'text-[#e48b85]')}>{test.message}</div>
        )}
        <Item label="Job discovery (JSearch)" hint="Live listings from Google for Jobs via OpenWeb Ninja (or RapidAPI).">
          {h ? <Status ok={h.jobSearch === 'configured'} text={h.jobSearch === 'configured' ? 'Connected' : 'Add OPENWEBNINJA_API_KEY'} /> : <Skeleton className="h-4 w-32" />}
        </Item>
      </Section>

      <Section title="Data" description="Everything is stored locally on this computer and excluded from git.">
        <Item label="Database">{h ? <Path value={h.databasePath} /> : <Skeleton className="h-4 w-48" />}</Item>
        <Item label="Master profile" hint="Read-only in the app. Edit the file to correct anything.">
          {h ? <Path value={h.profilePath} /> : <Skeleton className="h-4 w-48" />}
        </Item>
        <Item label="Tracked roles">{h ? <span className="tabular font-mono text-[14px] text-fg">{h.jobs}</span> : <Skeleton className="h-4 w-8" />}</Item>
      </Section>

      <Section title="Application safety" description="Fixed rules. They cannot be switched off.">
        {[
          ['Approval before submitting', 'Nothing is sent to an employer until you review and approve it.'],
          ['No CAPTCHA or login bypass', 'Automation stops at any CAPTCHA, sign-in wall or anti-bot check.'],
          ['No invented experience', 'Tailored documents may only reword what is in your master profile.'],
          ['Permitted sources only', 'Official APIs and pages you open yourself. No platform scraping.'],
        ].map(([label, hint]) => (
          <Item key={label} label={label} hint={hint}>
            <Status ok text="Enforced" />
          </Item>
        ))}
      </Section>
    </Page>
  );
}

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <h3 className="text-[14px] font-medium text-fg">{title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-fg-3">{description}</p>
      </div>
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">{children}</div>
    </section>
  );
}

function Item({ label, hint, children }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="text-[14px] text-fg">{label}</div>
        {hint && <div className="text-xs text-fg-3">{hint}</div>}
      </div>
      <div className="min-w-0 shrink-0">{children}</div>
    </div>
  );
}

function Status({ ok, text }) {
  return (
    <span className="inline-flex items-center gap-2 text-[14px] text-fg-2">
      <span className={cx('size-1.5 rounded-full', ok ? 'bg-success' : 'bg-warning')} />
      {text}
    </span>
  );
}

function Path({ value }) {
  return <code className="block max-w-[340px] truncate rounded bg-raised px-2 py-1 font-mono text-[12px] text-fg-2" title={value}>{value}</code>;
}
