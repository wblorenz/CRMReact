import { useState, useEffect, useCallback } from 'react';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';

interface EmailTemplateRecord {
    id: string;
    name: string;
    category: string;
    subject: string;
    body: string;
}

const MERGE_VARS = ['{{contact.name}}', '{{contact.email}}', '{{account.name}}', '{{deal.title}}', '{{deal.value}}', '{{user.name}}'];

export function EmailTemplatesPage() {
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [category, setCategory] = useState('Sales');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [saving, setSaving] = useState(false);

    const loadTemplates = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/EmailTemplate');
            if (res.ok) {
                const data = await res.json();
                setTemplates(data.entities || []);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTemplates();
    }, [loadTemplates]);

    const resetForm = () => {
        setEditingId(null);
        setName('');
        setCategory('Sales');
        setSubject('');
        setBody('');
    };

    const startEdit = (t: EmailTemplateRecord) => {
        setEditingId(t.id);
        setName(t.name);
        setCategory(t.category);
        setSubject(t.subject);
        setBody(t.body);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const method = editingId ? 'PUT' : 'POST';
            const res = await fetch('/api/EmailTemplate', {
                method,
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    Id: editingId ?? '',
                    Name: name.trim(),
                    Category: category.trim() || 'General',
                    Subject: subject.trim(),
                    Body: body
                })
            });
            if (res.ok) {
                message?.(editingId ? 'Template updated!' : 'Template created!');
                resetForm();
                loadTemplates();
            } else {
                message?.('Failed to save template.');
            }
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (t: EmailTemplateRecord) => {
        confirmDialog({
            title: 'Delete Email Template',
            message: `Delete template "${t.name}"?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/EmailTemplate/${t.id}`, { method: 'DELETE' });
                if (res.ok) {
                    if (editingId === t.id) resetForm();
                    message?.('Template deleted');
                    loadTemplates();
                }
            }
        });
    };

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Email Templates
                        <span className="record-badge">{templates.length}</span>
                    </h2>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem', alignItems: 'start' }}>
                <div className="form-card" style={{ marginTop: 0, maxWidth: 'none' }}>
                    <div className="form-card-header">
                        <h3 style={{ margin: 0 }}>{editingId ? 'Edit Template' : 'New Email Template'}</h3>
                        {editingId && <button type="button" className="btn-secondary" onClick={resetForm}>+ New</button>}
                    </div>
                    <form className="form-container" onSubmit={handleSave}>
                        <div className="form-field">
                            <label htmlFor="tpl-name">Template Name</label>
                            <input id="tpl-name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Intro Outreach" />
                        </div>
                        <div className="form-field">
                            <label htmlFor="tpl-cat">Category</label>
                            <select id="tpl-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                                <option value="Sales">Sales</option>
                                <option value="Support">Support</option>
                                <option value="Onboarding">Onboarding</option>
                                <option value="General">General</option>
                            </select>
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="tpl-subj">Subject</label>
                            <input id="tpl-subj" value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Following up on {{deal.title}}" />
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="tpl-body">Body</label>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                                {MERGE_VARS.map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        className="filter-pill"
                                        style={{ fontSize: '0.7rem', padding: '0.2rem 0.5rem' }}
                                        onClick={() => setBody((prev) => `${prev}${prev ? ' ' : ''}${v}`)}
                                    >
                                        + {v}
                                    </button>
                                ))}
                            </div>
                            <textarea id="tpl-body" rows={8} value={body} onChange={(e) => setBody(e.target.value)} required />
                        </div>
                        <div className="form-actions">
                            <button type="submit" disabled={saving}>{saving ? 'Saving...' : editingId ? 'Save Template' : 'Create Template'}</button>
                        </div>
                    </form>
                </div>

                <div>
                    {loading ? (
                        <div className="empty-state">Loading templates...</div>
                    ) : templates.length === 0 ? (
                        <div className="empty-state">No templates yet. Create your first template on the left.</div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            {templates.map((t) => (
                                <div key={t.id} className="form-card" style={{ marginTop: 0, maxWidth: 'none', padding: '1.1rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <strong>{t.name}</strong>
                                            <span className="status-badge badge-primary">{t.category}</span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                                            <button type="button" className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }} onClick={() => startEdit(t)}>Edit</button>
                                            <button type="button" className="action-btn-danger" onClick={() => handleDelete(t)}>Delete</button>
                                        </div>
                                    </div>
                                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.3rem' }}>
                                        Subject: {t.subject}
                                    </div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'pre-wrap', maxHeight: '90px', overflow: 'hidden' }}>
                                        {t.body}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default EmailTemplatesPage;
