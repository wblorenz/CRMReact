import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TotpLogin } from './TotpLogin.tsx';

describe('TotpLogin', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('submits 6-digit TOTP code and invokes onSuccess when verified', async () => {
        const onSuccess = vi.fn();
        const onBack = vi.fn();

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                id: 'u-1',
                name: 'admin',
                email: 'admin@crm.local',
                role: 'Admin',
                twoFactorEnabled: true
            })
        } as Response);

        render(
            <TotpLogin
                username="admin"
                twoFactorToken="signed-token"
                onSuccess={onSuccess}
                onBack={onBack}
            />
        );

        const input = screen.getByLabelText('Authenticator Code');
        fireEvent.change(input, { target: { value: '123456' } });
        fireEvent.click(screen.getByRole('button', { name: /verify & sign in/i }));

        await waitFor(() => {
            expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({
                isAuthenticated: true,
                user: 'admin',
                role: 'Admin',
                twoFactorEnabled: true
            }));
        });

        expect(fetchSpy).toHaveBeenCalledWith('/api/User/verify-2fa', expect.objectContaining({
            method: 'POST'
        }));
    });

    it('switches to recovery code mode and displays server error on invalid code', async () => {
        vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
            ok: false,
            text: async () => 'Invalid verification or recovery code.'
        } as Response);

        render(
            <TotpLogin
                username="admin"
                twoFactorToken="signed-token"
                onSuccess={vi.fn()}
                onBack={vi.fn()}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: /use recovery code/i }));
        const input = screen.getByLabelText('Recovery Code');
        fireEvent.change(input, { target: { value: 'ABCD-1234' } });
        fireEvent.click(screen.getByRole('button', { name: /verify & sign in/i }));

        expect(await screen.findByText('Invalid verification or recovery code.')).toBeInTheDocument();
    });

    it('invokes onBack when clicking Back button', () => {
        const onBack = vi.fn();
        render(
            <TotpLogin
                username="admin"
                twoFactorToken="signed-token"
                onSuccess={vi.fn()}
                onBack={onBack}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: /back/i }));
        expect(onBack).toHaveBeenCalledTimes(1);
    });
});
