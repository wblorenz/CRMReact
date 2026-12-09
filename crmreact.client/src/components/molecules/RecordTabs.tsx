import React from 'react';
import styles from './RecordTabs.module.css';

export interface RecordTabItem {
    id: string;
    label: string;
    count?: number;
    icon?: React.ReactNode;
}

export interface RecordTabsProps {
    tabs: RecordTabItem[];
    activeTab: string;
    onChange: (tabId: string) => void;
}

export function RecordTabs({ tabs, activeTab, onChange }: RecordTabsProps) {
    return (
        <div className={styles.tabsBar} role="tablist">
            {tabs.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`${styles.tabBtn} ${isActive ? styles.active : ''}`}
                        onClick={() => onChange(tab.id)}
                    >
                        {tab.icon && <span className={styles.tabIcon}>{tab.icon}</span>}
                        <span>{tab.label}</span>
                        {tab.count !== undefined && (
                            <span className={styles.tabCount}>{tab.count}</span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}

export default RecordTabs;
