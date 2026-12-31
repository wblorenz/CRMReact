import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { CurrencyInput } from '../../../components/molecules/CurrencyInput.tsx';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { AuditHistoryPanel } from '../../../components/molecules/AuditHistoryPanel.tsx';
import { SUPPORTED_CURRENCIES, getCurrencySymbol } from '../../../utils/formatters.ts';
import type { ProductRecord } from './ProductsList.tsx';

export function ProductEdit() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const message = GetQuickMessageContext();

    const [product, setProduct] = useState<ProductRecord>();
    const [activeTab, setActiveTab] = useState('details');
    const [name, setName] = useState('');
    const [sku, setSku] = useState('');
    const [description, setDescription] = useState('');
    const [unitPrice, setUnitPrice] = useState(0);
    const [currency, setCurrency] = useState('USD');
    const [billingCycle, setBillingCycle] = useState('OneTime');
    const [isActive, setIsActive] = useState(true);
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setActiveTab('details');
        if (!id || id.toLowerCase() === 'new') {
            setProduct(undefined);
            setName('');
            setSku('');
            setDescription('');
            setUnitPrice(0);
            setCurrency('USD');
            setBillingCycle('OneTime');
            setIsActive(true);
            return;
        }
        setIsLoading(true);
        fetch(`/api/Product/${id}`)
            .then(async (res) => {
                if (res.ok) {
                    const data: ProductRecord = await res.json();
                    setProduct(data);
                    setName(data.name || '');
                    setSku(data.sku || '');
                    setDescription(data.description || '');
                    setUnitPrice(Number(data.unitPrice ?? 0));
                    setCurrency(data.currency || 'USD');
                    setBillingCycle(data.billingCycle || 'OneTime');
                    setIsActive(data.isActive ?? true);
                }
            })
            .finally(() => setIsLoading(false));
    }, [id]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSaving(true);
        try {
            const method = product?.id ? 'PUT' : 'POST';
            const res = await fetch('/api/Product', {
                method,
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    Id: product?.id ?? '',
                    Name: name.trim(),
                    Sku: sku.trim() || null,
                    Description: description.trim() || null,
                    UnitPrice: Math.round(unitPrice * 100) / 100,
                    Currency: currency,
                    BillingCycle: billingCycle,
                    IsActive: isActive
                })
            });
            if (res.ok) {
                message?.('Product saved!');
                navigate('/products');
            } else {
                const err = await res.json().catch(() => null);
                setError(err?.detail || err?.title || 'Failed to save product.');
            }
        } finally {
            setIsSaving(false);
        }
    };

    const isNew = !product?.id;

    if (isLoading) {
        return <div className="empty-state"><div className="crm-spinner" style={{ margin: '0 auto' }} /></div>;
    }

    return (
        <div>
            <div className="view-header">
                <button type="button" className="btn-secondary" onClick={() => navigate('/products')}>← Back to Products</button>
            </div>
            <div className="form-card-wide">
                <div className="form-card-header">
                    <h3 style={{ margin: 0 }}>{isNew ? 'Create Product' : product?.name}</h3>
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'history', label: 'History' }
                        ]}
                    />
                )}

                {activeTab === 'details' && (
                    <form className="form-container" onSubmit={handleSubmit}>
                        <div className="form-field">
                            <label htmlFor="prod-name">Product Name</label>
                            <input id="prod-name" value={name} onChange={(e) => setName(e.target.value)} required disabled={isSaving} />
                        </div>
                        <div className="form-field">
                            <label htmlFor="prod-sku">SKU / Code</label>
                            <input id="prod-sku" placeholder="e.g. PRO-ANNUAL" value={sku} onChange={(e) => setSku(e.target.value)} disabled={isSaving} />
                        </div>
                        <div className="form-field">
                            <label htmlFor="prod-currency">Currency</label>
                            <select id="prod-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={isSaving}>
                                {SUPPORTED_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div className="form-field">
                            <label htmlFor="prod-price">Unit Price ({currency})</label>
                            <CurrencyInput
                                id="prod-price"
                                value={unitPrice}
                                onChange={setUnitPrice}
                                currencySymbol={getCurrencySymbol(currency)}
                                disabled={isSaving}
                            />
                        </div>
                        <div className="form-field">
                            <label htmlFor="prod-cycle">Billing Cycle</label>
                            <select id="prod-cycle" value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)} disabled={isSaving}>
                                <option value="OneTime">One-Time</option>
                                <option value="Monthly">Monthly</option>
                                <option value="Annual">Annual</option>
                            </select>
                        </div>
                        <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '0.5rem 0' }}>
                                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} style={{ width: '16px', height: '16px' }} />
                                Active in Catalog
                            </label>
                        </div>
                        <div className="form-field full-width">
                            <label htmlFor="prod-desc">Description</label>
                            <textarea id="prod-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} disabled={isSaving} />
                        </div>
                        {error && <div className="error-message">{error}</div>}
                        <div className="form-actions">
                            <button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : isNew ? 'Create Product' : 'Save Changes'}</button>
                        </div>
                    </form>
                )}

                {activeTab === 'history' && product?.id && (
                    <AuditHistoryPanel entityType="Product" entityId={product.id} />
                )}
            </div>
        </div>
    );
}

export default ProductEdit;
