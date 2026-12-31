import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Contact } from '../models/Contact.tsx';
import { Ticket } from '../../tickets/models/Ticket.tsx';
import { AccountsList } from '../../accounts/views/AccountsList.tsx';
import { GetPopupContext } from '../../../components/molecules/Popup.tsx';
import { Lookup } from '../../../components/molecules/Lookup.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { ActivityTimeline } from '../../../components/molecules/ActivityTimeline.tsx';
import { AttachmentsPanel } from '../../../components/molecules/AttachmentsPanel.tsx';
import { AuditHistoryPanel } from '../../../components/molecules/AuditHistoryPanel.tsx';
import { EmailComposerModal } from '../../../components/molecules/EmailComposerModal.tsx';
import {
    CONTACT_ROLES,
    formatCurrency,
    formatDate,
    formatDateTime,
    formatStatusLabel,
    getStatusBadgeClass
} from '../../../utils/formatters.ts';

interface RelatedDeal {
    id: string;
    title: string;
    stage: string;
    value: number;
    currency?: string;
    probability: number;
    expectedCloseDate?: string;
}

export interface ContactEditProps {
    contact?: Contact | undefined;
    afterUpdate?: () => void;
    onBack?: () => void;
}

export function ContactEdit(props: ContactEditProps) {
    const { id } = useParams<{ id: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = GetPopupContext();
    const guid = useMemo(() => crypto.randomUUID(), []);
    const message = GetQuickMessageContext();

    const [contact, setContact] = useState<Contact | undefined>(props.contact);
    const [activeTab, setActiveTab] = useState<string>('details');
    const [name, setName] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [telephone, setTelephone] = useState<string>('');
    const [jobTitle, setJobTitle] = useState<string>('');
    const [role, setRole] = useState<string>('');
    const [tags, setTags] = useState<string>('');
    const [notes, setNotes] = useState<string>('');
    const [account, setAccount] = useState<string>('');
    const [accountId, setAccountId] = useState<string>('');

    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [deals, setDeals] = useState<RelatedDeal[]>([]);
    const [activityCount, setActivityCount] = useState<number>(0);
    const [filesCount, setFilesCount] = useState<number>(0);
    const [historyCount, setHistoryCount] = useState<number>(0);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [notFound, setNotFound] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const hydrate = (data: Contact) => {
        setContact(data);
        setName(data.name || '');
        setEmail(data.email || '');
        setTelephone(data.telephone || '');
        setJobTitle(data.jobTitle || '');
        setRole(data.role || '');
        setTags(data.tags || '');
        setNotes(data.notes || '');
        setAccount(data.account || '');
        setAccountId(data.accountId ?? '');
    };

    const loadRelated = useCallback(async (contactId: string) => {
        try {
            const [tRes, dRes, aRes, fRes, hRes] = await Promise.all([
                fetch(`/api/Ticket?contactId=${encodeURIComponent(contactId)}`),
                fetch(`/api/Deal?contactId=${encodeURIComponent(contactId)}`),
                fetch(`/api/Activity?contactId=${encodeURIComponent(contactId)}`),
                fetch(`/api/Attachment?contactId=${encodeURIComponent(contactId)}`),
                fetch(`/api/AuditLog?entityType=Contact&entityId=${encodeURIComponent(contactId)}`)
            ]);
            if (tRes.ok) {
                const json = await tRes.json();
                setTickets(json.entities || []);
            }
            if (dRes.ok) {
                const json = await dRes.json();
                setDeals(json.entities || []);
            }
            if (aRes.ok) {
                const json = await aRes.json();
                setActivityCount(json.count ?? (json.entities?.length || 0));
            }
            if (fRes.ok) {
                const json = await fRes.json();
                setFilesCount(Array.isArray(json) ? json.length : 0);
            }
            if (hRes.ok) {
                const json = await hRes.json();
                setHistoryCount(Array.isArray(json) ? json.length : 0);
            }
        } catch (err) {
            console.error('Failed to load contact related data', err);
        }
    }, []);

    useEffect(() => {
        setActiveTab('details');
        if (props.contact) {
            hydrate(props.contact);
            setIsLoading(false);
            setNotFound(false);
            if (props.contact.id) loadRelated(props.contact.id);
            return;
        }

        if (id) {
            if (id.toLowerCase() === 'new') {
                const blank = new Contact();
                blank.accountId = searchParams.get('accountId') || '';
                blank.account = searchParams.get('accountName') || '';
                hydrate(blank);
                setTickets([]);
                setDeals([]);
                setActivityCount(0);
                setFilesCount(0);
                setHistoryCount(0);
                setIsLoading(false);
                setNotFound(false);
            } else {
                setIsLoading(true);
                setNotFound(false);
                setError('');
                fetch(`/api/Contact/${id}`)
                    .then(async (res) => {
                        if (res.ok) {
                            const data: Contact = await res.json();
                            hydrate(data);
                            loadRelated(data.id);
                        } else {
                            setNotFound(true);
                        }
                    })
                    .catch(() => setError('Failed to load contact details.'))
                    .finally(() => setIsLoading(false));
            }
        }
    }, [props.contact, id, searchParams, loadRelated]);

    const handleBack = () => {
        if (props.onBack) props.onBack();
        else navigate('/contacts');
    };

    const handleSubmit = () => {
        setError('');
        setIsSaving(true);
        const method = contact?.id ? 'PUT' : 'POST';

        fetch('/api/Contact', {
            method,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                Id: contact?.id ?? '',
                Name: name,
                Email: email || null,
                Telephone: telephone || null,
                JobTitle: jobTitle || null,
                Role: role || null,
                Tags: tags || null,
                Notes: notes || null,
                AccountId: accountId || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    const saved: Contact = await res.json();
                    hydrate(saved);
                    message?.('Contact saved successfully!');
                    if (props.afterUpdate) {
                        props.afterUpdate();
                    } else if (!contact?.id && saved.id) {
                        navigate(`/contacts/${saved.id}`, { replace: true });
                    } else if (saved.id) {
                        loadRelated(saved.id);
                    }
                } else {
                    const err = await res.json().catch(() => null);
                    setError(typeof err === 'string' ? err : err?.detail || 'Failed to save contact');
                }
            })
            .catch(() => setError('Network error occurred.'))
            .finally(() => setIsSaving(false));
    };

    const isNew = !contact?.id;

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading contact details...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={handleBack}>Back to Contacts</button>
                </div>
                <div className="error-message">Contact could not be found.</div>
            </div>
        );
    }

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={handleBack}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Back to Contacts
                </button>
                {!isNew && (
                    <div className="header-actions-group">
                        <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => {
                                const popId = crypto.randomUUID();
                                dispatch({
                                    id: popId,
                                    type: 'add',
                                    title: `Email Template — ${contact.name}`,
                                    content: (
                                        <EmailComposerModal
                                            contactId={contact.id}
                                            accountId={accountId || undefined}
                                            onLogged={() => loadRelated(contact.id)}
                                            onClose={() => dispatch({ id: popId, type: 'remove' })}
                                        />
                                    )
                                });
                            }}
                        >
                            ✉️ Email Template
                        </button>
                        {accountId && account && (
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => navigate(`/accounts/${accountId}`)}
                            >
                                View Account: {account} →
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New Contact' : contact?.name || name}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {isNew ? 'Add a new person to your network and CRM.' : [jobTitle, account].filter(Boolean).join(' @ ') || 'Contact 360° View'}
                        </p>
                    </div>
                    {role && <span className="status-badge badge-primary">{role}</span>}
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'tickets', label: 'Tickets', count: tickets.length },
                            { id: 'deals', label: 'Deals', count: deals.length },
                            { id: 'activities', label: 'Activities', count: activityCount },
                            { id: 'files', label: 'Files', count: filesCount },
                            { id: 'history', label: 'History', count: historyCount }
                        ]}
                    />
                )}

                {activeTab === 'details' && (
                    <form className="form-container" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
                        <div className="form-field">
                            <label htmlFor="contact-name">Full Name</label>
                            <input
                                id="contact-name"
                                placeholder="e.g. Jane Doe"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="contact-email">Email Address</label>
                            <input
                                id="contact-email"
                                type="email"
                                placeholder="e.g. jane@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="contact-phone">Telephone</label>
                            <input
                                id="contact-phone"
                                type="tel"
                                placeholder="+1 (555) 000-0000"
                                value={telephone}
                                onChange={(e) => setTelephone(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="contact-job">Job Title</label>
                            <input
                                id="contact-job"
                                placeholder="e.g. VP of Engineering"
                                value={jobTitle}
                                onChange={(e) => setJobTitle(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="contact-role">Buying / Stakeholder Role</label>
                            <select
                                id="contact-role"
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                disabled={isSaving}
                            >
                                <option value="">None</option>
                                {CONTACT_ROLES.map((r) => (
                                    <option key={r} value={r}>{r}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="contact-tags">Tags (comma-separated)</label>
                            <input
                                id="contact-tags"
                                placeholder="e.g. VIP, enterprise, onboarding"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                                <div style={{ flex: 1 }}>
                                    <Lookup title="Select Associated Account" id={guid} value={account} label="Associated Account">
                                        <AccountsList
                                            showEditing={false}
                                            accountSelected={(acc) => {
                                                setAccountId(acc.id);
                                                setAccount(acc.name);
                                                dispatch({ id: guid, type: 'remove' });
                                            }}
                                        />
                                    </Lookup>
                                </div>
                                {accountId && (
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => { setAccountId(''); setAccount(''); }}
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="contact-notes">Notes</label>
                            <textarea
                                id="contact-notes"
                                rows={3}
                                placeholder="Background, preferences, or key communication notes..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        {error && <div className="error-message">{error}</div>}

                        <div className="form-actions">
                            <button type="submit" disabled={isSaving}>
                                {isSaving ? 'Saving...' : isNew ? 'Create Contact' : 'Save Changes'}
                            </button>
                        </div>

                        {!isNew && (
                            <div className="audit-meta" style={{ gridColumn: 'span 2' }}>
                                <span>Created: {formatDateTime(contact?.createdAt)}</span>
                                {contact?.createdBy && <span>Created By: {contact.createdBy}</span>}
                                {contact?.updatedAt && <span>Updated: {formatDateTime(contact.updatedAt)}</span>}
                            </div>
                        )}
                    </form>
                )}

                {activeTab === 'tickets' && contact?.id && (
                    <div>
                        <div className="view-header" style={{ marginBottom: '0.75rem' }}>
                            <h4 style={{ margin: 0 }}>Tickets ({tickets.length})</h4>
                            <button
                                type="button"
                                onClick={() => navigate(`/tickets/new?contactId=${contact.id}&contactName=${encodeURIComponent(contact.name)}`)}
                            >
                                + New Ticket
                            </button>
                        </div>
                        {tickets.length === 0 ? (
                            <div className="empty-state">No tickets linked to this contact yet.</div>
                        ) : (
                            <div className="table-container">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Title</th>
                                            <th>Status</th>
                                            <th>Priority</th>
                                            <th>Assigned To</th>
                                            <th>Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {tickets.map((t) => (
                                            <tr key={t.id} className="recordList" onClick={() => navigate(`/tickets/${t.id}`)}>
                                                <td style={{ fontWeight: 600 }}>{t.title}</td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(t.status)}`}>{formatStatusLabel(t.status)}</span></td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(t.priority)}`}>{t.priority}</span></td>
                                                <td>{t.assignedToUserName || '—'}</td>
                                                <td>{formatDate(t.date)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'deals' && contact?.id && (
                    <div>
                        <div className="view-header" style={{ marginBottom: '0.75rem' }}>
                            <h4 style={{ margin: 0 }}>Deals ({deals.length})</h4>
                            <button
                                type="button"
                                onClick={() => navigate(`/deals/new?contactId=${contact.id}&contactName=${encodeURIComponent(contact.name)}${accountId ? `&accountId=${accountId}&accountName=${encodeURIComponent(account)}` : ''}`)}
                            >
                                + New Deal
                            </button>
                        </div>
                        {deals.length === 0 ? (
                            <div className="empty-state">No deals associated with this contact yet.</div>
                        ) : (
                            <div className="table-container">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Deal Title</th>
                                            <th>Stage</th>
                                            <th>Value</th>
                                            <th>Expected Close</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {deals.map((d) => (
                                            <tr key={d.id} className="recordList" onClick={() => navigate(`/deals/${d.id}`)}>
                                                <td style={{ fontWeight: 600 }}>{d.title}</td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(d.stage)}`}>{d.stage}</span></td>
                                                <td style={{ fontWeight: 600 }}>{formatCurrency(d.value, d.currency)}</td>
                                                <td>{formatDate(d.expectedCloseDate)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'activities' && contact?.id && (
                    <ActivityTimeline contactId={contact.id} accountId={accountId || undefined} onCountChange={setActivityCount} />
                )}

                {activeTab === 'files' && contact?.id && (
                    <AttachmentsPanel contactId={contact.id} onCountChange={setFilesCount} />
                )}

                {activeTab === 'history' && contact?.id && (
                    <AuditHistoryPanel entityType="Contact" entityId={contact.id} onCountChange={setHistoryCount} />
                )}
            </div>
        </div>
    );
}

export default ContactEdit;
