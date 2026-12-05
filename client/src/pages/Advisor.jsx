import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowUp, Square, Trash2 } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Button, Eyebrow, Kbd, Skeleton, cx } from '../components/ui.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { useApi } from '../hooks/useApi.js';
import { api, signalAuthRequired } from '../api/client.js';
import { aiErrorToast } from '../lib/aiErrors.js';

const SUGGESTIONS = [
  ['Prioritise', 'Which of my tracked roles should I apply to first, and why?'],
  ['Reality check', 'Be honest: what are the main reasons a recruiter would reject my applications right now?'],
  ['Interview prep', 'Run a mock interview for a junior video editor role. Ask me one question at a time about my own projects.'],
  ['Skill gaps', 'What should I learn in the next 6 weeks to pass a video editing test and strengthen my showreel? Give me a weekly plan.'],
  ['Recruiter reply', 'A recruiter asked my expected salary for a junior video editor role in KL. Help me reply.'],
  ['Positioning', 'How should I pitch my mix of video editing, AI visuals and AI-assisted web work in an interview?'],
];

const MD = {
  p: (p) => <p className="my-2.5 first:mt-0 last:mb-0" {...p} />,
  ul: (p) => <ul className="my-2.5 list-disc space-y-1 pl-5 marker:text-fg-4" {...p} />,
  ol: (p) => <ol className="my-2.5 list-decimal space-y-1 pl-5 marker:text-fg-4" {...p} />,
  h1: (p) => <h3 className="mt-4 mb-2 text-[16px] font-semibold text-fg" {...p} />,
  h2: (p) => <h3 className="mt-4 mb-2 text-[16px] font-semibold text-fg" {...p} />,
  h3: (p) => <h4 className="mt-4 mb-1.5 text-[15px] font-semibold text-fg" {...p} />,
  strong: (p) => <strong className="font-semibold text-fg" {...p} />,
  a: (p) => <a className="text-accent-fg underline underline-offset-2" target="_blank" rel="noreferrer" {...p} />,
  code: (p) => <code className="rounded bg-raised px-1 py-0.5 font-mono text-[12px] text-fg" {...p} />,
  blockquote: (p) => <blockquote className="my-2.5 border-l-2 border-line-strong pl-3 text-fg-3" {...p} />,
  table: (p) => <table className="my-3 w-full text-left text-[14px]" {...p} />,
  th: (p) => <th className="border-b border-line-strong py-1.5 pr-3 font-medium text-fg" {...p} />,
  td: (p) => <td className="border-b border-line py-1.5 pr-3 align-top" {...p} />,
};

export default function Advisor() {
  const toast = useToast();
  const { data: history, setData: setMessages } = useApi('/ai/advisor');
  const messages = history ?? [];
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const abortRef = useRef(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, messages.at(-1)?.content]);

  // Grow the composer with its content.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  async function send(text) {
    const message = text.trim();
    if (!message || streaming) return;
    setInput('');
    setStreaming(true);
    const pendingId = `pending-${Date.now()}`;
    setMessages((m) => [...(m ?? []), { id: `u-${pendingId}`, role: 'user', content: message }, { id: pendingId, role: 'assistant', content: '' }]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch('/api/ai/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.code === 'AUTH_REQUIRED') signalAuthRequired();
        throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { code: data.code });
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => m.map((msg) => (msg.id === pendingId ? { ...msg, content: msg.content + chunk } : msg)));
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      // Nothing was stored server-side if the request failed up front; drop the optimistic pair.
      setMessages((m) => m.filter((msg) => msg.id !== pendingId && msg.id !== `u-${pendingId}`));
      setInput(message);
      aiErrorToast(toast, err);
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  async function clear() {
    await api('/ai/advisor', { method: 'DELETE' });
    setMessages([]);
    setConfirmClear(false);
    toast({ title: 'Conversation cleared' });
  }

  const empty = history && messages.length === 0;

  return (
    <Page
      title="AI Career Advisor"
      width="max-w-[780px]"
      actions={
        messages.length > 0 && (
          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setConfirmClear(true)} disabled={streaming}>
            Clear
          </Button>
        )
      }
    >
      <div className="flex min-h-[calc(100vh-7.5rem)] flex-col">
        <div className="flex-1">
          {!history && (
            <div className="space-y-3">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )}

          {empty && (
            <div className="pt-4">
              <Eyebrow>Career advisor</Eyebrow>
              <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-fg">An honest second opinion</h2>
              <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-fg-2">
                Knows your master profile and every role in your tracker. Answers like a hiring manager: specific, realistic, no false
                encouragement.
              </p>
              <ul className="mt-8 divide-y divide-line border-y border-line">
                {SUGGESTIONS.map(([tag, prompt]) => (
                  <li key={tag}>
                    <button
                      onClick={() => send(prompt)}
                      className="group grid w-full grid-cols-[110px_1fr] gap-4 py-3 text-left text-[14px] transition-colors hover:bg-raised/30"
                    >
                      <span className="text-fg-3">{tag}</span>
                      <span className="text-fg-2 transition-colors group-hover:text-fg">{prompt}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-6 pb-6">
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg border border-line-strong bg-raised px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-fg">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id}>
                  <div className="mb-1.5 flex items-center gap-2 text-xs text-fg-3">
                    <span className="size-1.5 rounded-full bg-accent" />
                    Advisor
                  </div>
                  {m.content ? (
                    <div className="text-[15px] leading-[1.7] text-fg-2">
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>
                        {m.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <div className="flex gap-1 py-2" aria-label="Thinking">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="size-1.5 animate-pulse rounded-full bg-fg-4" style={{ animationDelay: `${i * 150}ms` }} />
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
            <div ref={endRef} />
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="sticky bottom-4 bg-canvas pt-2"
        >
          <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-surface p-2 shadow-2xl shadow-black/40 transition-colors focus-within:border-[#3a3a42]">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask about your roles, resume, interviews…"
              className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] text-fg outline-none placeholder:text-fg-4"
            />
            {streaming ? (
              <button type="button" onClick={() => abortRef.current?.abort()} className="grid size-8 place-items-center rounded-md bg-raised text-fg transition-colors hover:bg-line-strong" aria-label="Stop">
                <Square className="size-3 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className={cx('grid size-8 place-items-center rounded-md transition-colors', input.trim() ? 'bg-accent text-white hover:bg-[#9a8cf8]' : 'bg-raised text-fg-4')}
                aria-label="Send"
              >
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-fg-4">
            <Kbd>↵</Kbd> send · <Kbd>⇧</Kbd>
            <Kbd>↵</Kbd> new line · Replies can be wrong; check facts that matter.
          </p>
        </form>
      </div>

      {confirmClear && (
        <Modal
          title="Clear the conversation?"
          description="The advisor will forget this chat. Your profile and tracker are not affected."
          onClose={() => setConfirmClear(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
              <Button className="bg-danger text-white hover:bg-danger/90" onClick={clear}>
                Clear
              </Button>
            </>
          }
        />
      )}
    </Page>
  );
}
