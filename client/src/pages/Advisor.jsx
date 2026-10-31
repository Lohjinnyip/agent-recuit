import { ArrowUp } from 'lucide-react';
import { Page } from '../components/Layout.jsx';
import { Eyebrow, Kbd } from '../components/ui.jsx';

const CAPABILITIES = [
  ['Prioritise', 'Which of my tracked roles should I apply to first, and why?'],
  ['Reality check', 'Why might a recruiter reject me for this role?'],
  ['Resume', 'Rewrite my project bullets for this posting without overstating my skills.'],
  ['Cover letter', 'Draft a cover letter for the Studio Kaze Creative Technologist role.'],
  ['Interview prep', 'Quiz me on how QParking works so I can explain it without AI.'],
  ['Recruiter reply', 'Help me reply to a recruiter asking about my expected salary.'],
  ['Skill gaps', 'What should I learn next to pass a junior React technical test?'],
];

export default function Advisor() {
  return (
    <Page title="AI Career Advisor" width="max-w-[760px]">
      <div className="flex min-h-[calc(100vh-10rem)] flex-col">
        <div className="flex-1">
          <Eyebrow>Not connected yet</Eyebrow>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-fg">An honest second opinion</h2>
          <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-fg-2">
            The advisor reads your master profile and your tracker, and answers like a hiring manager would: specific, realistic, and without
            false encouragement. It is wired up in the AI stage. These are the kinds of questions it is built for.
          </p>

          <ul className="mt-8 divide-y divide-line border-y border-line">
            {CAPABILITIES.map(([tag, prompt]) => (
              <li key={tag} className="grid grid-cols-[110px_1fr] gap-4 py-3 text-[13px]">
                <span className="text-fg-3">{tag}</span>
                <span className="text-fg-2">{prompt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="sticky bottom-4 mt-10">
          <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-surface p-2 opacity-60">
            <textarea
              disabled
              rows={1}
              placeholder="Ask the advisor… (available after the AI stage)"
              className="flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] text-fg outline-none placeholder:text-fg-4"
            />
            <button disabled className="grid size-8 place-items-center rounded-md bg-raised text-fg-4" aria-label="Send">
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-fg-4">
            <Kbd>↵</Kbd> send · <Kbd>⇧</Kbd>
            <Kbd>↵</Kbd> new line
          </p>
        </div>
      </div>
    </Page>
  );
}
