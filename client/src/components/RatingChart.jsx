import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend, PieChart, Pie, Sector,
} from 'recharts';
import { formatDate } from '../utils/formatDate';

const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'];

// Custom tooltip
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-card px-3 py-2 text-xs shadow-card">
      <p className="text-gray-400 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }}>
          {entry.name}: <strong>{entry.value?.toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
};

export const RatingLineChart = ({ data = [], dataKey = 'rating', color = '#6366f1', title = 'Rating History' }) => {
  const chartData = data.slice(-20).map((d) => ({
    ...d,
    date: formatDate(d.date, 'MMM yy'),
  }));

  if (!chartData.length) {
    return (
      <div className="h-48 flex items-center justify-center text-gray-500 text-sm">
        No rating history available
      </div>
    );
  }

  return (
    <div>
      {title && <p className="text-xs text-gray-400 mb-3 font-medium">{title}</p>}
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="date"
            tick={{ fill: '#6b7280', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#6b7280', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={45}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: color }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export const DifficultyBarChart = ({ easy = 0, medium = 0, hard = 0 }) => {
  const data = [
    { name: 'Easy', count: easy, color: '#10b981' },
    { name: 'Medium', count: medium, color: '#f59e0b' },
    { name: 'Hard', count: hard, color: '#f43f5e' },
  ];

  return (
    <ResponsiveContainer width="100%" height={120}>
      <BarChart data={data} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
        <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} width={35} />
        <Tooltip content={<CustomTooltip />} />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

export const PlatformDonutChart = ({ stats }) => {
  if (!stats) return null;

  const data = [
    { name: 'LeetCode', value: stats.leetcode?.totalSolved || 0, color: '#fbbf24' },
    { name: 'Codeforces', value: stats.codeforces?.problemsSolved || 0, color: '#60a5fa' },
    { name: 'CodeChef', value: stats.codechef?.problemsSolved || 0, color: '#fde68a' },
    { name: 'AtCoder', value: stats.atcoder?.problemsSolved || 0, color: '#34d399' },
  ].filter((d) => d.value > 0);

  if (!data.length) return null;

  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={80}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((d, i) => (
            <Cell key={i} fill={d.color} />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};

const RatingChart = ({ data, type = 'line', ...props }) => {
  if (type === 'bar') return <DifficultyBarChart {...props} />;
  if (type === 'donut') return <PlatformDonutChart {...props} />;
  return <RatingLineChart data={data} {...props} />;
};

export default RatingChart;
