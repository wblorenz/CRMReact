import { useState, useEffect, useCallback } from 'react';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';

interface AutomationRuleRecord {
    id: string;
    name: string;
    description?: string;
    isActive: boolean;
    triggerType: string;
    actionType: string;
}

const TRIGGERS = [
    { value: 'DealWon', label: 'When a Deal moves to Won' },
    { value: 'TicketUrgentCreated', label: 'When an Urgent Ticket is created' },
    { value: 'AccountCreated', label: 'When a new Account is created' }
];

const ACTIONS = [
    { value: 'SetAccountCustomer', label: 'Set linked Account status to Customer' },
    { value: 'CreateFollowUpTask', label: 'Create follow-up / onboarding Task' },
    { value: 'SetTicketSla24h', label: 'Auto-set 24-hour Ticket SLA Due Date' },
    { value: 'SendNotification', label: 'Send real-time in-app Notification' }
];

export function AutomationsPage() {
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();

    const [rules, setRules] = useState<AutomationRuleRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [triggerType, setTriggerType] = useState('DealWon');
    const [actionType, setActionType] = useState('CreateFollowUpTask');
    const [saving, setSaving] = useState(false);

    const loadRules = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/AutomationRule');
            if (res.ok) {
                const data = await res.json();
                setRules(data.entities || []);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadRules();
    }, [loadRules]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await fetch('/api/AutomationRule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    Name: name.trim(),
                    Description: description.trim() || null,
                    IsActive: true,
                    TriggerType: triggerType,
                    ActionType: actionType
                })
            });
            if (res.ok) {
                setName('');
                setDescription('');
                message?.('Automation rule created!');
                loadRules();
            }
        } finally {
            setSaving(false);
        }
    };

    const handleToggle = async (r: AutomationRuleRecord) => {
        const res = await fetch(`/api/AutomationRule/${r.id}/toggle`, { method: 'PATCH' });
        if (res.ok) {
            message?.(r.isActive ? 'Rule paused' : 'Rule activated!');
            loadRules();
        }
    };

    const handleDelete = (r: AutomationRuleRecord) => {
        confirmDialog({
            title: 'Delete Automation Rule',
            message: `Delete automation rule "${r.name}"?`,
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                const res = await fetch(`/api/AutomationRule/${r.id}`, { method: 'DELETE' });
                if (res.ok) {
                    message?.('Rule deleted');
                    loadRules();
                }
            }
        });
    };

    const triggerLabel = (v: string) => TRIGGERS.find((t) => t.value === v)?.label || v;
    const actionLabel = (v: string) => ACTIONS.find((a) => a.value === v)?.label || v;

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">
                        Workflow Automations
                        <span className="record-badge">{rules.filter((r) => r.isActive).length} active</span>
                    </h2>
                </div>
            </div>

            <div className="form-card-wide" style={{ marginBottom: '1.25rem' }}>
                <div className="form-card-header">
                    <h3 style={{ margin: 0 }}>Create Automation Rule</h3>
                </div>
                <form className="form-container" onSubmit={handleCreate}>
                    <div className="form-field">
                        <label htmlFor="rule-name">Rule Name</label>
                        <input id="rule-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Notify owner on won deal" required />
                    </div>
                    <div className="form-field">
                        <label htmlFor="rule-desc">Description</label>
                        <input id="rule-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional explanation" />
                    </div>
                    <div className="form-field">
                        <label htmlFor="rule-trigger">When (Trigger)</label>
                        <select id="rule-trigger" value={triggerType} onChange={(e) => setTriggerType(e.target.value)}>
                            {TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                    </div>
                    <div className="form-field">
                        <label htmlFor="rule-action">Then (Action)</label>
                        <select id="rule-action" value={actionType} onChange={(e) => setActionType(e.target.value)}>
                            {ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </select>
                    </div>
                    <div className="form-actions">
                        <button type="submit" disabled={saving}>{saving ? 'Creating...' : '+ Add Automation Rule'}</button>
                    </div>
                </form>
            </div>

            {loading ? (
                <div className="empty-state">Loading automation rules...</div>
            ) : rules.length === 0 ? (
                <div className="empty-state">No automation rules configured yet.</div>
            ) : (
                <div className="table-container">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Rule</th>
                                <th>Trigger</th>
                                <th>Action</th>
                                <th>Status</th>
                                <th style={{ width: '160px', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rules.map((r) => (
                                <tr key={r.id}>
                                    <td>
                                        <div style={{ fontWeight: 600 }}>{r.name}</div>
                                        {r.description && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.description}</div>}
                                    </td>
                                    <td><span className="record-badge">{triggerLabel(r.triggerType)}</span></td>
                                    <td><span className="status-badge badge-primary">{actionLabel(r.actionType)}</span></td>
                                    <td>
                                        <span className={`status-badge ${r.isActive ? 'badge-success' : 'badge-neutral'}`}>
                                            {r.isActive ? 'Active' : 'Paused'}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                                            <button type="button" className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }} onClick={() => handleToggle(r)}>
                                                {r.isActive ? 'Pause' : 'Enable'}
                                            </button>
                                            <button type="button" className="action-btn-danger" onClick={() => handleDelete(r)}>
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default AutomationsPage;
