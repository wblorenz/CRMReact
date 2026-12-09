import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Ticket } from '../models/Ticket.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import {
    TICKET_PRIORITIES,
    TICKET_STATUSES,
    downloadCsv,
    formatDate,
    formatStatusLabel,
    getStatusBadgeClass,
    isOverdue
} from '../../../utils/formatters.ts';

export interface TicketsListProps {
    showEditing: boolean;
}

const PAGE_SIZE = 10;

export function TicketsList(props: TicketsListProps) {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [tickets, setTickets] = useState<Ticket[]>();
    const [totalCount, setTotalCount] = useState<number>(0);
    const [filter, setFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
    const [priorityFilter, setPriorityFilter] = useState<string>(searchParams.get('priority') || 'all');
    const [sortBy, setSortBy] = useState<string>('date');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
    const [currentPage, setCurrentPage] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(0);

    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    useEffect(() => {
        const st = searchParams.get('status');
        const pr = searchParams.get('priority');
        if (st && st !== statusFilter) setStatusFilter(st);
        if (pr && pr !== priorityFilter) setPriorityFilter(pr);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchParams]);

    const buildQuery = useCallback((fil: string, st: string, pr: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (st && st !== 'all') params.set('status', st);
        if (pr && pr !== 'all') params.set('priority', pr);
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const populateTickets = useCallback(async (fil: string, st: string, pr: string, sort: string, dir: string, page: number) => {
        try {
            const response = await fetch('/api/Ticket?' + buildQuery(fil, st, pr, sort, dir, page));
            if (response.ok) {
                const data = await response.json();
                const count = data.count || 0;
                setTickets(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load tickets', err);
        }
    }, [buildQuery]);

    useEffect(() => {
        populateTickets(filter, statusFilter, priorityFilter, sortBy, sortDir, currentPage);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, statusFilter, priorityFilter, sortBy, sortDir]);

    function removeTicket(tick: Ticket) {
        confirmDialog({
            title: 'Delete Ticket',
            message: `Are you sure you want to delete ticket "${tick.title}" and all of its comments?`,
            confirmLabel: 'Delete Ticket',
            variant: 'danger',
            onConfirm: async () => {
                try {
                    const res = await fetch('/api/Ticket/' + tick.id, {
                        method: 'DELETE',
                        headers: { Accept: 'application/json' }
                    });
                    if (res.ok) {
                        populateTickets(filter, statusFilter, priorityFilter, sortBy, sortDir, currentPage);
                        message?.('Ticket deleted!');
                    } else {
                        const json = await res.json().catch(() => null);
                        message?.(json?.detail || 'Unable to delete ticket.');
                    }
                } catch {
                    message?.('Network error while deleting ticket.');
                }
            }
        });
    }

    const handleFilterSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setCurrentPage(0);
        populateTickets(filter, statusFilter, priorityFilter, sortBy, sortDir, 0);
    };

    const handleStatusChange = (st: string) => {
        setStatusFilter(st);
        setCurrentPage(0);
        const next = new URLSearchParams(searchParams);
        if (st === 'all') next.delete('status');
        else next.set('status', st);
        setSearchParams(next, { replace: true });
    };

    const handleSort = (col: string) => {
        if (sortBy === col) setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        else { setSortBy(col); setSortDir('asc'); }
        setCurrentPage(0);
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/Ticket/export?' + buildQuery(filter, statusFilter, priorityFilter, sortBy, sortDir), 'tickets.csv');
        message?.(ok ? 'Exported tickets CSV!' : 'Failed to export CSV.');
    };

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Tickets
                        <span className="record-badge">{totalCount}</span>
                    </h2>
                </div>
                {props.showEditing && (
                    <div className="header-actions-group">
                        <button type="button" className="btn-secondary" onClick={handleExport}>
                            Export CSV
                        </button>
                        <button type="button" onClick={() => navigate('/tickets/new')}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            New Ticket
                        </button>
                    </div>
                )}
            </div>

            <form onSubmit={handleFilterSubmit} className="view-toolbar">
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search tickets by title, description, category, tags..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                <select
                    className="inline-select"
                    value={priorityFilter}
                    onChange={(e) => {
                        setPriorityFilter(e.target.value);
                        setCurrentPage(0);
                    }}
                    aria-label="Filter by priority"
                >
                    <option value="all">All Priorities</option>
                    {TICKET_PRIORITIES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                    ))}
                </select>
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            <div className="filter-pills">
                {[
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'All Active' },
                    ...TICKET_STATUSES.map((s) => ({ id: s, label: formatStatusLabel(s) }))
                ].map((pill) => (
                    <button
                        key={pill.id}
                        type="button"
                        className={`filter-pill ${statusFilter === pill.id ? 'active' : ''}`}
                        onClick={() => handleStatusChange(pill.id)}
                    >
                        {pill.label}
                    </button>
                ))}
            </div>

            {tickets === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading tickets...</span>
                </div>
            ) : tickets.length === 0 ? (
                <div className="empty-state">
                    <p>No tickets found matching your criteria.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table" aria-labelledby="tableLabel">
                            <thead>
                                <tr>
                                    <th className="sortable" onClick={() => handleSort('title')}>
                                        Title <span className="sort-indicator">{sortIcon('title')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('status')}>
                                        Status <span className="sort-indicator">{sortIcon('status')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('priority')}>
                                        Priority <span className="sort-indicator">{sortIcon('priority')}</span>
                                    </th>
                                    <th>Contact</th>
                                    <th>Assignee</th>
                                    <th className="sortable" onClick={() => handleSort('dueDate')}>
                                        Due Date <span className="sort-indicator">{sortIcon('dueDate')}</span>
                                    </th>
                                    {props.showEditing && <th style={{ width: '90px', textAlign: 'right' }}>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {tickets.map((ticket) => {
                                    const isClosed = ticket.status === 'Resolved' || ticket.status === 'Closed';
                                    const overdue = isOverdue(ticket.dueDate, isClosed);
                                    return (
                                        <tr
                                            key={ticket.id}
                                            onClick={() => {
                                                if (props.showEditing) navigate(`/tickets/${ticket.id}`);
                                            }}
                                            className="recordList"
                                        >
                                            <td>
                                                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                                    <span>{ticket.title}</span>
                                                    {(ticket.commentCount ?? 0) > 0 && (
                                                        <span className="record-badge" title="Comments">💬 {ticket.commentCount}</span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {ticket.category ? `[${ticket.category}] ` : ''}{ticket.description}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`status-badge ${getStatusBadgeClass(ticket.status)}`}>
                                                    {formatStatusLabel(ticket.status)}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`status-badge ${getStatusBadgeClass(ticket.priority)}`}>
                                                    {ticket.priority || 'Medium'}
                                                </span>
                                            </td>
                                            <td>
                                                {ticket.contact ? (
                                                    <div>
                                                        <span className="status-badge badge-primary">{ticket.contact}</span>
                                                        {ticket.account && (
                                                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{ticket.account}</div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                                                )}
                                            </td>
                                            <td>{ticket.assignedToUserName || <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}</td>
                                            <td>
                                                {ticket.dueDate ? (
                                                    <span style={{ color: overdue ? 'var(--danger-text)' : 'var(--text-secondary)', fontWeight: overdue ? 700 : 400 }}>
                                                        {formatDate(ticket.dueDate)} {overdue ? '(Overdue)' : ''}
                                                    </span>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>—</span>
                                                )}
                                            </td>
                                            {props.showEditing && (
                                                <td style={{ textAlign: 'right' }}>
                                                    <button
                                                        type="button"
                                                        className="action-btn-danger"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            removeTicket(ticket);
                                                        }}
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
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

export default TicketsList;
