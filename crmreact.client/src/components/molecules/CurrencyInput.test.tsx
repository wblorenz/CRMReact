import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CurrencyInput } from './CurrencyInput.tsx';

function ControlledCurrencyInput({ initial = 0 }: { initial?: number }) {
    const [val, setVal] = useState(initial);
    return (
        <div>
            <CurrencyInput id="amount" value={val} onChange={setVal} ariaLabel="Deal Amount" />
            <span data-testid="raw-value">{val}</span>
        </div>
    );
}

describe('CurrencyInput', () => {
    it('renders initial value with cents visible', () => {
        render(<ControlledCurrencyInput initial={0} />);
        const input = screen.getByLabelText('Deal Amount') as HTMLInputElement;
        expect(input.value).toBe('0.00');
    });

    it('shifts digits into cents as user types', () => {
        render(<ControlledCurrencyInput initial={0} />);
        const input = screen.getByLabelText('Deal Amount') as HTMLInputElement;

        fireEvent.change(input, { target: { value: '0.00125050' } });
        expect(input.value).toBe('1,250.50');
        expect(screen.getByTestId('raw-value').textContent).toBe('1250.5');
    });

    it('parses pasted decimal monetary values cleanly', () => {
        render(<ControlledCurrencyInput initial={0} />);
        const input = screen.getByLabelText('Deal Amount') as HTMLInputElement;

        fireEvent.paste(input, {
            clipboardData: { getData: () => '$2,499.9' }
        });
        expect(input.value).toBe('2,499.90');
        expect(screen.getByTestId('raw-value').textContent).toBe('2499.9');
    });
});
