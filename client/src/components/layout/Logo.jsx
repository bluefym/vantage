import { Link } from 'react-router-dom';

export function Logo({ to = '/dashboard' }) {
  return (
    <Link to={to} className="flex items-center gap-2 rounded-md font-medium">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="var(--primary)" />
        <path d="M8 9l8 15 8-15" fill="none" stroke="var(--primary-foreground)" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      Vantage
    </Link>
  );
}
