import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Contact } from '../models/Contact.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { SearchInput } from '../../../components/molecules/SearchInput.tsx';
import { Pagination } from '../../../components/molecules/Pagination.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import { CONTACT_ROLES, downloadCsv } from '../../../utils/formatters.ts';

export interface ContactListProps {
    showEditing: boolean;
    contactSelected?: (con: Contact) => void;
}

const PAGE_SIZE = 10;

export function ContactsList(props: ContactListProps) {
    const navigate = useNavigate();
    const [contacts, setContacts] = useState<Contact[]>();
    const [totalCount, setTotalCount] = useState<number>(0);
    const [filter, setFilter] = useState<string>('');
    const [roleFilter, setRoleFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<string>('name');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
    const [currentPage, setCurrentPage] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(0);
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const buildQuery = useCallback((fil: string, role: string, sort: string, dir: string, page?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) {
            const from = page * PAGE_SIZE;
            params.set('from', String(from));
            params.set('to', String(from + PAGE_SIZE));
        }
        if (fil.trim()) params.set('filter', fil.trim());
        if (role && role !== 'all') params.set('role', role);
        params.set('sortBy', sort);
        params.set('sortDir', dir);
        return params.toString();
    }, []);

    const populateContacts = useCallback(async (fil: string, role: string, sort: string, dir: string, page: number) => {
        try {
            const response = await fetch('/api/Contact?' + buildQuery(fil, role, sort, dir, page));
            if (response.ok) {
                const data = await response.json();
                const count = data.count || 0;
                setContacts(data.entities || []);
                setTotalCount(count);
                setTotalPages(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
            }
        } catch (err) {
            console.error('Failed to load contacts', err);
        }
    }, [buildQuery]);

    useEffect(() => {
        populateContacts(filter, roleFilter, sortBy, sortDir, currentPage);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, roleFilter, sortBy, sortDir]);

    function removeContact(con: Contact) {
        confirmDialog({
            title: 'Delete Contact',
            message: `Are you sure you want to delete "${con.name}"?`,
            confirmLabel: 'Delete Contact',
            variant: 'danger',
            onConfirm: async () => {
                try {
                    const res = await fetch('/api/Contact/' + con.id, {
                        method: 'DELETE',
                        headers: { Accept: 'application/json' }
                    });
                    if (res.ok) {
                        populateContacts(filter, roleFilter, sortBy, sortDir, currentPage);
                        message?.('Contact deleted!');
                    } else {
                        const json = await res.json().catch(() => null);
                        message?.(json?.detail || 'Unable to delete contact.');
                    }
                } catch {
                    message?.('Network error while deleting contact.');
                }
            }
        });
    }

    const handleFilterSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setCurrentPage(0);
        populateContacts(filter, roleFilter, sortBy, sortDir, 0);
    };

    const handleSort = (col: string) => {
        if (sortBy === col) setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        else { setSortBy(col); setSortDir('asc'); }
        setCurrentPage(0);
    };

    const handleExport = async () => {
        const ok = await downloadCsv('/api/Contact/export?' + buildQuery(filter, roleFilter, sortBy, sortDir), 'contacts.csv');
        message?.(ok ? 'Exported contacts CSV!' : 'Failed to export CSV.');
    };

    const sortIcon = (col: string) => sortBy === col ? (sortDir === 'asc' ? '▲' : '▼') : '';

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Contacts
                        {props.showEditing && <span className="record-badge">{totalCount}</span>}
                    </h2>
                </div>
                {props.showEditing && (
                    <div className="header-actions-group">
                        <button type="button" className="btn-secondary" onClick={handleExport}>
                            Export CSV
                        </button>
                        <button type="button" onClick={() => navigate('/contacts/new')}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="5" x2="12" y2="19"></line>
                                <line x1="5" y1="12" x2="19" y2="12"></line>
                            </svg>
                            New Contact
                        </button>
                    </div>
                )}
            </div>

            <form onSubmit={handleFilterSubmit} className="view-toolbar">
                <SearchInput
                    name="filter"
                    value={filter}
                    placeholder="Search contacts by name, email, job title, tags..."
                    onChange={(e) => setFilter(e.target.value)}
                />
                {props.showEditing && (
                    <select
                        className="inline-select"
                        value={roleFilter}
                        onChange={(e) => {
                            setRoleFilter(e.target.value);
                            setCurrentPage(0);
                        }}
                        aria-label="Filter by role"
                    >
                        <option value="all">All Roles</option>
                        {CONTACT_ROLES.map((r) => (
                            <option key={r} value={r}>{r}</option>
                        ))}
                    </select>
                )}
                <button type="submit" className="btn-secondary">Filter</button>
            </form>

            {contacts === undefined ? (
                <div className="empty-state">
                    <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                    <span>Loading contacts...</span>
                </div>
            ) : contacts.length === 0 ? (
                <div className="empty-state">
                    <p>No contacts found matching your criteria.</p>
                </div>
            ) : (
                <>
                    <div className="table-container">
                        <table className="table" aria-labelledby="tableLabel">
                            <thead>
                                <tr>
                                    <th className="sortable" onClick={() => handleSort('name')}>
                                        Name <span className="sort-indicator">{sortIcon('name')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('jobTitle')}>
                                        Title / Role <span className="sort-indicator">{sortIcon('jobTitle')}</span>
                                    </th>
                                    <th className="sortable" onClick={() => handleSort('email')}>
                                        Email <span className="sort-indicator">{sortIcon('email')}</span>
                                    </th>
                                    <th>Telephone</th>
                                    <th className="sortable" onClick={() => handleSort('account')}>
                                        Account <span className="sort-indicator">{sortIcon('account')}</span>
                                    </th>
                                    {props.showEditing && <th style={{ width: '100px', textAlign: 'right' }}>Actions</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {contacts.map((contact) => (
                                    <tr
                                        key={contact.id}
                                        onClick={() => {
                                            if (props.showEditing) navigate(`/contacts/${contact.id}`);
                                            if (props.contactSelected) props.contactSelected(contact);
                                        }}
                                        className="recordList"
                                    >
                                        <td>
                                            <div style={{ fontWeight: 600 }}>{contact.name}</div>
                                            {contact.tags && (
                                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{contact.tags}</div>
                                            )}
                                        </td>
                                        <td>
                                            <div>{contact.jobTitle || <span style={{ color: 'var(--text-muted)' }}>—</span>}</div>
                                            {contact.role && (
                                                <span className="record-badge" style={{ marginTop: '0.2rem' }}>{contact.role}</span>
                                            )}
                                        </td>
                                        <td>
                                            {contact.email ? (
                                                <a href={`mailto:${contact.email}`} onClick={(e) => e.stopPropagation()}>
                                                    {contact.email}
                                                </a>
                                            ) : (
                                                <span style={{ color: 'var(--text-muted)' }}>—</span>
                                            )}
                                        </td>
                                        <td>{contact.telephone || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                        <td>
                                            {contact.account ? (
                                                <span className="status-badge badge-primary">{contact.account}</span>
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
                                                        removeContact(contact);
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        )}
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

export default ContactsList;
