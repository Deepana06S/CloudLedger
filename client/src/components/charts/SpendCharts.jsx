import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatMoney, getCurrencyDigits } from '../../utils/formatMoney.js';

function toMajor(amountMinor, currency) {
  const digits = getCurrencyDigits(currency);
  return amountMinor / 10 ** digits;
}

export function SpendTrendChart({ data = [], xKey = 'date', currency = 'USD', height = 260 }) {
  const chartData = data.map((item) => ({
    ...item,
    majorValue: toMajor(item.amountMinor, currency)
  }));

  if (chartData.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
        No trend data for selected filters.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickFormatter={(val) => `${val}`}
            width={60}
          />
          <Tooltip
            formatter={(_val, _name, item) => [
              formatMoney(item.payload.amountMinor, currency),
              'Spend'
            ]}
          />
          <Area
            type="monotone"
            dataKey="majorValue"
            stroke="#2563eb"
            fill="#dbeafe"
            strokeWidth={2}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownBarChart({ data = [], currency = 'USD', height = 260 }) {
  const chartData = data.map((item) => ({
    ...item,
    majorValue: toMajor(item.amountMinor, currency)
  }));

  if (chartData.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
        No breakdown data available.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="key" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} width={60} />
          <Tooltip
            formatter={(_val, _name, item) => [
              formatMoney(item.payload.amountMinor, currency),
              'Spend'
            ]}
          />
          <Bar dataKey="majorValue" fill="#1d4ed8" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
