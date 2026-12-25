import type { ReactNode } from 'react';

export function PageHero({ eyebrow, title, description, actions, children, accent = 'violet' }: {
  eyebrow: string; title: string; description: string; actions?: ReactNode; children?: ReactNode; accent?: 'violet' | 'cyan' | 'rose' | 'green';
}) {
  return <header className={`studio-hero studio-accent-${accent}`}><div className="studio-hero-orbit" aria-hidden="true"/><div className="studio-hero-content"><span className="studio-eyebrow"><i aria-hidden="true"/>{eyebrow}</span><h1>{title}</h1><p>{description}</p>{actions && <div className="studio-actions">{actions}</div>}{children}</div><span className="studio-hero-science" aria-hidden="true">✧</span></header>;
}

export function MetricStrip({ items }: { items: { label: string; value: ReactNode; detail?: string; tone?: string }[] }) {
  return <div className="studio-metrics">{items.map((item, i) => <div className={`studio-metric studio-tone-${item.tone || ['violet','cyan','rose','green'][i % 4]}`} key={item.label}><span className="studio-metric-label">{item.label}</span><strong>{item.value}</strong>{item.detail && <small>{item.detail}</small>}</div>)}</div>;
}

export function Panel({ title, subtitle, action, children, className = '' }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`studio-panel ${className}`}>{(title || action) && <header className="studio-panel-head"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}</header>}{children}</section>;
}

export function EmptyState({ title, description, action, icon = '✧' }: { title: string; description: string; action?: ReactNode; icon?: string }) {
  return <div className="studio-empty"><span aria-hidden="true">{icon}</span><h3>{title}</h3><p>{description}</p>{action}</div>;
}
