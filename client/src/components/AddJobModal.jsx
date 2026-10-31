import { useState } from 'react';
import { api } from '../api/client.js';
import { Button, ErrorNote, Field, Modal, inputClass } from './ui.jsx';
import { WORK_MODES } from '../lib/constants.js';

const EMPTY = { url: '', company: '', title: '', location: '', work_mode: '', salary: '', description: '' };

export default function AddJobModal({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const job = await api('/jobs', { method: 'POST', body: form });
      onCreated(job);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Add a job"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="add-job" disabled={saving}>
            {saving ? 'Saving…' : 'Add to tracker'}
          </Button>
        </>
      }
    >
      <form id="add-job" onSubmit={submit} className="space-y-4">
        <ErrorNote message={error} />
        <Field label="Job link" hint="LinkedIn, JobStreet, Indeed, Hiredly, Maukerja or a company careers page">
          <input className={inputClass} type="url" placeholder="https://…" value={form.url} onChange={set('url')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company *">
            <input className={inputClass} required value={form.company} onChange={set('company')} />
          </Field>
          <Field label="Job title *">
            <input className={inputClass} required placeholder="Junior Frontend Developer" value={form.title} onChange={set('title')} />
          </Field>
          <Field label="Location">
            <input className={inputClass} placeholder="Kuala Lumpur" value={form.location} onChange={set('location')} />
          </Field>
          <Field label="Work arrangement">
            <select className={inputClass} value={form.work_mode} onChange={set('work_mode')}>
              <option value="">Not specified</option>
              {WORK_MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Salary">
            <input className={inputClass} placeholder="RM 3,000 – 4,000" value={form.salary} onChange={set('salary')} />
          </Field>
        </div>
        <Field label="Job description" hint="Paste the full description — the AI uses it to score your match and tailor your resume.">
          <textarea className={`${inputClass} min-h-40 font-mono text-xs leading-relaxed`} value={form.description} onChange={set('description')} />
        </Field>
      </form>
    </Modal>
  );
}
