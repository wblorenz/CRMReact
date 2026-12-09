import React from 'react';
import { formatMonetaryNumber, parseCurrencyInput } from '../../utils/formatters.ts';

export interface CurrencyInputProps {
    id?: string;
    value: number;
    onChange: (value: number) => void;
    currencySymbol?: string;
    disabled?: boolean;
    required?: boolean;
    ariaLabel?: string;
}

export function CurrencyInput({
    id,
    value,
    onChange,
    currencySymbol = '$',
    disabled = false,
    required = false,
    ariaLabel
}: CurrencyInputProps) {
    const formatted = formatMonetaryNumber(value);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const digitsOnly = e.target.value.replace(/\D/g, '');
        if (!digitsOnly) {
            onChange(0);
            return;
        }
        // Keep within safe JS integer cents (up to $999,999,999,999.99)
        const capped = digitsOnly.slice(0, 14);
        const cents = parseInt(capped, 10);
        onChange(cents / 100);
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const pasted = e.clipboardData.getData('text');
        if (pasted && (pasted.includes('.') || pasted.includes(','))) {
            e.preventDefault();
            onChange(parseCurrencyInput(pasted));
        }
    };

    return (
        <div className="currency-input-wrapper">
            <span className="currency-prefix" aria-hidden="true">{currencySymbol}</span>
            <input
                id={id}
                type="text"
                inputMode="numeric"
                className="currency-input"
                value={formatted}
                onChange={handleChange}
                onPaste={handlePaste}
                disabled={disabled}
                required={required}
                aria-label={ariaLabel}
            />
        </div>
    );
}

export default CurrencyInput;
