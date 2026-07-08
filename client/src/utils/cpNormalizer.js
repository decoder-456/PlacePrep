/**
 * Normalize CP stats from various platforms into a unified format
 * for comparison and display across the UI.
 */

export const normalizeCalendar = (calendar) => {
  if (!calendar) return {};
  const result = {};
  for (const [key, count] of Object.entries(calendar)) {
    let dateStr = key;
    // LeetCode uses Unix timestamps
    if (/^\d{10}$/.test(key)) {
      dateStr = new Date(parseInt(key, 10) * 1000).toISOString().split('T')[0];
    }
    result[dateStr] = (result[dateStr] || 0) + (count || 0);
  }
  return result;
};

export const mergeCalendars = (...calendars) => {
  const merged = {};
  for (const cal of calendars) {
    const normalized = normalizeCalendar(cal);
    for (const [date, count] of Object.entries(normalized)) {
      merged[date] = (merged[date] || 0) + count;
    }
  }
  return merged;
};

export const getLast90Days = () => {
  const days = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
};

export const getHeatmapIntensity = (count) => {
  if (!count || count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
};

export const calculateCurrentStreak = (calendar) => {
  const normalized = normalizeCalendar(calendar);
  const today = new Date().toISOString().split('T')[0];

  let streak = 0;
  let date = new Date();

  while (true) {
    const key = date.toISOString().split('T')[0];
    if (normalized[key] && normalized[key] > 0) {
      streak++;
      date.setDate(date.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
};

export const getPlatformColor = (platform) => {
  const colors = {
    leetcode: '#fbbf24',
    codeforces: '#60a5fa',
    codechef: '#fde68a',
    atcoder: '#34d399',
    github: '#a78bfa',
  };
  return colors[platform] || '#6366f1';
};

export const getPlatformLabel = (platform) => {
  const labels = {
    leetcode: 'LeetCode',
    codeforces: 'Codeforces',
    codechef: 'CodeChef',
    atcoder: 'AtCoder',
    github: 'GitHub',
  };
  return labels[platform] || platform;
};

export const formatRating = (rating) => {
  if (!rating) return 'N/A';
  return Number(rating).toLocaleString();
};

export const formatProblems = (count) => {
  if (!count) return '0';
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
};
