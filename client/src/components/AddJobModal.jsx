import { useState } from 'react';
import { api } from '../api/client.js';
import Modal from './Modal.jsx';
import { Button, ErrorNote, Field, Input, Select, Textarea } from './ui.jsx';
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
      onCreated(await api('/jobs', { method: 'POST', body: form }));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Add a role"
      description="Track a posting you found on LinkedIn, JobStreet, Hiredly or a company site."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="add-job" loading={saving}>
            Add to applications
          </Button>
        </>
      }
    >
      <form id="add-job" onSubmit={submit} className="space-y-4">
        <ErrorNote message={error} />
        <Field label="Posting URL">
          <Input type="url" placeholder="https://" value={form.url} onChange={set('url')} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company">
            <Input required value={form.company} onChange={set('company')} />
          </Field>
          <Field label="Position">
            <Input required placeholder="Junior Frontend Developer" value={form.title} onChange={set('title')} />
          </Field>
          <Field label="Location">
            <Input placeholder="Kuala Lumpur" value={form.location} onChange={set('location')} />
          </Field>
          <Field label="Arrangement">
            <Select value={form.work_mode} onChange={set('work_mode')}>
              <option value="">Not specified</option>
              {WORK_MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Salary">
            <Input placeholder="RM 3,500 – 4,500" value={form.salary} onChange={set('salary')} />
          </Field>
        </div>
        <Field label="Job description" hint="Paste the full posting. The AI scores your fit and tailors your resume from it.">
          <Textarea className="min-h-36 font-mono text-xs" value={form.description} onChange={set('description')} />
        </Field>
      </form>
    </Modal>
  );
}
