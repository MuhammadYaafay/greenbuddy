export function formatDate(dateString: string): string {
  const date = parseBackendDate(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(dateString: string): string {
  const date = parseBackendDate(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getRelativeTime(dateString: string): string {
  const date = parseBackendDate(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return formatDate(dateString);
}

export function getDaysUntil(dateString: string): number {
  const date = parseBackendDate(dateString);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  const diffMs = date.getTime() - today.getTime();
  return Math.ceil(diffMs / 86400000);
}

export function formatDateTime(dateString: string): string {
  return `${formatDate(dateString)} at ${formatTime(dateString)}`;
}

export function parseBackendDate(dateString: string): Date {
  if (!dateString) return new Date();

  // Backend often sends UTC datetime without timezone suffix (e.g. 2026-04-14T10:30:00.123456).
  // Append 'Z' so JS parses it as UTC instead of local time.
  const hasTimezone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(dateString);
  if (dateString.includes('T') && !hasTimezone) {
    return new Date(`${dateString}Z`);
  }

  return new Date(dateString);
}
