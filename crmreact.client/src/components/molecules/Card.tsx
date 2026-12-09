import React from 'react';
import styles from './Card.module.css';

export interface CardProps {
    title?: string;
    children?: React.ReactNode;
    subtitle?: string;
    icon?: React.ReactNode;
    variant?: 'primary' | 'success' | 'warning' | 'danger' | 'default';
    onClick?: () => void;
}

export function Card(props: CardProps) {
    const variantClass = props.variant === 'warning'
        ? styles.variantWarning
        : props.variant === 'success'
        ? styles.variantSuccess
        : props.variant === 'danger'
        ? styles.variantDanger
        : props.variant === 'primary'
        ? styles.variantPrimary
        : '';

    const interactiveClass = props.onClick ? styles.clickable : '';

    return (
        <div
            className={`${styles.card} ${variantClass} ${interactiveClass}`.trim()}
            onClick={props.onClick}
            role={props.onClick ? 'button' : undefined}
            tabIndex={props.onClick ? 0 : undefined}
            onKeyDown={props.onClick ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    props.onClick?.();
                }
            } : undefined}
        >
            <div className={styles.cardTop}>
                {props.title && <span className={styles.cardTitle}>{props.title}</span>}
                {props.icon && <div className={styles.cardIcon}>{props.icon}</div>}
            </div>
            <div className={styles.cardValue}>
                {props.children}
            </div>
            {props.subtitle && <div className={styles.cardSubtitle}>{props.subtitle}</div>}
        </div>
    );
}

export default Card;
