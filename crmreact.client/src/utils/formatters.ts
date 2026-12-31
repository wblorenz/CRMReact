import { useEffect, useState } from 'react';

export interface UserLookupItem {
    id: string;
    name: string;
    role?: string;
}

export const SUPPORTED_CURRENCIES = ['USD', 'BRL', 'EUR', 'GBP', 'CAD'] as const;

export function getCurrencySymbol(currency?: string | null): string {
    switch ((currency || 'USD').toUpperCase()) {
        case 'BRL': return 'R$';
        case 'EUR': return '€';
        case 'GBP': return '£';
        case 'CAD': return 'CA$';
        default: return '$';
    }
}

export function formatCurrency(value?: number | null, currency?: string | null): string {
    const num = Number(value ?? 0);
    const code = (currency && currency.trim() ? currency : 'USD').toUpperCase();
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: code,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(isNaN(num) ? 0 : num);
    } catch {
        return `${getCurrencySymbol(code)}${formatMonetaryNumber(num)}`;
    }
}

export function formatMultiCurrencyTotals(
    items: Array<{ value?: number | null; currency?: string | null }>,
    multiplier?: (item: { value?: number | null; currency?: string | null }) => number
): string {
    if (!items || items.length === 0) return formatCurrency(0, 'USD');
    const totals = new Map<string, number>();
    for (const item of items) {
        const code = (item.currency && item.currency.trim() ? item.currency : 'USD').toUpperCase();
        const factor = multiplier ? multiplier(item) : 1;
        const val = Number(item.value ?? 0) * factor;
        totals.set(code, (totals.get(code) ?? 0) + (isNaN(val) ? 0 : val));
    }
    if (totals.size === 0) return formatCurrency(0, 'USD');
    return Array.from(totals.entries())
        .map(([code, sum]) => formatCurrency(sum, code))
        .join(' + ');
}

export function formatFileSize(bytes?: number | null): string {
    const size = Number(bytes ?? 0);
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMonetaryNumber(value?: number | null): string {
    const num = Number(value ?? 0);
    return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(isNaN(num) ? 0 : num);
}

export function parseCurrencyInput(raw: string): number {
    const cleaned = raw.replace(/[^0-9.-]/g, '');
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100) / 100;
}

export function formatDate(dateInput?: string | Date | null): string {
    if (!dateInput) return '—';
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateInput(dateInput?: string | Date | null): string {
    if (!dateInput) return '';
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
}

export function formatDateTime(dateInput?: string | Date | null): string {
    if (!dateInput) return '—';
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export function isOverdue(dateInput?: string | Date | null, isCompleted?: boolean): boolean {
    if (!dateInput || isCompleted) return false;
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (isNaN(d.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const compare = new Date(d);
    compare.setHours(0, 0, 0, 0);
    return compare < today;
}

export async function downloadCsv(url: string, fallbackFilename: string): Promise<boolean> {
    try {
        const res = await fetch(url);
        if (!res.ok) return false;
        const blob = await res.blob();
        const objectUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = fallbackFilename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(objectUrl);
        return true;
    } catch (err) {
        console.error('CSV export failed', err);
        return false;
    }
}

export function useUsersLookup(): UserLookupItem[] {
    const [users, setUsers] = useState<UserLookupItem[]>([]);
    useEffect(() => {
        let mounted = true;
        fetch('/api/User/lookup')
            .then(async (res) => {
                if (res.ok && mounted) {
                    const data = await res.json();
                    setUsers(Array.isArray(data) ? data : []);
                }
            })
            .catch(() => { /* ignore */ });
        return () => { mounted = false; };
    }, []);
    return users;
}

export const TICKET_STATUSES = ['Open', 'InProgress', 'Waiting', 'Resolved', 'Closed'] as const;
export const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export const ACCOUNT_STATUSES = ['Lead', 'Prospect', 'Customer', 'Inactive'] as const;
export const CONTACT_ROLES = ['Decision Maker', 'Champion', 'Influencer', 'Technical', 'User'] as const;
export const DEAL_STAGES = ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const;
export const ACTIVITY_TYPES = ['Call', 'Email', 'Meeting', 'Note', 'Task'] as const;
export const USER_ROLES = ['Admin', 'Sales', 'Support', 'User'] as const;

export function formatStatusLabel(status?: string): string {
    if (!status) return 'Open';
    if (status === 'InProgress') return 'In Progress';
    return status;
}

export function getStatusBadgeClass(status?: string): string {
    switch ((status || '').toLowerCase()) {
        case 'resolved':
        case 'closed':
        case 'customer':
        case 'won':
        case 'completed':
        case 'active':
            return 'badge-success';
        case 'urgent':
        case 'high':
        case 'lost':
        case 'inactive':
        case 'overdue':
            return 'badge-danger';
        case 'inprogress':
        case 'waiting':
        case 'medium':
        case 'prospect':
        case 'proposal':
        case 'negotiation':
            return 'badge-warning';
        case 'open':
        case 'lead':
        case 'qualified':
        case 'admin':
            return 'badge-primary';
        default:
            return 'badge-neutral';
    }
}
