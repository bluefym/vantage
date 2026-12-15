import { Link } from 'react-router-dom';

export function Logo({ to = '/dashboard' }) {
  return (
    <Link to={to} aria-label="Vantage" className="flex min-w-0 items-center gap-2 rounded-md font-medium group-data-[collapsible=icon]:justify-center">
      <svg width="22" height="22" className="shrink-0" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="var(--primary)" />
        <path d="M8 9l8 15 8-15" fill="none" stroke="var(--primary-foreground)" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <span className="truncate group-data-[collapsible=icon]:hidden">Vantage</span>
    </Link>
  );
}
