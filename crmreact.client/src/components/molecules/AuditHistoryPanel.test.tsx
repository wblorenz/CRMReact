import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AuditHistoryPanel } from './AuditHistoryPanel.tsx';

describe('AuditHistoryPanel', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('renders field-level change diffs returned by /api/AuditLog', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => [
                {
                    id: '1',
                    entityType: 'Account',
                    entityId: 'acc-1',
                    action: 'Updated',
                    fieldName: 'Status',
                    oldValue: 'Prospect',
                    newValue: 'Customer',
                    changedBy: 'admin',
                    changedAt: '2026-12-31T12:00:00Z'
                }
            ]
        } as Response);

        const onCount = vi.fn();
        render(<AuditHistoryPanel entityType="Account" entityId="acc-1" onCountChange={onCount} />);

        await waitFor(() => {
            expect(screen.getByText('Status')).toBeInTheDocument();
        });
        expect(screen.getByText('Prospect')).toBeInTheDocument();
        expect(screen.getByText('Customer')).toBeInTheDocument();
        expect(onCount).toHaveBeenCalledWith(1);
    });
});
