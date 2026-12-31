import { useState, useEffect, useCallback } from 'react';
import { RecordTabs } from '../../../components/molecules/RecordTabs.tsx';
import { GetQuickMessageContext } from '../../../components/molecules/QuickMessage.tsx';
import { useConfirmDialog } from '../../../components/molecules/ConfirmDialog.tsx';

const TARGET_FIELDS: Record<string, Array<{ key: string; label: string; required?: boolean }>> = {
    Accounts: [
        { key: 'Name', label: 'Account Name', required: true },
        { key: 'Status', label: 'Status' },
        { key: 'Industry', label: 'Industry' },
        { key: 'Website', label: 'Website' },
        { key: 'Phone', label: 'Phone' },
        { key: 'Address', label: 'Address' },
        { key: 'Notes', label: 'Notes' }
    ],
    Contacts: [
        { key: 'Name', label: 'Full Name', required: true },
        { key: 'Email', label: 'Email' },
        { key: 'Telephone', label: 'Telephone' },
        { key: 'JobTitle', label: 'Job Title' },
        { key: 'Role', label: 'Role' },
        { key: 'Account', label: 'Account Name' },
        { key: 'Tags', label: 'Tags' }
    ],
    Deals: [
        { key: 'Title', label: 'Deal Title', required: true },
        { key: 'Stage', label: 'Stage' },
        { key: 'Value', label: 'Value' },
        { key: 'Currency', label: 'Currency' },
        { key: 'Probability', label: 'Probability (%)' },
        { key: 'ExpectedCloseDate', label: 'Expected Close Date' },
        { key: 'Account', label: 'Account Name' },
        { key: 'Notes', label: 'Notes' }
    ]
};

interface DuplicateGroup {
    reason: string;
    records: Array<{
        id: string;
        name: string;
        email?: string;
        telephone?: string;
        industry?: string;
        website?: string;
        account?: string;
        status?: string;
    }>;
}

export function DataToolsPage() {
    const message = GetQuickMessageContext();
    const confirmDialog = useConfirmDialog();
    const [activeTab, setActiveTab] = useState<'import' | 'duplicates'>('import');

    // CSV Import state
    const [entityType, setEntityType] = useState<'Accounts' | 'Contacts' | 'Deals'>('Contacts');
    const [csvContent, setCsvContent] = useState('');
    const [headers, setHeaders] = useState<string[]>([]);
    const [totalRows, setTotalRows] = useState(0);
    const [sampleRows, setSampleRows] = useState<Array<Record<string, string>>>([]);
    const [mapping, setMapping] = useState<Record<string, string>>({});
    const [skipDuplicates, setSkipDuplicates] = useState(true);
    const [importBusy, setImportBusy] = useState(false);
    const [importResult, setImportResult] = useState<{ created: number; skipped: number; errors: string[] } | null>(null);

    // Duplicates state
    const [dupEntity, setDupEntity] = useState<'contacts' | 'accounts'>('contacts');
    const [dupGroups, setDupGroups] = useState<DuplicateGroup[]>([]);
    const [dupLoading, setDupLoading] = useState(false);

    const loadDuplicates = useCallback(async (kind: 'contacts' | 'accounts') => {
        setDupLoading(true);
        try {
            const res = await fetch(`/api/Duplicate/${kind}`);
            if (res.ok) {
                const data: DuplicateGroup[] = await res.json();
                setDupGroups(data);
            }
        } finally {
            setDupLoading(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'duplicates') {
            loadDuplicates(dupEntity);
        }
    }, [activeTab, dupEntity, loadDuplicates]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            setCsvContent(String(reader.result || ''));
            setHeaders([]);
            setImportResult(null);
        };
        reader.readAsText(file);
    };

    const handlePreview = async () => {
        if (!csvContent.trim()) return;
        setImportBusy(true);
        setImportResult(null);
        try {
            const res = await fetch('/api/Import/preview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ entityType, csvContent })
            });
            if (res.ok) {
                const data = await res.json();
                const parsedHeaders: string[] = data.headers || [];
                setHeaders(parsedHeaders);
                setTotalRows(data.totalRows || 0);
                setSampleRows(data.sampleRows || []);

                // Auto-map matching column names
                const auto: Record<string, string> = {};
                for (const field of TARGET_FIELDS[entityType]) {
                    const match = parsedHeaders.find(
                        (h) => h.toLowerCase().replace(/[^a-z]/g, '') === field.key.toLowerCase()
                            || h.toLowerCase() === field.label.toLowerCase()
                    );
                    if (match) auto[field.key] = match;
                }
                setMapping(auto);
            } else {
                const msg = await res.text();
                message?.(msg || 'Failed to parse CSV.');
            }
        } finally {
            setImportBusy(false);
        }
    };

    const handleExecuteImport = async () => {
        setImportBusy(true);
        try {
            const res = await fetch('/api/Import/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    entityType,
                    csvContent,
                    columnMapping: mapping,
                    skipDuplicates
                })
            });
            if (res.ok) {
                const result = await res.json();
                setImportResult(result);
                message?.(`Imported ${result.created} ${entityType.toLowerCase()}!`);
            } else {
                const msg = await res.text();
                message?.(msg || 'Import failed.');
            }
        } finally {
            setImportBusy(false);
        }
    };

    const handleMerge = (primaryId: string, duplicateId: string, primaryName: string, dupName: string) => {
        confirmDialog({
            title: `Merge Duplicate ${dupEntity === 'contacts' ? 'Contacts' : 'Accounts'}`,
            message: `Keep "${primaryName}" and merge "${dupName}" into it? All linked records (tickets, deals, activities, files) will move to "${primaryName}".`,
            confirmLabel: 'Merge Records',
            variant: 'primary',
            onConfirm: async () => {
                const endpoint = dupEntity === 'contacts' ? '/api/Duplicate/merge-contacts' : '/api/Duplicate/merge-accounts';
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({ primaryId, duplicateId })
                });
                if (res.ok) {
                    message?.('Duplicates merged successfully!');
                    loadDuplicates(dupEntity);
                } else {
                    message?.('Failed to merge duplicates.');
                }
            }
        });
    };

    return (
        <div>
            <div className="view-header">
                <div>
                    <h2 className="view-title">Data Tools — CSV Import & Duplicate Merge</h2>
                </div>
            </div>

            <RecordTabs
                activeTab={activeTab}
                onChange={(t) => setActiveTab(t as 'import' | 'duplicates')}
                tabs={[
                    { id: 'import', label: 'CSV Import Wizard' },
                    { id: 'duplicates', label: 'Duplicate Finder & Merge' }
                ]}
            />

            {activeTab === 'import' && (
                <div className="form-card-wide">
                    <div className="form-container">
                        <div className="form-field">
                            <label htmlFor="imp-entity">Target Entity</label>
                            <select
                                id="imp-entity"
                                value={entityType}
                                onChange={(e) => {
                                    setEntityType(e.target.value as 'Accounts' | 'Contacts' | 'Deals');
                                    setHeaders([]);
                                    setImportResult(null);
                                }}
                            >
                                <option value="Accounts">Accounts</option>
                                <option value="Contacts">Contacts</option>
                                <option value="Deals">Deals</option>
                            </select>
                        </div>

                        <div className="form-field">
                            <label htmlFor="imp-file">Upload CSV File</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                <label
                                    htmlFor="imp-file"
                                    className="btn-secondary"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        padding: '0.52rem 0.9rem',
                                        borderRadius: 'var(--radius-md)',
                                        cursor: 'pointer',
                                        fontWeight: 500,
                                        margin: 0
                                    }}
                                >
                                    Choose .csv file...
                                </label>
                                <input
                                    id="imp-file"
                                    type="file"
                                    accept=".csv,text/csv"
                                    onChange={handleFileUpload}
                                    style={{ display: 'none' }}
                                />
                                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                    {csvContent.trim() ? 'CSV loaded in editor below' : 'Or paste CSV text below'}
                                </span>
                            </div>
                        </div>

                        <div className="form-field full-width">
                            <label htmlFor="imp-text">Or Paste CSV Content</label>
                            <textarea
                                id="imp-text"
                                rows={6}
                                placeholder={
                                    entityType === 'Contacts'
                                        ? 'Name,Email,Telephone,JobTitle,Account\nJane Doe,jane@acme.com,555-0100,CTO,Acme Corp'
                                        : entityType === 'Accounts'
                                            ? 'Name,Status,Industry,Website\nAcme Corp,Customer,SaaS,https://acme.com'
                                            : 'Title,Stage,Value,Currency,Account\nAcme Enterprise,Proposal,25000,USD,Acme Corp'
                                }
                                value={csvContent}
                                onChange={(e) => setCsvContent(e.target.value)}
                            />
                        </div>

                        <div className="form-actions">
                            <button type="button" onClick={handlePreview} disabled={importBusy || !csvContent.trim()}>
                                {importBusy ? 'Parsing...' : '1. Parse & Map Columns'}
                            </button>
                        </div>
                    </div>

                    {headers.length > 0 && (
                        <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '1.25rem' }}>
                            <h4 style={{ margin: '0 0 0.75rem 0' }}>2. Column Mapping ({totalRows} data rows detected)</h4>
                            <div className="form-container">
                                {TARGET_FIELDS[entityType].map((f) => (
                                    <div key={f.key} className="form-field">
                                        <label>
                                            {f.label} {f.required && <span style={{ color: 'var(--danger)' }}>*</span>}
                                        </label>
                                        <select
                                            value={mapping[f.key] || ''}
                                            onChange={(e) => setMapping((prev) => ({ ...prev, [f.key]: e.target.value }))}
                                        >
                                            <option value="">-- Skip column --</option>
                                            {headers.map((h) => (
                                                <option key={h} value={h}>{h}</option>
                                            ))}
                                        </select>
                                    </div>
                                ))}
                            </div>

                            {sampleRows.length > 0 && (
                                <div className="table-container" style={{ marginTop: '1rem' }}>
                                    <table className="table">
                                        <thead>
                                            <tr>
                                                {headers.map((h) => <th key={h}>{h}</th>)}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sampleRows.map((row, idx) => (
                                                <tr key={idx}>
                                                    {headers.map((h) => <td key={h}>{row[h] || '—'}</td>)}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={skipDuplicates}
                                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                                        style={{ width: '16px', height: '16px' }}
                                    />
                                    Skip duplicate records automatically
                                </label>
                                <button type="button" onClick={handleExecuteImport} disabled={importBusy}>
                                    {importBusy ? 'Importing...' : `3. Import ${totalRows} ${entityType}`}
                                </button>
                            </div>
                        </div>
                    )}

                    {importResult && (
                        <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: 'var(--radius-md)', background: 'var(--success-subtle)', border: '1px solid hsla(158, 64%, 40%, 0.3)' }}>
                            <strong>Import Complete:</strong> {importResult.created} created, {importResult.skipped} skipped.
                            {importResult.errors.length > 0 && (
                                <ul style={{ margin: '0.5rem 0 0 1.25rem', color: 'var(--danger-text)', fontSize: '0.82rem' }}>
                                    {importResult.errors.slice(0, 10).map((err, i) => <li key={i}>{err}</li>)}
                                </ul>
                            )}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'duplicates' && (
                <div>
                    <div className="filter-pills" style={{ marginTop: 0, marginBottom: '1rem' }}>
                        <button
                            type="button"
                            className={`filter-pill ${dupEntity === 'contacts' ? 'active' : ''}`}
                            onClick={() => setDupEntity('contacts')}
                        >
                            Contacts
                        </button>
                        <button
                            type="button"
                            className={`filter-pill ${dupEntity === 'accounts' ? 'active' : ''}`}
                            onClick={() => setDupEntity('accounts')}
                        >
                            Accounts
                        </button>
                        <button type="button" className="btn-secondary" style={{ marginLeft: 'auto' }} onClick={() => loadDuplicates(dupEntity)}>
                            Rescan
                        </button>
                    </div>

                    {dupLoading ? (
                        <div className="empty-state">Scanning for duplicates...</div>
                    ) : dupGroups.length === 0 ? (
                        <div className="empty-state">
                            <p>No duplicate {dupEntity} detected. Your data looks clean!</p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {dupGroups.map((group, gIdx) => {
                                const primary = group.records[0];
                                return (
                                    <div key={gIdx} className="form-card-wide" style={{ marginTop: 0 }}>
                                        <div style={{ marginBottom: '0.75rem', fontWeight: 700 }}>
                                            ⚠️ {group.reason} ({group.records.length} records)
                                        </div>
                                        <div className="table-container" style={{ margin: 0 }}>
                                            <table className="table">
                                                <thead>
                                                    <tr>
                                                        <th>Name</th>
                                                        <th>{dupEntity === 'contacts' ? 'Email / Phone' : 'Industry / Website'}</th>
                                                        <th>Role</th>
                                                        <th style={{ textAlign: 'right' }}>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {group.records.map((rec, idx) => (
                                                        <tr key={rec.id}>
                                                            <td style={{ fontWeight: 600 }}>{rec.name}</td>
                                                            <td>
                                                                {dupEntity === 'contacts'
                                                                    ? [rec.email, rec.telephone].filter(Boolean).join(' • ') || '—'
                                                                    : [rec.industry, rec.website].filter(Boolean).join(' • ') || '—'}
                                                            </td>
                                                            <td>
                                                                <span className={`status-badge ${idx === 0 ? 'badge-success' : 'badge-warning'}`}>
                                                                    {idx === 0 ? 'Primary (Keep)' : 'Duplicate'}
                                                                </span>
                                                            </td>
                                                            <td style={{ textAlign: 'right' }}>
                                                                {idx > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        className="btn-secondary"
                                                                        style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                                                                        onClick={() => handleMerge(primary.id, rec.id, primary.name, rec.name)}
                                                                    >
                                                                        Merge into Primary
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default DataToolsPage;
