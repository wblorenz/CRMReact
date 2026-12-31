import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { downloadCsv, formatCurrency } from '../../../utils/formatters.ts';

export interface ProductRecord {
    id: string;
    name: string;
    sku?: string;
    description?: string;
    unitPrice: number;
    currency: string;
    billingCycle: string;
    isActive: boolean;
    createdAt?: string;
}

const PAGE_SIZE = 10;

export function ProductsList() {
    const navigate = useNavigate();
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [products, setProducts] = useState<ProductRecord[]>();
    const [totalCount, setTotalCount] = useState(0);
    const [filter, setFilter] = useState('');
    const [cycleFilter, setCycleFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    const buildQuery = useCallback((fil: string, cycle: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            params.set('from', String(page * PAGE_SIZE));
            params.set('to', String((page + 1) * PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (cycle !== 'all') params.set('billingCycle', cycle);
        return params.toString();
    }, []);

    const loadProducts = useCallback(async () => {
        try {
            const res = await fetch('/api/Product?' + buildQuery(filter, cycleFilter, currentPage));
            if (res.ok) {
                const data = await res.json();
                const count = data.count || 0;
                setProducts(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load products', err);
        }
    }, [filter, cycleFilter, currentPage, buildQuery]);

    useEffect(() => {
        loadProducts();
    }, [loadProducts]);

    const handleDelete = (p: ProductRecord) => {
        confirmDialog({
            title: 'Delete Product',
            message: `Delete "${p.name}" from the product catalog?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Product/${p.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('Product deleted!');
                    loadProducts();
                }
            }
        });
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/Product/export?' + buildQuery(filter, cycleFilter), 'products.csv');
        message?.(ok ? 'Exported products CSV!' : 'Failed to export CSV.');
    };

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Products & Services
                        <span className="record-badge">{totalCount}</span>
                    </h2>
                </div>
                <div className="header-actions-group">
                    <button type="button" className="btn-secondary" onClick={handleExport}>Export CSV</button>
                    <button type="button" onClick={() => navigate('/products/new')}>+ New Product</button>
                </div>
            </div>

            <form
                onSubmit={(e) => { e.preventDefault(); setCurrentPage(0); loadProducts(); }}
                className="view-toolbar"
            >
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search products by name, SKU, or description..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            <div className="filter-pills">
                {['all', 'OneTime', 'Monthly', 'Annual'].map((c) => (
                    <button
                        key={c}
                        type="button"
                        className={`filter-pill ${cycleFilter === c ? 'active' : ''}`}
                        onClick={() => { setCycleFilter(c); setCurrentPage(0); }}
                    >
                        {c === 'all' ? 'All Billing Cycles' : c === 'OneTime' ? 'One-Time' : c}
                    </button>
                ))}
            </div>

            {products === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading products...</span>
                </div>
            ) : products.length === 0 ? (
                <div className="empty-state">
                    <p>No products in your catalog yet. Add products to build itemized Deal quotes.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Product Name</th>
                                    <th>SKU</th>
                                    <th>Unit Price</th>
                                    <th>Billing Cycle</th>
                                    <th>Status</th>
                                    <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.map((p) => (
                                    <tr key={p.id} className="recordList" onClick={() => navigate(`/products/${p.id}`)}>
                                        <td>
                                            <div style={{ fontWeight: 600 }}>{p.name}</div>
                                            {p.description && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.description}</div>}
                                        </td>
                                        <td>{p.sku || '—'}</td>
                                        <td style={{ fontWeight: 700 }}>{formatCurrency(p.unitPrice, p.currency)}</td>
                                        <td><span className="record-badge">{p.billingCycle === 'OneTime' ? 'One-Time' : p.billingCycle}</span></td>
                                        <td>
                                            <span className={`status-badge ${p.isActive ? 'badge-success' : 'badge-neutral'}`}>
                                                {p.isActive ? 'Active' : 'Archived'}
                                            </span>
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                className="action-btn-danger"
                                                onClick={(e) => { e.stopPropagation(); handleDelete(p); }}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination totalPages={totalPages} currentPage={currentPage} onPageChange={setCurrentPage} />
                </>
            )}
        </div>
    );
}

export default ProductsList;
