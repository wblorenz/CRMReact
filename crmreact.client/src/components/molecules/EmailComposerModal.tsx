import { useEffect, useState } from 'react';
import { GetQuickMessageContext } from './QuickMessage.tsx';

interface EmailTemplateSummary {
    id: string;
    name: string;
    category: string;
    subject: string;
    body: string;
}

export interface EmailComposerModalProps {
    contactId?: string;
    accountId?: string;
    dealId?: string;
    onLogged?: () => void;
    onClose: () => void;
}

export function EmailComposerModal({ contactId, accountId, dealId, onLogged, onClose }: EmailComposerModalProps) {
    const showMsg = GetQuickMessageContext();
    const [templates, setTemplates] = useState<EmailTemplateSummary[]>([]);
    const [selectedId, setSelectedId] = useState('');
    const [recipientEmail, setRecipientEmail] = useState('');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetch('/api/EmailTemplate')
            .then(async (res) => {
                if (res.ok) {
                    const data = await res.json();
                    const list: EmailTemplateSummary[] = data.entities || [];
                    setTemplates(list);
                    if (list.length > 0) {
                        setSelectedId(list[0].id);
                    }
                }
            })
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        if (!selectedId) return;
        fetch(`/api/EmailTemplate/${selectedId}/render`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ contactId: contactId || null, accountId: accountId || null, dealId: dealId || null })
        })
            .then(async (res) => {
                if (res.ok) {
                    const rendered = await res.json();
                    setSubject(rendered.subject || '');
                    setBody(rendered.body || '');
                    setRecipientEmail(rendered.recipientEmail || '');
                }
            })
            .catch(() => {});
    }, [selectedId, contactId, accountId, dealId]);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
            showMsg?.('Email copied to clipboard!');
        } catch {
            showMsg?.('Unable to access clipboard.');
        }
    };

    const handleLogSent = async () => {
        if (!selectedId) return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/EmailTemplate/${selectedId}/log-sent`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    contactId: contactId || null,
                    accountId: accountId || null,
                    dealId: dealId || null,
                    subject: subject.trim() || null,
                    body: body || null,
                    recipientEmail: recipientEmail.trim() || null
                })
            });
            if (res.ok) {
                showMsg?.('Email logged to Activity Timeline!');
                onLogged?.();
                onClose();
            } else {
                const errText = await res.text().catch(() => '');
                showMsg?.(errText || 'Failed to log email to timeline.');
            }
        } catch {
            showMsg?.('Network error while logging email.');
        } finally {
            setSubmitting(false);
        }
    };

    const mailtoHref = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    return (
        <div style={{ width: 'min(760px, 100%)', maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {loading ? (
                <div className="empty-state">Loading templates...</div>
            ) : templates.length === 0 ? (
                <div className="empty-state">No email templates found. Create one under Email Templates first.</div>
            ) : (
                <>
                    <div className="form-field">
                        <label htmlFor="email-tpl-select">Choose Template</label>
                        <select id="email-tpl-select" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
                            {templates.map((t) => (
                                <option key={t.id} value={t.id}>[{t.category}] {t.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-field">
                        <label htmlFor="email-to">Recipient Email</label>
                        <input id="email-to" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} placeholder="recipient@company.com" />
                    </div>

                    <div className="form-field">
                        <label htmlFor="email-subj">Rendered Subject</label>
                        <input id="email-subj" value={subject} onChange={(e) => setSubject(e.target.value)} />
                    </div>

                    <div className="form-field">
                        <label htmlFor="email-body">Rendered Body</label>
                        <textarea id="email-body" rows={9} value={body} onChange={(e) => setBody(e.target.value)} style={{ lineHeight: 1.55 }} />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button type="button" className="btn-secondary" onClick={handleCopy}>Copy Email</button>
                            <a href={mailtoHref} className="btn-secondary" style={{ padding: '0.5rem 0.9rem', borderRadius: 'var(--radius-md)' }}>
                                Open in Mail App
                            </a>
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
                            <button type="button" onClick={handleLogSent} disabled={submitting}>
                                {submitting ? 'Logging...' : 'Log Email to Timeline'}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default EmailComposerModal;
