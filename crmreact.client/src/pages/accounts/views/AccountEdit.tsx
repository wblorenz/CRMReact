import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Account } from '../models/Account.tsx';
import { Contact } from '../../contacts/models/Contact.tsx';
import { Ticket } from '../../tickets/models/Ticket.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { ActivityTimeline } from '../../../components/molecules/ActivityTimeline.tsx';
import { AttachmentsPanel } from '../../../components/molecules/AttachmentsPanel.tsx';
import { AuditHistoryPanel } from '../../../components/molecules/AuditHistoryPanel.tsx';
import {
    ACCOUNT_STATUSES,
    formatCurrency,
    formatMultiCurrencyTotals,
    formatDate,
    formatDateTime,
    formatStatusLabel,
    getStatusBadgeClass,
    useUsersLookup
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

export interface AccountEditProps {
    account?: Account | undefined;
    afterUpdate?: () => void;
    onBack?: () => void;
}

export function AccountEdit(props: AccountEditProps) {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const users = useUsersLookup();
    const message = GetQuickMessageContext();

    const [account, setAccount] = useState<Account | undefined>(props.account);
    const [activeTab, setActiveTab] = useState<string>('details');
    const [name, setName] = useState<string>('');
    const [industry, setIndustry] = useState<string>('');
    const [website, setWebsite] = useState<string>('');
    const [phone, setPhone] = useState<string>('');
    const [address, setAddress] = useState<string>('');
    const [status, setStatus] = useState<string>('Prospect');
    const [ownerId, setOwnerId] = useState<string>('');
    const [notes, setNotes] = useState<string>('');

    const [contacts, setContacts] = useState<Contact[]>([]);
    const [deals, setDeals] = useState<RelatedDeal[]>([]);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [activityCount, setActivityCount] = useState<number>(0);
    const [filesCount, setFilesCount] = useState<number>(0);
    const [historyCount, setHistoryCount] = useState<number>(0);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [notFound, setNotFound] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [error, setError] = useState<string>('');

    const hydrate = (data: Account) => {
        setAccount(data);
        setName(data.name || '');
        setIndustry(data.industry || '');
        setWebsite(data.website || '');
        setPhone(data.phone || '');
        setAddress(data.address || '');
        setStatus(data.status || 'Prospect');
        setOwnerId(data.ownerId || '');
        setNotes(data.notes || '');
    };

    const loadRelated = useCallback(async (accountId: string) => {
        try {
            const [cRes, dRes, tRes, aRes, fRes, hRes] = await Promise.all([
                fetch(`/api/Contact?accountId=${encodeURIComponent(accountId)}`),
                fetch(`/api/Deal?accountId=${encodeURIComponent(accountId)}`),
                fetch(`/api/Ticket?accountId=${encodeURIComponent(accountId)}`),
                fetch(`/api/Activity?accountId=${encodeURIComponent(accountId)}`),
                fetch(`/api/Attachment?accountId=${encodeURIComponent(accountId)}`),
                fetch(`/api/AuditLog?entityType=Account&entityId=${encodeURIComponent(accountId)}`)
            ]);
            if (cRes.ok) {
                const json = await cRes.json();
                setContacts(json.entities || []);
            }
            if (dRes.ok) {
                const json = await dRes.json();
                setDeals(json.entities || []);
            }
            if (tRes.ok) {
                const json = await tRes.json();
                setTickets(json.entities || []);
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
            console.error('Failed to load related records', err);
        }
    }, []);

    useEffect(() => {
        setActiveTab('details');
        if (props.account) {
            hydrate(props.account);
            setIsLoading(false);
            setNotFound(false);
            if (props.account.id) loadRelated(props.account.id);
            return;
        }

        if (id) {
            if (id.toLowerCase() === 'new') {
                hydrate(new Account());
                setContacts([]);
                setDeals([]);
                setTickets([]);
                setActivityCount(0);
                setFilesCount(0);
                setHistoryCount(0);
                setIsLoading(false);
                setNotFound(false);
            } else {
                setIsLoading(true);
                setNotFound(false);
                setError('');
                fetch(`/api/Account/${id}`)
                    .then(async (res) => {
                        if (res.ok) {
                            const data: Account = await res.json();
                            hydrate(data);
                            loadRelated(data.id);
                        } else {
                            setNotFound(true);
                        }
                    })
                    .catch((err) => {
                        console.error('Failed to fetch account', err);
                        setError('Failed to load account details.');
                    })
                    .finally(() => setIsLoading(false));
            }
        }
    }, [props.account, id, loadRelated]);

    const handleBack = () => {
        if (props.onBack) props.onBack();
        else navigate('/accounts');
    };

    const handleSubmit = () => {
        setError('');
        setIsSaving(true);
        const method = account?.id ? 'PUT' : 'POST';

        fetch('/api/Account', {
            method,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                Id: account?.id ?? '',
                Name: name,
                Industry: industry || null,
                Website: website || null,
                Phone: phone || null,
                Address: address || null,
                Status: status,
                OwnerId: ownerId || null,
                Notes: notes || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    const savedAcc: Account = await res.json();
                    hydrate(savedAcc);
                    message?.('Account saved successfully!');
                    if (props.afterUpdate) {
                        props.afterUpdate();
                    } else if (!account?.id && savedAcc.id) {
                        navigate(`/accounts/${savedAcc.id}`, { replace: true });
                    } else if (savedAcc.id) {
                        loadRelated(savedAcc.id);
                    }
                } else {
                    const err = await res.json().catch(() => null);
                    setError(err?.detail || err?.title || 'Failed to save account.');
                }
            })
            .catch(() => setError('Network error occurred while saving.'))
            .finally(() => setIsSaving(false));
    };

    const isNew = !account?.id;

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading account details...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={handleBack}>Back to Accounts</button>
                </div>
                <div className="error-message">Account could not be found.</div>
            </div>
        );
    }

    const activeOrWonDeals = deals.filter((d) => d.stage !== 'Lost');
    const totalDealValueDisplay = formatMultiCurrencyTotals(activeOrWonDeals);

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={handleBack}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Back to Accounts
                </button>
                {!isNew && (
                    <div className="header-actions-group">
                        <span className={`status-badge ${getStatusBadgeClass(status)}`}>{status}</span>
                        <span className="record-badge">Pipeline: {totalDealValueDisplay}</span>
                    </div>
                )}
            </div>

            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New Account' : account?.name || name}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {isNew ? 'Fill in the company details to add a new account.' : [industry, website].filter(Boolean).join(' • ') || '360° Account Workspace'}
                        </p>
                    </div>
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'contacts', label: 'Contacts', count: contacts.length },
                            { id: 'deals', label: 'Deals', count: deals.length },
                            { id: 'tickets', label: 'Tickets', count: tickets.length },
                            { id: 'activities', label: 'Activities', count: activityCount },
                            { id: 'files', label: 'Files', count: filesCount },
                            { id: 'history', label: 'History', count: historyCount }
                        ]}
                    />
                )}

                {activeTab === 'details' && (
                    <form className="form-container" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
                        <div className="form-field">
                            <label htmlFor="account-name">Account Name</label>
                            <input
                                id="account-name"
                                placeholder="e.g. Acme Corporation"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="account-status">Status</label>
                            <select
                                id="account-status"
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                disabled={isSaving}
                            >
                                {ACCOUNT_STATUSES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="account-industry">Industry</label>
                            <input
                                id="account-industry"
                                placeholder="e.g. SaaS, Healthcare, Finance"
                                value={industry}
                                onChange={(e) => setIndustry(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="account-owner">Account Owner</label>
                            <select
                                id="account-owner"
                                value={ownerId}
                                onChange={(e) => setOwnerId(e.target.value)}
                                disabled={isSaving}
                            >
                                <option value="">Unassigned</option>
                                {users.map((u) => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="account-website">Website</label>
                            <input
                                id="account-website"
                                placeholder="https://example.com"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="account-phone">Phone</label>
                            <input
                                id="account-phone"
                                type="tel"
                                placeholder="+1 (555) 123-4567"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="account-address">Address</label>
                            <input
                                id="account-address"
                                placeholder="Street, City, State, Country"
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="account-notes">Notes</label>
                            <textarea
                                id="account-notes"
                                rows={3}
                                placeholder="Key context, contract details, or relationship notes..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        {error && <div className="error-message">{error}</div>}

                        <div className="form-actions">
                            <button type="submit" disabled={isSaving}>
                                {isSaving ? 'Saving...' : isNew ? 'Create Account' : 'Save Changes'}
                            </button>
                        </div>

                        {!isNew && (
                            <div className="audit-meta full-width" style={{ gridColumn: 'span 2' }}>
                                <span>Created: {formatDateTime(account?.createdAt)}</span>
                                {account?.createdBy && <span>Created By: {account.createdBy}</span>}
                                {account?.updatedAt && <span>Updated: {formatDateTime(account.updatedAt)}</span>}
                            </div>
                        )}
                    </form>
                )}

                {activeTab === 'contacts' && account?.id && (
                    <div>
                        <div className="view-header" style={{ marginBottom: '0.75rem' }}>
                            <h4 style={{ margin: 0 }}>Associated Contacts ({contacts.length})</h4>
                            <button
                                type="button"
                                onClick={() => navigate(`/contacts/new?accountId=${account.id}&accountName=${encodeURIComponent(account.name)}`)}
                            >
                                + Add Contact
                            </button>
                        </div>
                        {contacts.length === 0 ? (
                            <div className="empty-state">No contacts linked to this account yet.</div>
                        ) : (
                            <div className="table-container">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Job Title</th>
                                            <th>Role</th>
                                            <th>Email</th>
                                            <th>Telephone</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {contacts.map((c) => (
                                            <tr key={c.id} className="recordList" onClick={() => navigate(`/contacts/${c.id}`)}>
                                                <td style={{ fontWeight: 600 }}>{c.name}</td>
                                                <td>{c.jobTitle || '—'}</td>
                                                <td>{c.role ? <span className="record-badge">{c.role}</span> : '—'}</td>
                                                <td>{c.email || '—'}</td>
                                                <td>{c.telephone || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'deals' && account?.id && (
                    <div>
                        <div className="view-header" style={{ marginBottom: '0.75rem' }}>
                            <h4 style={{ margin: 0 }}>Deals ({deals.length}) • Total Active/Won: {totalDealValueDisplay}</h4>
                            <button
                                type="button"
                                onClick={() => navigate(`/deals/new?accountId=${account.id}&accountName=${encodeURIComponent(account.name)}`)}
                            >
                                + Add Deal
                            </button>
                        </div>
                        {deals.length === 0 ? (
                            <div className="empty-state">No deals associated with this account yet.</div>
                        ) : (
                            <div className="table-container">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Deal Title</th>
                                            <th>Stage</th>
                                            <th>Value</th>
                                            <th>Probability</th>
                                            <th>Expected Close</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {deals.map((d) => (
                                            <tr key={d.id} className="recordList" onClick={() => navigate(`/deals/${d.id}`)}>
                                                <td style={{ fontWeight: 600 }}>{d.title}</td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(d.stage)}`}>{d.stage}</span></td>
                                                <td style={{ fontWeight: 600 }}>{formatCurrency(d.value, d.currency)}</td>
                                                <td>{d.probability}%</td>
                                                <td>{formatDate(d.expectedCloseDate)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'tickets' && account?.id && (
                    <div>
                        <div className="view-header" style={{ marginBottom: '0.75rem' }}>
                            <h4 style={{ margin: 0 }}>Support Tickets ({tickets.length})</h4>
                            <button type="button" onClick={() => navigate('/tickets/new')}>+ New Ticket</button>
                        </div>
                        {tickets.length === 0 ? (
                            <div className="empty-state">No support tickets for contacts in this account.</div>
                        ) : (
                            <div className="table-container">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Title</th>
                                            <th>Status</th>
                                            <th>Priority</th>
                                            <th>Contact</th>
                                            <th>Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {tickets.map((t) => (
                                            <tr key={t.id} className="recordList" onClick={() => navigate(`/tickets/${t.id}`)}>
                                                <td style={{ fontWeight: 600 }}>{t.title}</td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(t.status)}`}>{formatStatusLabel(t.status)}</span></td>
                                                <td><span className={`status-badge ${getStatusBadgeClass(t.priority)}`}>{t.priority}</span></td>
                                                <td>{t.contact || '—'}</td>
                                                <td>{formatDate(t.date)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'activities' && account?.id && (
                    <ActivityTimeline accountId={account.id} onCountChange={setActivityCount} />
                )}

                {activeTab === 'files' && account?.id && (
                    <AttachmentsPanel accountId={account.id} onCountChange={setFilesCount} />
                )}

                {activeTab === 'history' && account?.id && (
                    <AuditHistoryPanel entityType="Account" entityId={account.id} onCountChange={setHistoryCount} />
                )}
            </div>
        </div>
    );
}

export default AccountEdit;
