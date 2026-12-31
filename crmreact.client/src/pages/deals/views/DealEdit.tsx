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
import { AttachmentsPanel } from '../../../components/molecules/AttachmentsPanel.tsx';
import { AuditHistoryPanel } from '../../../components/molecules/AuditHistoryPanel.tsx';
import { CurrencyInput } from '../../../components/molecules/CurrencyInput.tsx';
import { EmailComposerModal } from '../../../components/molecules/EmailComposerModal.tsx';
import {
    DEAL_STAGES,
    SUPPORTED_CURRENCIES,
    formatCurrency,
    formatDate,
    formatDateInput,
    formatDateTime,
    getCurrencySymbol,
    getStatusBadgeClass,
    useUsersLookup
} from '../../../utils/formatters.ts';
import type { ProductRecord } from '../../products/views/ProductsList.tsx';

interface DealLineItem {
    id: string;
    productId?: string;
    productName?: string;
    productSku?: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
    lineTotal: number;
}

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
    const [currency, setCurrency] = useState('USD');
    const [value, setValue] = useState<number>(0);
    const [probability, setProbability] = useState<string>('20');
    const [expectedCloseDate, setExpectedCloseDate] = useState('');
    const [accountId, setAccountId] = useState('');
    const [accountName, setAccountName] = useState('');
    const [contactId, setContactId] = useState('');
    const [contactName, setContactName] = useState('');
    const [ownerId, setOwnerId] = useState('');
    const [notes, setNotes] = useState('');

    // Line items / Quote state
    const [lineItems, setLineItems] = useState<DealLineItem[]>([]);
    const [catalog, setCatalog] = useState<ProductRecord[]>([]);
    const [selectedProdId, setSelectedProdId] = useState('');
    const [itemDesc, setItemDesc] = useState('');
    const [itemQty, setItemQty] = useState('1');
    const [itemPrice, setItemPrice] = useState(0);
    const [itemDiscount, setItemDiscount] = useState('0');
    const [addingItem, setAddingItem] = useState(false);

    const [activityCount, setActivityCount] = useState(0);
    const [filesCount, setFilesCount] = useState(0);
    const [historyCount, setHistoryCount] = useState(0);

    const [isLoading, setIsLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    const hydrate = (data: Deal) => {
        setDeal(data);
        setTitle(data.title || '');
        setStage(data.stage || 'Lead');
        setCurrency(data.currency || 'USD');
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

    const loadRelated = useCallback(async (dealId: string) => {
        try {
            const [aRes, iRes, fRes, hRes] = await Promise.all([
                fetch(`/api/Activity?dealId=${encodeURIComponent(dealId)}`),
                fetch(`/api/Deal/${dealId}/items`),
                fetch(`/api/Attachment?dealId=${encodeURIComponent(dealId)}`),
                fetch(`/api/AuditLog?entityType=Deal&entityId=${encodeURIComponent(dealId)}`)
            ]);
            if (aRes.ok) {
                const json = await aRes.json();
                setActivityCount(json.count ?? (json.entities?.length || 0));
            }
            if (iRes.ok) {
                setLineItems(await iRes.json());
            }
            if (fRes.ok) {
                const files = await fRes.json();
                setFilesCount(Array.isArray(files) ? files.length : 0);
            }
            if (hRes.ok) {
                const logs = await hRes.json();
                setHistoryCount(Array.isArray(logs) ? logs.length : 0);
            }
        } catch { /* ignore */ }
    }, []);

    useEffect(() => {
        fetch('/api/Product?isActive=true')
            .then(async (res) => {
                if (res.ok) {
                    const data = await res.json();
                    setCatalog(data.entities || []);
                }
            })
            .catch(() => {});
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
            setLineItems([]);
            setActivityCount(0);
            setFilesCount(0);
            setHistoryCount(0);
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
                    loadRelated(data.id);
                } else {
                    setNotFound(true);
                }
            })
            .catch(() => setError('Failed to load deal.'))
            .finally(() => setIsLoading(false));
    }, [id, searchParams, loadRelated]);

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
                Currency: currency,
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
                    } else if (saved.id) {
                        loadRelated(saved.id);
                    }
                } else {
                    const err = await res.json().catch(() => null);
                    setError(err?.detail || err?.title || 'Failed to save deal.');
                }
            })
            .catch(() => setError('Network error while saving deal.'))
            .finally(() => setIsSaving(false));
    };

    const handlePickProduct = (prodId: string) => {
        setSelectedProdId(prodId);
        const found = catalog.find((p) => p.id === prodId);
        if (found) {
            setItemDesc(found.name);
            setItemPrice(found.unitPrice);
        }
    };

    const handleAddLineItem = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!deal?.id || !itemDesc.trim()) return;
        setAddingItem(true);
        try {
            const res = await fetch(`/api/Deal/${deal.id}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    ProductId: selectedProdId || null,
                    Description: itemDesc.trim(),
                    Quantity: Math.max(0.01, Number(itemQty) || 1),
                    UnitPrice: Math.round(itemPrice * 100) / 100,
                    DiscountPercent: Math.min(100, Math.max(0, Number(itemDiscount) || 0))
                })
            });
            if (res.ok) {
                const data = await res.json();
                setSelectedProdId('');
                setItemDesc('');
                setItemQty('1');
                setItemPrice(0);
                setItemDiscount('0');
                if (typeof data.dealValue === 'number') setValue(data.dealValue);
                message?.('Line item added & Deal total updated!');
                loadRelated(deal.id);
            }
        } finally {
            setAddingItem(false);
        }
    };

    const handleDeleteLineItem = async (itemId: string) => {
        if (!deal?.id) return;
        const res = await fetch(`/api/Deal/${deal.id}/items/${itemId}`, { method: 'DELETE' });
        if (res.ok) {
            const data = await res.json();
            if (typeof data.dealValue === 'number') setValue(data.dealValue);
            message?.('Line item removed');
            loadRelated(deal.id);
        }
    };

    const handlePrintQuote = () => {
        const win = window.open('', '_blank', 'width=860,height=700');
        if (!win) return;
        const esc = (val: string | number | undefined | null) =>
            String(val ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

        const rowsHtml = lineItems.map((i) => `
            <tr>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${esc(i.description)}${i.productSku ? ` <small style="color:#64748b">(${esc(i.productSku)})</small>` : ''}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${esc(i.quantity)}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${esc(formatCurrency(i.unitPrice, currency))}</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${esc(i.discountPercent)}%</td>
                <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${esc(formatCurrency(i.lineTotal, currency))}</td>
            </tr>`).join('');

        win.document.write(`<!doctype html><html><head><title>Quote - ${esc(title)}</title></head>
            <body style="font-family:system-ui,sans-serif;padding:36px;color:#0f172a;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #4f46e5;padding-bottom:16px;margin-bottom:24px;">
                    <div>
                        <h1 style="margin:0;font-size:24px;">Sales Quote / Proposal</h1>
                        <p style="margin:4px 0 0 0;color:#475569;">${esc(title)}</p>
                    </div>
                    <div style="text-align:right;font-size:13px;color:#475569;">
                        <div><strong>Date:</strong> ${esc(formatDate(new Date()))}</div>
                        ${expectedCloseDate ? `<div><strong>Valid Until:</strong> ${esc(formatDate(expectedCloseDate))}</div>` : ''}
                        <div><strong>Currency:</strong> ${esc(currency)}</div>
                    </div>
                </div>
                <div style="margin-bottom:24px;font-size:14px;">
                    ${accountName ? `<div><strong>Account:</strong> ${esc(accountName)}</div>` : ''}
                    ${contactName ? `<div><strong>Prepared For:</strong> ${esc(contactName)}</div>` : ''}
                </div>
                <table style="width:100%;border-collapse:collapse;font-size:14px;">
                    <thead><tr style="background:#f1f5f9;">
                        <th style="text-align:left;padding:10px;">Item / Description</th>
                        <th style="text-align:right;padding:10px;">Qty</th>
                        <th style="text-align:right;padding:10px;">Unit Price</th>
                        <th style="text-align:right;padding:10px;">Discount</th>
                        <th style="text-align:right;padding:10px;">Line Total</th>
                    </tr></thead>
                    <tbody>${rowsHtml || `<tr><td colspan="5" style="padding:12px;">${esc(title)}</td></tr>`}</tbody>
                </table>
                <div style="margin-top:20px;text-align:right;font-size:20px;font-weight:800;color:#4f46e5;">
                    Total: ${esc(formatCurrency(lineItems.length > 0 ? lineItems.reduce((s, i) => s + i.lineTotal, 0) : value, currency))}
                </div>
                ${notes ? `<div style="margin-top:28px;padding:14px;background:#f8fafc;border-radius:8px;font-size:13px;"><strong>Terms & Notes:</strong><p style="white-space:pre-wrap;margin:6px 0 0 0;">${esc(notes)}</p></div>` : ''}
                <script>window.onload = () => window.print();</script>
            </body></html>`);
        win.document.close();
    };

    const handleOpenEmailModal = () => {
        const popupId = crypto.randomUUID();
        dispatch({
            id: popupId,
            type: 'add',
            title: 'Send Email from Template',
            content: (
                <EmailComposerModal
                    dealId={deal?.id}
                    accountId={accountId || undefined}
                    contactId={contactId || undefined}
                    onLogged={() => deal?.id && loadRelated(deal.id)}
                    onClose={() => dispatch({ id: popupId, type: 'remove' })}
                />
            )
        });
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

    const quoteTotal = lineItems.reduce((s, i) => s + i.lineTotal, 0);

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={() => navigate('/deals')}>
                    ← Back to Pipeline
                </button>
                {!isNew && (
                    <div className="header-actions-group">
                        <button type="button" className="btn-secondary" onClick={handleOpenEmailModal}>✉️ Email Template</button>
                        <button type="button" className="btn-secondary" onClick={handlePrintQuote}>🖨️ Print / PDF Quote</button>
                        <span className={`status-badge ${getStatusBadgeClass(stage)}`}>{stage}</span>
                        <span className="record-badge">{formatCurrency(value, currency)} • {probability}%</span>
                    </div>
                )}
            </div>

            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New Deal' : deal?.title || title}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {isNew ? 'Track a new sales opportunity in your pipeline.' : [accountName, contactName].filter(Boolean).join(' • ') || 'Deal Workspace'}
                        </p>
                    </div>
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'quote', label: 'Line Items / Quote', count: lineItems.length },
                            { id: 'files', label: 'Files', count: filesCount },
                            { id: 'activities', label: 'Activities', count: activityCount },
                            { id: 'history', label: 'History', count: historyCount }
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
                            <label htmlFor="deal-currency">Currency</label>
                            <select
                                id="deal-currency"
                                value={currency}
                                onChange={(e) => setCurrency(e.target.value)}
                                disabled={isSaving}
                            >
                                {SUPPORTED_CURRENCIES.map((c) => (
                                    <option key={c} value={c}>{c} ({getCurrencySymbol(c)})</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="deal-value">Deal Value ({currency})</label>
                            <CurrencyInput
                                id="deal-value"
                                value={value}
                                onChange={setValue}
                                currencySymbol={getCurrencySymbol(currency)}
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

                        <div className="form-field">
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

                {activeTab === 'quote' && deal?.id && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <form onSubmit={handleAddLineItem} style={{ background: 'var(--bg-surface-subtle)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
                            <div className="form-container">
                                <div className="form-field">
                                    <label htmlFor="li-prod">Product from Catalog (Optional)</label>
                                    <select id="li-prod" value={selectedProdId} onChange={(e) => handlePickProduct(e.target.value)}>
                                        <option value="">Custom line item...</option>
                                        {catalog.map((p) => (
                                            <option key={p.id} value={p.id}>{p.name} ({formatCurrency(p.unitPrice, p.currency)})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="form-field">
                                    <label htmlFor="li-desc">Item Description</label>
                                    <input id="li-desc" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="e.g. Annual Seat License" required />
                                </div>
                                <div className="form-field">
                                    <label htmlFor="li-qty">Quantity</label>
                                    <input id="li-qty" type="number" min="0.01" step="0.01" value={itemQty} onChange={(e) => setItemQty(e.target.value)} required />
                                </div>
                                <div className="form-field">
                                    <label htmlFor="li-price">Unit Price ({currency})</label>
                                    <CurrencyInput id="li-price" value={itemPrice} onChange={setItemPrice} currencySymbol={getCurrencySymbol(currency)} />
                                </div>
                                <div className="form-field">
                                    <label htmlFor="li-disc">Discount (%)</label>
                                    <input id="li-disc" type="number" min="0" max="100" step="0.5" value={itemDiscount} onChange={(e) => setItemDiscount(e.target.value)} />
                                </div>
                                <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                                    <button type="submit" disabled={addingItem || !itemDesc.trim()}>
                                        {addingItem ? 'Adding...' : '+ Add Line Item'}
                                    </button>
                                </div>
                            </div>
                        </form>

                        {lineItems.length === 0 ? (
                            <div className="empty-state">No line items yet. Add products above to auto-calculate the quote total.</div>
                        ) : (
                            <div className="table-container" style={{ margin: 0 }}>
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Description</th>
                                            <th>Qty</th>
                                            <th>Unit Price</th>
                                            <th>Discount</th>
                                            <th>Line Total</th>
                                            <th style={{ width: '80px', textAlign: 'right' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {lineItems.map((i) => (
                                            <tr key={i.id}>
                                                <td style={{ fontWeight: 600 }}>{i.description}</td>
                                                <td>{i.quantity}</td>
                                                <td>{formatCurrency(i.unitPrice, currency)}</td>
                                                <td>{i.discountPercent}%</td>
                                                <td style={{ fontWeight: 700 }}>{formatCurrency(i.lineTotal, currency)}</td>
                                                <td style={{ textAlign: 'right' }}>
                                                    <button type="button" className="action-btn-danger" onClick={() => handleDeleteLineItem(i.id)}>×</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'var(--bg-surface-subtle)', borderRadius: 'var(--radius-md)' }}>
                            <strong style={{ fontSize: '1rem' }}>Quote Total: {formatCurrency(quoteTotal, currency)}</strong>
                            <button type="button" className="btn-secondary" onClick={handlePrintQuote}>🖨️ Print / Save PDF Quote</button>
                        </div>
                    </div>
                )}

                {activeTab === 'files' && deal?.id && (
                    <AttachmentsPanel dealId={deal.id} onCountChange={setFilesCount} />
                )}

                {activeTab === 'activities' && deal?.id && (
                    <ActivityTimeline
                        dealId={deal.id}
                        accountId={accountId || undefined}
                        contactId={contactId || undefined}
                        onCountChange={setActivityCount}
                    />
                )}

                {activeTab === 'history' && deal?.id && (
                    <AuditHistoryPanel entityType="Deal" entityId={deal.id} onCountChange={setHistoryCount} />
                )}
            </div>
        </div>
    );
}

export default DealEdit;
