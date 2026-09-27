import React from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatCurrency } from '@/components/utils/formatters';

export function BalanceTrendChart({ balanceData, accountClass = 'asset' }) {
  if (!balanceData?.monthlyData?.length) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No balance history available
        </CardContent>
      </Card>
    );
  }

  const { monthlyData, summary } = balanceData;
  const isLiability = accountClass === 'liability';

  const chartColor = isLiability ? 'hsl(var(--chart-4))' : 'hsl(var(--chart-2))';
  const gradientId = isLiability ? 'liabilityBalance' : 'assetBalance';

  const getTrendInfo = () => {
    if (!summary?.trend) return { icon: <Minus className="h-3.5 w-3.5" />, label: 'Stable', color: 'text-muted-foreground' };
    if (summary.trend === 'increasing') {
      return {
        icon: <TrendingUp className="h-3.5 w-3.5" />,
        label: isLiability ? 'Rising' : 'Trending Up',
        color: isLiability ? 'text-burgundy' : 'text-forest-green',
      };
    }
    if (summary.trend === 'decreasing') {
      return {
        icon: <TrendingDown className="h-3.5 w-3.5" />,
        label: isLiability ? 'Decreasing' : 'Trending Down',
        color: isLiability ? 'text-forest-green' : 'text-burgundy',
      };
    }
    return { icon: <Minus className="h-3.5 w-3.5" />, label: 'Stable', color: 'text-muted-foreground' };
  };

  const trend = getTrendInfo();

  return (
    <Card>
      <CardHeader className="pb-1 pt-3 px-4">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">12-Month Balance Trend</p>
          <div className={`flex items-center gap-1.5 ${trend.color}`}>
            {trend.icon}
            <span className="text-xs font-medium">{trend.label}</span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-2 space-y-4">
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyData} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColor} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted/40" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
                dy={5}
              />
              <YAxis
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={v => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const data = payload[0].payload;
                  return (
                    <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[160px]">
                      <p className="font-semibold text-sm mb-2">{data.month}</p>
                      <div className="space-y-1">
                        <div className="flex justify-between gap-3">
                          <span className="text-xs text-muted-foreground">Balance:</span>
                          <span className="text-xs font-medium">{formatCurrency(data.balance)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-xs text-muted-foreground">Inflow:</span>
                          <span className="text-xs font-medium text-forest-green">{formatCurrency(data.inflow)}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-xs text-muted-foreground">Outflow:</span>
                          <span className="text-xs font-medium text-burgundy">{formatCurrency(data.outflow)}</span>
                        </div>
                        <div className="flex justify-between gap-3 pt-1 border-t">
                          <span className="text-xs text-muted-foreground">Net:</span>
                          <span className={`text-xs font-medium ${data.netFlow >= 0 ? 'text-forest-green' : 'text-burgundy'}`}>
                            {data.netFlow >= 0 ? '+' : ''}{formatCurrency(data.netFlow)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <ReferenceLine y={0} stroke="hsl(var(--border))" strokeWidth={1} />
              <Area
                type="monotone"
                dataKey="balance"
                stroke={chartColor}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                strokeWidth={2}
                dot={{ r: 3, fill: 'hsl(var(--background))', stroke: chartColor, strokeWidth: 2 }}
                activeDot={{ r: 5, fill: chartColor }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-1">
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Lowest</p>
            <p className="text-base font-semibold text-burgundy tabular-nums">{formatCurrency(summary?.min || 0)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Average</p>
            <p className="text-base font-semibold tabular-nums">{formatCurrency(summary?.average || 0)}</p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted-foreground">Highest</p>
            <p className="text-base font-semibold text-forest-green tabular-nums">{formatCurrency(summary?.max || 0)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t">
          <p className="text-xs text-muted-foreground">Current Balance</p>
          <p className={`text-lg font-bold tabular-nums ${isLiability ? 'text-rose-600' : 'text-emerald-600'}`}>
            {formatCurrency(summary?.current || 0)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
