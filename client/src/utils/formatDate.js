import { format, formatDistanceToNow, parseISO, isValid } from 'date-fns';

export const formatDate = (date, fmt = 'MMM d, yyyy') => {
  if (!date) return 'N/A';
  try {
    const d = typeof date === 'string' ? parseISO(date) : new Date(date);
    if (!isValid(d)) return 'N/A';
    return format(d, fmt);
  } catch {
    return 'N/A';
  }
};

export const formatRelative = (date) => {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? parseISO(date) : new Date(date);
    if (!isValid(d)) return '';
    return formatDistanceToNow(d, { addSuffix: true });
  } catch {
    return '';
  }
};

export const formatTime = (date) => formatDate(date, 'h:mm a');

export const formatDateTime = (date) => formatDate(date, 'MMM d, yyyy h:mm a');

export const formatYear = (date) => formatDate(date, 'yyyy');
