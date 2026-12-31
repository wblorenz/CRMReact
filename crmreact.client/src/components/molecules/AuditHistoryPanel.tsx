import { useEffect, useRef, useState } from 'react';
import { formatDateTime } from '../../utils/formatters.ts';
import styles from './AuditHistoryPanel.module.css';

interface AuditEntry {
    id: string;
    entityType: string;
    entityId: string;
    action: string;
    fieldName: string;
    oldValue?: string | null;
    newValue?: string | null;
    changedBy?: string | null;
    changedAt: string;
}

export interface AuditHistoryPanelProps {
    entityType: 'Account' | 'Contact' | 'Deal' | 'Ticket' | 'Product';
    entityId: string;
    onCountChange?: (count: number) => void;
}

export function AuditHistoryPanel({ entityType, entityId, onCountChange }: AuditHistoryPanelProps) {
    const [logs, setLogs] = useState<AuditEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const onCountChangeRef = useRef(onCountChange);
    onCountChangeRef.current = onCountChange;

    useEffect(() => {
        let mounted = true;
        setLoading(true);
        fetch(`/api/AuditLog?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`)
            .then(async (res) => {
                if (res.ok && mounted) {
                    const data: AuditEntry[] = await res.json();
                    setLogs(data);
                    onCountChangeRef.current?.(data.length);
                }
            })
            .catch((err) => console.error('Failed to load audit history', err))
            .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, [entityType, entityId]);

    if (loading) {
        return (
            <div className="empty-state">
                <div className="crm-spinner" style={{ margin: '0 auto 0.75rem auto' }} />
                <span>Loading audit history...</span>
            </div>
        );
    }

    if (logs.length === 0) {
        return (
            <div className="empty-state">
                <p>No field changes recorded yet. Updates to this {entityType.toLowerCase()} will appear here automatically.</p>
            </div>
        );
    }

    return (
        <div className={styles.list}>
            {logs.map((entry) => (
                <div key={entry.id} className={styles.row}>
                    <div className={styles.main}>
                        <div className={styles.fieldLine}>
                            <span className={`status-badge ${entry.action === 'Created' ? 'badge-success' : entry.action === 'Deleted' ? 'badge-danger' : 'badge-primary'}`}>
                                {entry.action}
                            </span>
                            <strong>{entry.fieldName}</strong>
                        </div>
                        {entry.action === 'Updated' && (
                            <div className={styles.diffLine}>
                                <span className={styles.oldVal} title={entry.oldValue || '(empty)'}>{entry.oldValue || '(empty)'}</span>
                                <span>→</span>
                                <span className={styles.newVal} title={entry.newValue || '(empty)'}>{entry.newValue || '(empty)'}</span>
                            </div>
                        )}
                    </div>
                    <div className={styles.meta}>
                        <div>{formatDateTime(entry.changedAt)}</div>
                        {entry.changedBy && <div style={{ textAlign: 'right' }}>by {entry.changedBy}</div>}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default AuditHistoryPanel;
