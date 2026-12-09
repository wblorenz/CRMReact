import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ActivityRecord } from '../../../components/molecules/ActivityTimeline.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { GetPopupContext } from '../../../components/molecules/Popup.tsx';
import { Lookup } from '../../../components/molecules/Lookup.tsx';
import { AccountsList } from '../../accounts/views/AccountsList.tsx';
import { ContactsList } from '../../contacts/views/ContactsList.tsx';
import { ACTIVITY_TYPES, formatDateInput, formatDateTime, useUsersLookup } from '../../../utils/formatters.ts';

export function ActivityEdit() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = GetPopupContext();
    const message = GetQuickMessageContext();
    const users = useUsersLookup();
    const accountGuid = useMemo(() => crypto.randomUUID(), []);
    const contactGuid = useMemo(() => crypto.randomUUID(), []);

    const [activity, setActivity] = useState<ActivityRecord>();
    const [type, setType] = useState<string>('Task');
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [isCompleted, setIsCompleted] = useState(false);
    const [ownerId, setOwnerId] = useState('');
    const [accountId, setAccountId] = useState('');
    const [accountName, setAccountName] = useState('');
    const [contactId, setContactId] = useState('');
    const [contactName, setContactName] = useState('');

    const [isLoading, setIsLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!id || id.toLowerCase() === 'new') {
            setActivity(undefined);
            setType('Task');
            setSubject('');
            setDescription('');
            setDueDate(formatDateInput(new Date()));
            setIsCompleted(false);
            setOwnerId('');
            setAccountId('');
            setAccountName('');
            setContactId('');
            setContactName('');
            setIsLoading(false);
            setNotFound(false);
            return;
        }

        setIsLoading(true);
        setNotFound(false);
        fetch(`/api/Activity/${id}`)
            .then(async (res) => {
                if (res.ok) {
                    const data: ActivityRecord = await res.json();
                    setActivity(data);
                    setType(data.type || 'Task');
                    setSubject(data.subject || '');
                    setDescription(data.description || '');
                    setDueDate(data.dueDate ? formatDateInput(data.dueDate) : '');
                    setIsCompleted(Boolean(data.isCompleted));
                    setOwnerId(data.ownerId || '');
                    setAccountId(data.accountId || '');
                    setAccountName(data.accountName || '');
                    setContactId(data.contactId || '');
                    setContactName(data.contactName || '');
                } else {
                    setNotFound(true);
                }
            })
            .catch(() => setError('Failed to load activity.'))
            .finally(() => setIsLoading(false));
    }, [id]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSaving(true);
        const method = activity?.id ? 'PUT' : 'POST';

        fetch('/api/Activity', {
            method,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Id: activity?.id ?? '',
                Type: type,
                Subject: subject,
                Description: description || null,
                DueDate: dueDate || null,
                IsCompleted: isCompleted,
                OwnerId: ownerId || null,
                AccountId: accountId || null,
                ContactId: contactId || null,
                TicketId: activity?.ticketId || null,
                DealId: activity?.dealId || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    message?.('Activity saved!');
                    navigate('/activities');
                } else {
                    const err = await res.json().catch(() => null);
                    setError(err?.detail || err?.title || 'Failed to save activity.');
                }
            })
            .catch(() => setError('Network error while saving activity.'))
            .finally(() => setIsSaving(false));
    };

    const isNew = !activity?.id;

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading activity...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={() => navigate('/activities')}>Back to Activities</button>
                </div>
                <div className="error-message">Activity could not be found.</div>
            </div>
        );
    }

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={() => navigate('/activities')}>
                    ← Back to Activities
                </button>
            </div>
            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Log Activity / Task' : 'Edit Activity'}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            Record calls, meetings, emails, notes, or schedule follow-up tasks.
                        </p>
                    </div>
                </div>
                <form className="form-container" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label htmlFor="act-type">Activity Type</label>
                        <select id="act-type" value={type} onChange={(e) => setType(e.target.value)} disabled={isSaving}>
                            {ACTIVITY_TYPES.map((t) => (
                                <option key={t} value={t}>{t}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-field">
                        <label htmlFor="act-due">Due Date</label>
                        <input id="act-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={isSaving} />
                    </div>

                    <div className="form-field full-width">
                        <label htmlFor="act-subject">Subject</label>
                        <input
                            id="act-subject"
                            placeholder="e.g. Follow-up discovery call with CTO"
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            required
                            disabled={isSaving}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="act-owner">Owner / Assignee</label>
                        <select id="act-owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} disabled={isSaving}>
                            <option value="">Unassigned</option>
                            {users.map((u) => (
                                <option key={u.id} value={u.id}>{u.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.55rem 0' }}>
                            <input
                                type="checkbox"
                                checked={isCompleted}
                                onChange={(e) => setIsCompleted(e.target.checked)}
                                style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                            />
                            Completed
                        </label>
                    </div>

                    <div className="form-field full-width">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                            <div style={{ flex: 1 }}>
                                <Lookup title="Select Account" id={accountGuid} value={accountName} label="Account (Optional)">
                                    <AccountsList
                                        showEditing={false}
                                        accountSelected={(acc) => {
                                            setAccountId(acc.id);
                                            setAccountName(acc.name);
                                            dispatch({ id: accountGuid, type: 'remove' });
                                        }}
                                    />
                                </Lookup>
                            </div>
                            {accountId && (
                                <button type="button" className="btn-secondary" onClick={() => { setAccountId(''); setAccountName(''); }}>
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="form-field full-width">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                            <div style={{ flex: 1 }}>
                                <Lookup title="Select Contact" id={contactGuid} value={contactName} label="Contact (Optional)">
                                    <ContactsList
                                        showEditing={false}
                                        contactSelected={(con) => {
                                            setContactId(con.id);
                                            setContactName(con.name);
                                            dispatch({ id: contactGuid, type: 'remove' });
                                        }}
                                    />
                                </Lookup>
                            </div>
                            {contactId && (
                                <button type="button" className="btn-secondary" onClick={() => { setContactId(''); setContactName(''); }}>
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="form-field full-width">
                        <label htmlFor="act-desc">Notes / Description</label>
                        <textarea
                            id="act-desc"
                            rows={4}
                            placeholder="Meeting summary, action items, or call outcomes..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            disabled={isSaving}
                        />
                    </div>

                    {error && <div className="error-message">{error}</div>}

                    <div className="form-actions">
                        <button type="submit" disabled={isSaving}>
                            {isSaving ? 'Saving...' : isNew ? 'Save Activity' : 'Update Activity'}
                        </button>
                    </div>

                    {!isNew && (
                        <div className="audit-meta" style={{ gridColumn: 'span 2' }}>
                            <span>Created: {formatDateTime(activity?.createdAt)}</span>
                            {activity?.createdBy && <span>Created By: {activity.createdBy}</span>}
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}

export default ActivityEdit;
