import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Deal } from '../models/Deal.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import {
    DEAL_STAGES,
    downloadCsv,
    formatCurrency,
    formatMultiCurrencyTotals,
    formatDate,
    getStatusBadgeClass
} from '../../../utils/formatters.ts';
import styles from './DealsList.module.css';

const PAGE_SIZE = 10;

export function DealsList() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
    const [deals, setDeals] = useState<Deal[]>();
    const [totalCount, setTotalCount] = useState<number>(0);
    const [filter, setFilter] = useState<string>('');
    const [stageFilter, setStageFilter] = useState<string>(searchParams.get('stage') || 'all');
    const [sortBy, setSortBy] = useState<string>('createdAt');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
    const [currentPage, setCurrentPage] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(0);
    const [dragOverStage, setDragOverStage] = useState<string | null>(null);

    const buildQuery = useCallback((fil: string, stage: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (stage && stage !== 'all') params.set('stage', stage);
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const loadDeals = useCallback(async () => {
        try {
            const pageArg = viewMode === 'table' ? currentPage : undefined;
            const stageArg = viewMode === 'kanban' ? 'all' : stageFilter;
            const res = await fetch('/api/Deal?' + buildQuery(filter, stageArg, sortBy, sortDir, pageArg));
            if (res.ok) {
                const data = await res.json();
                const count = data.count || 0;
                setDeals(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load deals', err);
        }
    }, [viewMode, currentPage, stageFilter, filter, sortBy, sortDir, buildQuery]);

    useEffect(() => {
        loadDeals();
    }, [loadDeals]);

    const handleMoveStage = async (dealId: string, targetStage: string) => {
        // Optimistic update
        setDeals((prev) =>
            prev?.map((d) =>
                d.id === dealId
                    ? { ...d, stage: targetStage, probability: targetStage === 'Won' ? 100 : targetStage === 'Lost' ? 0 : d.probability }
                    : d
            )
        );
        try {
            const res = await fetch(`/api/Deal/${dealId}/stage`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ stage: targetStage })
            });
            if (res.ok) {
                message?.(`Deal moved to ${targetStage}`);
                loadDeals();
            } else {
                loadDeals();
            }
        } catch {
            loadDeals();
        }
    };

    const removeDeal = (deal: Deal) => {
        confirmDialog({
            title: 'Delete Deal',
            message: `Are you sure you want to delete "${deal.title}" (${formatCurrency(deal.value, deal.currency)})?`,
            confirmLabel: 'Delete Deal',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Deal/${deal.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('Deal deleted!');
                    loadDeals();
                } else {
                    message?.('Failed to delete deal.');
                }
            }
        });
    };

    const handleDragStart = (e: React.DragEvent, dealId: string) => {
        e.dataTransfer.setData('text/plain', dealId);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDrop = (e: React.DragEvent, stage: string) => {
        e.preventDefault();
        setDragOverStage(null);
        const dealId = e.dataTransfer.getData('text/plain');
        if (dealId) {
            const existing = deals?.find((d) => d.id === dealId);
            if (existing && existing.stage !== stage) {
                handleMoveStage(dealId, stage);
            }
        }
    };

    const handleSort = (col: string) => {
        if (sortBy === col) setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        else { setSortBy(col); setSortDir('desc'); }
        setCurrentPage(0);
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/Deal/export?' + buildQuery(filter, stageFilter, sortBy, sortDir), 'deals.csv');
        message?.(ok ? 'Exported deals CSV!' : 'Failed to export CSV.');
    };

    const activeDeals = (deals || []).filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');
    const wonDeals = (deals || []).filter((d) => d.stage === 'Won');
    const totalPipelineDisplay = formatMultiCurrencyTotals(activeDeals);
    const weightedPipelineDisplay = formatMultiCurrencyTotals(
        activeDeals.map((d) => ({ value: (d.value || 0) * ((d.probability || 0) / 100), currency: d.currency }))
    );
    const wonValueDisplay = formatMultiCurrencyTotals(wonDeals);

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Sales Pipeline
                        <span className="record-badge">{totalCount}</span>
                    </h2>
                </div>
                <div className="header-actions-group">
                    <div className={styles.viewToggle}>
                        <button
                            type="button"
                            className={`${styles.viewToggleBtn} ${viewMode === 'kanban' ? styles.viewToggleBtnActive : ''}`}
                            onClick={() => setViewMode('kanban')}
                        >
                            Kanban
                        </button>
                        <button
                            type="button"
                            className={`${styles.viewToggleBtn} ${viewMode === 'table' ? styles.viewToggleBtnActive : ''}`}
                            onClick={() => setViewMode('table')}
                        >
                            Table
                        </button>
                    </div>
                    <button type="button" className="btn-secondary" onClick={handleExport}>
                        Export CSV
                    </button>
                    <button type="button" onClick={() => navigate('/deals/new')}>
                        + New Deal
                    </button>
                </div>
            </div>

            <div className={styles.summaryStrip}>
                <div className={styles.summaryBox}>
                    <span className={styles.summaryLabel}>Active Pipeline</span>
                    <span className={styles.summaryValue}>{totalPipelineDisplay}</span>
                </div>
                <div className={styles.summaryBox}>
                    <span className={styles.summaryLabel}>Weighted Forecast</span>
                    <span className={styles.summaryValue}>{weightedPipelineDisplay}</span>
                </div>
                <div className={styles.summaryBox}>
                    <span className={styles.summaryLabel}>Won Revenue</span>
                    <span className={styles.summaryValue} style={{ color: 'var(--success-text)' }}>{wonValueDisplay}</span>
                </div>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    setCurrentPage(0);
                    loadDeals();
                }}
                className="view-toolbar"
            >
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search deals by title, account, contact..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            {viewMode === 'table' && (
                <div className="filter-pills">
                    {['all', 'active', ...DEAL_STAGES].map((st) => (
                        <button
                            key={st}
                            type="button"
                            className={`filter-pill ${stageFilter === st ? 'active' : ''}`}
                            onClick={() => {
                                setStageFilter(st);
                                setCurrentPage(0);
                                const next = new URLSearchParams(searchParams);
                                if (st === 'all') next.delete('stage');
                                else next.set('stage', st);
                                setSearchParams(next, { replace: true });
                            }}
                        >
                            {st === 'all' ? 'All Stages' : st === 'active' ? 'Open Pipeline' : st}
                        </button>
                    ))}
                </div>
            )}

            {deals === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading sales pipeline...</span>
                </div>
            ) : viewMode === 'kanban' ? (
                <div className={styles.kanbanBoard}>
                    {DEAL_STAGES.map((stage) => {
                        const colDeals = deals.filter((d) => d.stage === stage);
                        const colTotalDisplay = formatMultiCurrencyTotals(colDeals);
                        return (
                            <div
                                key={stage}
                                className={`${styles.kanbanCol} ${dragOverStage === stage ? styles.kanbanColOver : ''}`}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setDragOverStage(stage);
                                }}
                                onDragLeave={() => setDragOverStage(null)}
                                onDrop={(e) => handleDrop(e, stage)}
                            >
                                <div className={styles.kanbanColHeader}>
                                    <div className={styles.kanbanColTitleRow}>
                                        <span className={styles.kanbanColTitle}>{stage}</span>
                                        <span className="record-badge">{colDeals.length}</span>
                                    </div>
                                    <span className={styles.kanbanColTotal}>{colTotalDisplay}</span>
                                </div>
                                <div className={styles.kanbanColBody}>
                                    {colDeals.length === 0 ? (
                                        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', padding: '1.5rem 0.5rem' }}>
                                            Drop deal here
                                        </div>
                                    ) : (
                                        colDeals.map((deal) => (
                                            <div
                                                key={deal.id}
                                                className={styles.dealCard}
                                                draggable
                                                onDragStart={(e) => handleDragStart(e, deal.id)}
                                            >
                                                <div
                                                    className={styles.dealTitle}
                                                    onClick={() => navigate(`/deals/${deal.id}`)}
                                                >
                                                    {deal.title}
                                                </div>
                                                <div className={styles.dealValueRow}>
                                                    <span className={styles.dealValue}>{formatCurrency(deal.value, deal.currency)}</span>
                                                    <span className="record-badge">{deal.probability}%</span>
                                                </div>
                                                <div className={styles.dealMeta}>
                                                    {deal.accountName && <span>🏢 {deal.accountName}</span>}
                                                    {deal.contactName && <span>👤 {deal.contactName}</span>}
                                                    {deal.expectedCloseDate && <span>📅 Close: {formatDate(deal.expectedCloseDate)}</span>}
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem', gap: '0.35rem' }}>
                                                    <select
                                                        value={deal.stage}
                                                        aria-label={`Move ${deal.title} stage`}
                                                        style={{ fontSize: '0.72rem', padding: '0.2rem 0.35rem', width: 'auto' }}
                                                        onChange={(e) => handleMoveStage(deal.id, e.target.value)}
                                                    >
                                                        {DEAL_STAGES.map((s) => (
                                                            <option key={s} value={s}>{s}</option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        type="button"
                                                        className="action-btn-danger"
                                                        onClick={() => removeDeal(deal)}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : deals.length === 0 ? (
                <div className="empty-state">
                    <p>No deals found matching your criteria.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th className="sortable" onClick={() => handleSort('title')}>
                                        Deal <span className="sort-indicator">{sortIcon('title')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('stage')}>
                                        Stage <span className="sort-indicator">{sortIcon('stage')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('value')}>
                                        Value <span className="sort-indicator">{sortIcon('value')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('probability')}>
                                        Prob. <span className="sort-indicator">{sortIcon('probability')}</span>
                                    </th>
                                    <th>Account</th>
                                    <th>Owner</th>
                                    <th className="sortable" onClick={() => handleSort('expectedCloseDate')}>
                                        Expected Close <span className="sort-indicator">{sortIcon('expectedCloseDate')}</span>
                                    </th>
                                    <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {deals.map((deal) => (
                                    <tr key={deal.id} className="recordList" onClick={() => navigate(`/deals/${deal.id}`)}>
                                        <td style={{ fontWeight: 600 }}>{deal.title}</td>
                                        <td><span className={`status-badge ${getStatusBadgeClass(deal.stage)}`}>{deal.stage}</span></td>
                                        <td style={{ fontWeight: 700 }}>{formatCurrency(deal.value, deal.currency)}</td>
                                        <td>{deal.probability}%</td>
                                        <td>{deal.accountName || '—'}</td>
                                        <td>{deal.ownerName || '—'}</td>
                                        <td>{formatDate(deal.expectedCloseDate)}</td>
                                        <td style={{ textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                className="action-btn-danger"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    removeDeal(deal);
                                                }}
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <Pagination
                        totalPages={totalPages}
                        currentPage={currentPage}
                        onPageChange={(p) => setCurrentPage(p)}
                    />
                </>
            )}
        </div>
    );
}

export default DealsList;
