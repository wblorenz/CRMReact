import { GetPopupContext } from './Popup.tsx';

export interface ConfirmOptions {
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void | Promise<void>;
}

export function useConfirmDialog() {
    const dispatch = GetPopupContext();

    return (options: ConfirmOptions) => {
        const id = crypto.randomUUID();
        const close = () => dispatch({ id, type: 'remove' });

        const handleConfirm = async () => {
            close();
            await options.onConfirm();
        };

        dispatch({
            id,
            type: 'add',
            title: options.title ?? 'Confirm Action',
            content: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: '320px', maxWidth: '460px' }}>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        {options.message}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
                        <button type="button" className="btn-secondary" onClick={close}>
                            {options.cancelLabel ?? 'Cancel'}
                        </button>
                        <button
                            type="button"
                            className={options.variant === 'primary' ? 'btn-primary' : 'btn-danger'}
                            onClick={handleConfirm}
                        >
                            {options.confirmLabel ?? 'Confirm'}
                        </button>
                    </div>
                </div>
            )
        });
    };
}
