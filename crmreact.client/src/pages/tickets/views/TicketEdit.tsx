import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Ticket, TicketComment } from '../models/Ticket.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { GetPopupContext } from '../../../components/molecules/Popup.tsx';
import { ContactsList } from '../../contacts/views/ContactsList.tsx';
import { Lookup } from '../../../components/molecules/Lookup.tsx';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { ActivityTimeline } from '../../../components/molecules/ActivityTimeline.tsx';
import { AttachmentsPanel } from '../../../components/molecules/AttachmentsPanel.tsx';
import { AuditHistoryPanel } from '../../../components/molecules/AuditHistoryPanel.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';
import {
    TICKET_PRIORITIES,
    TICKET_STATUSES,
    formatDateInput,
    formatDateTime,
    formatStatusLabel,
    getStatusBadgeClass,
    isOverdue,
    useUsersLookup
} from '../../../utils/formatters.ts';

export interface TicketEditProps {
    ticket?: Ticket | undefined;
    afterUpdate?: () => void;
    onBack?: () => void;
}

export function TicketEdit(props: TicketEditProps) {
    const { id } = useParams<{ id: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = GetPopupContext();
    const confirmDialog = useConfirmDialog();
    const users = useUsersLookup();
    const guid = useMemo(() => crypto.randomUUID(), []);
    const message = GetQuickMessageContext();

    const [ticket, setTicket] = useState<Ticket | undefined>(props.ticket);
    const [activeTab, setActiveTab] = useState<string>('details');
    const [title, setTitle] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [solution, setSolution] = useState<string>('');
    const [date, setDate] = useState<string>(formatDateInput(new Date()));
    const [dueDate, setDueDate] = useState<string>('');
    const [status, setStatus] = useState<string>('Open');
    const [priority, setPriority] = useState<string>('Medium');
    const [category, setCategory] = useState<string>('');
    const [tags, setTags] = useState<string>('');
    const [assignedToUserId, setAssignedToUserId] = useState<string>('');
    const [contactId, setContactId] = useState<string>('');
    const [contact, setContact] = useState<string>('');

    const [comments, setComments] = useState<TicketComment[]>([]);
    const [newComment, setNewComment] = useState<string>('');
    const [isInternalComment, setIsInternalComment] = useState<boolean>(false);
    const [isPostingComment, setIsPostingComment] = useState<boolean>(false);
    const [activityCount, setActivityCount] = useState<number>(0);
    const [filesCount, setFilesCount] = useState<number>(0);
    const [historyCount, setHistoryCount] = useState<number>(0);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [notFound, setNotFound] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const hydrate = (data: Ticket) => {
        setTicket(data);
        setTitle(data.title || '');
        setDescription(data.description ?? '');
        setSolution(data.solution ?? '');
        setDate(data.date ? formatDateInput(data.date) : formatDateInput(new Date()));
        setDueDate(data.dueDate ? formatDateInput(data.dueDate) : '');
        setStatus(data.status || 'Open');
        setPriority(data.priority || 'Medium');
        setCategory(data.category ?? '');
        setTags(data.tags ?? '');
        setAssignedToUserId(data.assignedToUserId ?? '');
        setContactId(data.contactId ?? '');
        setContact(data.contact ?? '');
    };

    const loadComments = useCallback(async (ticketId: string) => {
        try {
            const res = await fetch(`/api/Ticket/${ticketId}/comments`);
            if (res.ok) {
                const list: TicketComment[] = await res.json();
                setComments(list);
            }
        } catch (err) {
            console.error('Failed to load ticket comments', err);
        }
    }, []);

    const loadActivityCount = useCallback(async (ticketId: string) => {
        try {
            const [aRes, fRes, hRes] = await Promise.all([
                fetch(`/api/Activity?ticketId=${encodeURIComponent(ticketId)}`),
                fetch(`/api/Attachment?ticketId=${encodeURIComponent(ticketId)}`),
                fetch(`/api/AuditLog?entityType=Ticket&entityId=${encodeURIComponent(ticketId)}`)
            ]);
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
        } catch { /* ignore */ }
    }, []);

    useEffect(() => {
        setActiveTab('details');
        if (props.ticket) {
            hydrate(props.ticket);
            setIsLoading(false);
            setNotFound(false);
            if (props.ticket.id) {
                loadComments(props.ticket.id);
                loadActivityCount(props.ticket.id);
            }
            return;
        }

        if (id) {
            if (id.toLowerCase() === 'new') {
                const blank = new Ticket('', '');
                blank.contactId = searchParams.get('contactId') || '';
                blank.contact = searchParams.get('contactName') || '';
                hydrate(blank);
                setComments([]);
                setActivityCount(0);
                setFilesCount(0);
                setHistoryCount(0);
                setIsLoading(false);
                setNotFound(false);
            } else {
                setIsLoading(true);
                setNotFound(false);
                setError('');
                fetch(`/api/Ticket/${id}`)
                    .then(async (res) => {
                        if (res.ok) {
                            const data: Ticket = await res.json();
                            hydrate(data);
                            loadComments(data.id);
                            loadActivityCount(data.id);
                        } else {
                            setNotFound(true);
                        }
                    })
                    .catch(() => setError('Failed to load ticket details.'))
                    .finally(() => setIsLoading(false));
            }
        }
    }, [props.ticket, id, searchParams, loadComments, loadActivityCount]);

    const handleBack = () => {
        if (props.onBack) props.onBack();
        else navigate('/tickets');
    };

    const handleSubmit = () => {
        setError('');
        setIsSaving(true);
        const method = ticket?.id ? 'PUT' : 'POST';

        fetch('/api/Ticket', {
            method,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                Id: ticket?.id ?? '',
                Title: title,
                Description: description,
                Solution: solution || null,
                Date: date || formatDateInput(new Date()),
                DueDate: dueDate || null,
                Status: status,
                Priority: priority,
                Category: category || null,
                Tags: tags || null,
                AssignedToUserId: assignedToUserId || null,
                ContactId: contactId || null
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    const saved: Ticket = await res.json();
                    hydrate(saved);
                    message?.('Ticket saved successfully!');
                    if (props.afterUpdate) {
                        props.afterUpdate();
                    } else if (!ticket?.id && saved.id) {
                        navigate(`/tickets/${saved.id}`, { replace: true });
                    } else if (saved.id) {
                        loadActivityCount(saved.id);
                    }
                } else {
                    const err = await res.json().catch(() => null);
                    setError(typeof err === 'string' ? err : err?.detail || 'Failed to save ticket');
                }
            })
            .catch(() => setError('Network error occurred.'))
            .finally(() => setIsSaving(false));
    };

    const handleAddComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!ticket?.id || !newComment.trim()) return;
        setIsPostingComment(true);
        try {
            const res = await fetch(`/api/Ticket/${ticket.id}/comments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ content: newComment.trim(), isInternal: isInternalComment })
            });
            if (res.ok) {
                setNewComment('');
                setIsInternalComment(false);
                message?.('Comment added!');
                loadComments(ticket.id);
            } else {
                message?.('Failed to post comment.');
            }
        } finally {
            setIsPostingComment(false);
        }
    };

    const handleDeleteComment = (comment: TicketComment) => {
        if (!ticket?.id) return;
        confirmDialog({
            title: 'Delete Comment',
            message: 'Remove this comment from the ticket thread?',
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/Ticket/${ticket.id}/comments/${comment.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('Comment removed');
                    loadComments(ticket.id);
                }
            }
        });
    };

    const isNew = !ticket?.id;
    const overdue = isOverdue(dueDate, status === 'Resolved' || status === 'Closed');

    if (isLoading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 1rem auto' }} />
                <span>Loading ticket details...</span>
            </div>
        );
    }

    if (notFound) {
        return (
            <div>
                <div className="view-header">
                    <button type="button" className="btn-secondary" onClick={handleBack}>Back to Tickets</button>
                </div>
                <div className="error-message">Ticket could not be found.</div>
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
                    Back to Tickets
                </button>
                {!isNew && (
                    <div className="header-actions-group">
                        <span className={`status-badge ${getStatusBadgeClass(status)}`}>{formatStatusLabel(status)}</span>
                        <span className={`status-badge ${getStatusBadgeClass(priority)}`}>{priority} Priority</span>
                        {overdue && <span className="status-badge badge-danger">SLA Overdue</span>}
                    </div>
                )}
            </div>

            <div className="form-card-wide">
                <div className="form-card-header">
                    <div>
                        <h3 style={{ margin: 0 }}>{isNew ? 'Create New Ticket' : ticket?.title || title}</h3>
                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            {isNew ? 'Record a support ticket or customer issue.' : [contact, category].filter(Boolean).join(' • ') || 'Ticket Lifecycle & Collaboration'}
                        </p>
                    </div>
                </div>

                {!isNew && (
                    <RecordTabs
                        activeTab={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { id: 'details', label: 'Details' },
                            { id: 'comments', label: 'Comments', count: comments.length },
                            { id: 'activities', label: 'Activities', count: activityCount },
                            { id: 'files', label: 'Files', count: filesCount },
                            { id: 'history', label: 'History', count: historyCount }
                        ]}
                    />
                )}

                {activeTab === 'details' && (
                    <form className="form-container" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
                        <div className="form-field full-width">
                            <label htmlFor="ticket-title">Ticket Title</label>
                            <input
                                id="ticket-title"
                                placeholder="e.g. Issue with login page"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-status">Status</label>
                            <select
                                id="ticket-status"
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                disabled={isSaving}
                            >
                                {TICKET_STATUSES.map((s) => (
                                    <option key={s} value={s}>{formatStatusLabel(s)}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-priority">Priority</label>
                            <select
                                id="ticket-priority"
                                value={priority}
                                onChange={(e) => setPriority(e.target.value)}
                                disabled={isSaving}
                            >
                                {TICKET_PRIORITIES.map((p) => (
                                    <option key={p} value={p}>{p}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-date">Opened Date</label>
                            <input
                                id="ticket-date"
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-due">Due Date / SLA</label>
                            <input
                                id="ticket-due"
                                type="date"
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-assignee">Assigned Agent</label>
                            <select
                                id="ticket-assignee"
                                value={assignedToUserId}
                                onChange={(e) => setAssignedToUserId(e.target.value)}
                                disabled={isSaving}
                            >
                                <option value="">Unassigned</option>
                                {users.map((u) => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="ticket-category">Category</label>
                            <input
                                id="ticket-category"
                                placeholder="e.g. Billing, Bug, Onboarding"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="ticket-tags">Tags (comma-separated)</label>
                            <input
                                id="ticket-tags"
                                placeholder="e.g. urgent, auth, api"
                                value={tags}
                                onChange={(e) => setTags(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem' }}>
                                <div style={{ flex: 1 }}>
                                    <Lookup title="Select Associated Contact" id={guid} value={contact} label="Contact">
                                        <ContactsList
                                            showEditing={false}
                                            contactSelected={(con) => {
                                                setContactId(con.id);
                                                setContact(con.name);
                                                dispatch({ id: guid, type: 'remove' });
                                            }}
                                        />
                                    </Lookup>
                                </div>
                                {contactId && (
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => { setContactId(''); setContact(''); }}
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="ticket-desc">Description</label>
                            <textarea
                                id="ticket-desc"
                                rows={3}
                                placeholder="Detailed explanation of the issue or request..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                required
                                disabled={isSaving}
                            />
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="ticket-solution">Solution / Resolution Summary</label>
                            <textarea
                                id="ticket-solution"
                                rows={3}
                                placeholder="Resolution steps or closing remarks..."
                                value={solution}
                                onChange={(e) => setSolution(e.target.value)}
                                disabled={isSaving}
                            />
                        </div>

                        {error && <div className="error-message">{error}</div>}

                        <div className="form-actions">
                            <button type="submit" disabled={isSaving}>
                                {isSaving ? 'Saving...' : isNew ? 'Create Ticket' : 'Save Changes'}
                            </button>
                            {!isNew && status !== 'Resolved' && status !== 'Closed' && (
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setStatus('Resolved')}
                                >
                                    Mark as Resolved
                                </button>
                            )}
                        </div>

                        {!isNew && (
                            <div className="audit-meta" style={{ gridColumn: 'span 2' }}>
                                <span>Created: {formatDateTime(ticket?.createdAt)}</span>
                                {ticket?.createdBy && <span>Created By: {ticket.createdBy}</span>}
                                {ticket?.updatedAt && <span>Updated: {formatDateTime(ticket.updatedAt)}</span>}
                            </div>
                        )}
                    </form>
                )}

                {activeTab === 'comments' && ticket?.id && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <form
                            onSubmit={handleAddComment}
                            style={{
                                background: 'var(--bg-surface-subtle)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: 'var(--radius-md)',
                                padding: '1rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '0.75rem'
                            }}
                        >
                            <textarea
                                rows={3}
                                placeholder="Write a reply or internal note... Tip: mention teammates with @username to notify them in real time."
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                                required
                                disabled={isPostingComment}
                            />
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                                    <input
                                        type="checkbox"
                                        checked={isInternalComment}
                                        onChange={(e) => setIsInternalComment(e.target.checked)}
                                        style={{ width: '16px', height: '16px', accentColor: 'var(--warning)' }}
                                    />
                                    Internal note (team-only)
                                </label>
                                <button type="submit" disabled={isPostingComment || !newComment.trim()}>
                                    {isPostingComment ? 'Posting...' : 'Post Comment'}
                                </button>
                            </div>
                        </form>

                        {comments.length === 0 ? (
                            <div className="empty-state">No comments yet. Start the conversation above.</div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {comments.map((c) => (
                                    <div
                                        key={c.id}
                                        style={{
                                            padding: '0.9rem 1rem',
                                            borderRadius: 'var(--radius-md)',
                                            border: `1px solid ${c.isInternal ? 'hsla(38, 92%, 50%, 0.35)' : 'var(--border-subtle)'}`,
                                            background: c.isInternal ? 'var(--warning-subtle)' : 'var(--bg-surface)'
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '0.5rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                                <strong>{c.authorName || 'Agent'}</strong>
                                                {c.isInternal && <span className="status-badge badge-warning">Internal Note</span>}
                                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                                    {formatDateTime(c.createdAt)}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                className="action-btn-danger"
                                                onClick={() => handleDeleteComment(c)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                        <p style={{ margin: 0, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>{c.content}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'activities' && ticket?.id && (
                    <ActivityTimeline ticketId={ticket.id} contactId={contactId || undefined} onCountChange={setActivityCount} />
                )}

                {activeTab === 'files' && ticket?.id && (
                    <AttachmentsPanel ticketId={ticket.id} onCountChange={setFilesCount} />
                )}

                {activeTab === 'history' && ticket?.id && (
                    <AuditHistoryPanel entityType="Ticket" entityId={ticket.id} onCountChange={setHistoryCount} />
                )}
            </div>
        </div>
    );
}

export default TicketEdit;
