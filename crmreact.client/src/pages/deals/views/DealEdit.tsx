import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Deal } from '../models/Deal.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { GetPopupContext } from '../../../components/molecules/Popup.tsx';
import { Lookup } from '../../../components/molecules/Lookup.tsx';
import { AccountsList } from '../../accounts/views/AccountsList.tsx';
import { ContactsList } from '../../contacts/views/ContactsList.tsx';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { ActivityTimeline } from '../../../components/molecules/ActivityTimeline.tsx';
import { CurrencyInput } from '../../../components/molecules/CurrencyInput.tsx';
import {
    DEAL_STAGES,
    formatCurrency,
    formatDateInput,
    formatDateTime,
    getStatusBadgeClass,
    useUsersLookup
} from '../../../utils/formatters.ts';

export function DealEdit() {
    const { id } = useParams<{ id: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = GetPopupContext();
    const message = GetQuickMessageContext();
    const users = useUsersLookup();
    const accountGuid = useMemo(() => crypto.randomUUID(), []);
    const contactGuid = useMemo(() => crypto.randomUUID(), []);

    const [deal, setDeal] = useState<Deal>();
    const [activeTab, setActiveTab] = useState<string>('details');
    const [title, setTitle] = useState('');
    const [stage, setStage] = useState('Lead');
    const [value, setValue] = useState<number>(0);
    const [probability, setProbability] = useState<string>('20');
    const [expectedCloseDate, setExpectedCloseDate] = useState('');
    const [accountId, setAccountId] = useState('');
    const [accountName, setAccountName] = useState('');
    const [contactId, setContactId] = useState('');
    const [contactName, setContactName] = useState('');
    const [ownerId, setOwnerId] = useState('');
    const [notes, setNotes] = useState('');
    const [activityCount, setActivityCount] = useState(0);

    const [isLoading, setIsLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    const hydrate = (data: Deal) => {
        setDeal(data);
        setTitle(data.title || '');
        setStage(data.stage || 'Lead');
        setValue(Number(data.value ?? 0));
        setProbability(String(data.probability ?? 20));
        setExpectedCloseDate(data.expectedCloseDate ? formatDateInput(data.expectedCloseDate) : '');
        setAccountId(data.accountId || '');
        setAccountName(data.accountName || '');
        setContactId(data.contactId || '');
        setContactName(data.contactName || '');
        setOwnerId(data.ownerId || '');
        setNotes(data.notes || '');
    };

    const loadActivityCount = useCallback(async (dealId: string) => {
        try {
            const res = await fetch(`/api/Activity?dealId=${encodeURIComponent(dealId)}`);
            if (res.ok) {
                const json = await res.json();
                setActivityCount(json.count ?? (json.entities?.length || 0));
            }
        } catch { /* ignore */ }
    }, []);

    useEffect(() => {
        setActiveTab('details');
        if (!id || id.toLowerCase() === 'new') {
            const blank = new Deal();
            blank.accountId = searchParams.get('accountId') || '';
            blank.accountName = searchParams.get('accountName') || '';
            blank.contactId = searchParams.get('contactId') || '';
            blank.contactName = searchParams.get('contactName') || '';
            hydrate(blank);
            setActivityCount(0);
            setIsLoading(false);
            setNotFound(false);
            return;
        }

        setIsLoading(true);
        setNotFound(false);
        setError('');
        fetch(`/api/Deal/${id}`)
            .then(async (res) => {
                if (res.ok) {
                    const data: Deal = await res.json();
                    hydrate(data);
                    loadActivityCount(data.id);
                } else {
                    setNotFound(true);
                }
            })
            .catch(() => setError('Failed to load deal.'))
            .finally(() => setIsLoading(false));
    }, [id, searchParams, loadActivityCount]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSaving(true);
        const method = deal?.id ? 'PUT' : 'POST';

        fetch('/api/Deal', {
            method,
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
                Id: deal?.id ?? '',
                Title: title,
                Stage: stage,
                Value: Math.round((value || 0) * 100) / 100,
                Probability: Math.min(100, Math.max(0, Number(probability) || 0)),
                ExpectedCloseDate: expectedCloseDate || null,
                AccountId: accountId || null,
                ContactId: contactId || null,
                OwnerId: ownerId || null,
                Notes: notes || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    const saved: Deal = await res.json();
                    hydrate(saved);
                    message?.('Deal saved successfully!');
                    if (!deal?.id && saved.id) {
                        navigate(`/deals/${saved.id}`, { replace: true });
                    }
                } else {
                    const err = await res.json().catch(() => null);
                    setError(err?.detail || err?.title || 'Failed to save deal.');
                }
            })
            .catch(() => setError('Network error while saving deal.'))
            .finally(() => setIsSaving(false));
    };

    const isNew = !deal?.id;

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading deal...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={() => navigate('/deals')}>Back to Pipeline</button>
                </div>
                <div className="error-message">Deal could not be found.</div>
            </div>
        );
    }

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={() => navigate('/deals')}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                    Back to Pipeline
                </button>
                {!isNew && (
                    <div className="header-actions-group">
                        <span className={`status-badge ${getStatusBadgeClass(stage)}`}>{stage}</span>
                        <span className="record-badge">{formatCurrency(value)} • {probability}%</span>
                    </div>
                )}
            </div>

            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New Deal' : deal?.title || title}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {isNew ? 'Track a new sales opportunity in your pipeline.' : [accountName, contactName].filter(Boolean).join(' • ') || 'Deal Details'}
                        </p>
                    </div>
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'activities', label: 'Activities', count: activityCount }
                        ]}
                    />
                )}

                {activeTab === 'details' && (
                    <form className="form-container" onSubmit={handleSubmit}>
                        <div className="form-field full-width">
                            <label htmlFor="deal-title">Deal Title</label>
                            <input
                                id="deal-title"
                                placeholder="e.g. Acme Corp Annual Enterprise License"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="deal-stage">Stage</label>
                            <select
                                id="deal-stage"
                                value={stage}
                                onChange={(e) => {
                                    const nextStage = e.target.value;
                                    setStage(nextStage);
                                    if (nextStage === 'Won') setProbability('100');
                                    else if (nextStage === 'Lost') setProbability('0');
                                }}
                                disabled={isSaving}
                            >
                                {DEAL_STAGES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="deal-owner">Deal Owner</label>
                            <select
                                id="deal-owner"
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
                            <label htmlFor="deal-value">Deal Value (USD)</label>
                            <CurrencyInput
                                id="deal-value"
                                value={value}
                                onChange={setValue}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="deal-prob">Probability (%)</label>
                            <input
                                id="deal-prob"
                                type="number"
                                min="0"
                                max="100"
                                value={probability}
                                onChange={(e) => setProbability(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="deal-close">Expected Close Date</label>
                            <input
                                id="deal-close"
                                type="date"
                                value={expectedCloseDate}
                                onChange={(e) => setExpectedCloseDate(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                                <div style={{ flex: 1 }}>
                                    <Lookup title="Select Account" id={accountGuid} value={accountName} label="Account">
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
                                    <Lookup title="Select Primary Contact" id={contactGuid} value={contactName} label="Primary Contact">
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
                            <label htmlFor="deal-notes">Notes</label>
                            <textarea
                                id="deal-notes"
                                rows={3}
                                placeholder="Next steps, decision criteria, competitors..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        {error && <div className="error-message">{error}</div>}

                        <div className="form-actions">
                            <button type="submit" disabled={isSaving}>
                                {isSaving ? 'Saving...' : isNew ? 'Create Deal' : 'Save Changes'}
                            </button>
                        </div>

                        {!isNew && (
                            <div className="audit-meta" style={{ gridColumn: 'span 2' }}>
                                <span>Created: {formatDateTime(deal?.createdAt)}</span>
                                {deal?.createdBy && <span>Created By: {deal.createdBy}</span>}
                                {deal?.updatedAt && <span>Updated: {formatDateTime(deal.updatedAt)}</span>}
                            </div>
                        )}
                    </form>
                )}

                {activeTab === 'activities' && deal?.id && (
                    <ActivityTimeline
                        dealId={deal.id}
                        accountId={accountId || undefined}
                        contactId={contactId || undefined}
                        onCountChange={setActivityCount}
                    />
                )}
            </div>
        </div>
    );
}

export default DealEdit;
