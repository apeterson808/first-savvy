import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, ComposedChart, Legend } from 'recharts';
import { TrendingUp, TrendingDown, Minus, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { formatCurrency } from '@/components/utils/formatters';
import { Badge } from '@/components/ui/badge';

const CP_COLORS = [
  'hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-9))',
  'hsl(var(--chart-13))', 'hsl(var(--chart-5))', 'hsl(var(--chart-12))', 'hsl(var(--chart-6))',
];

const MAX_VISIBLE = 3;

function CounterpartyLegend({ counterparties }) {
  const [expanded, setExpanded] = React.useState(false);
  if (!counterparties?.length) return null;

  const visibleCount = expanded ? counterparties.length : Math.min(MAX_VISIBLE, counterparties.length);
  const visible = counterparties.slice(0, visibleCount);
  const hiddenCount = counterparties.length - MAX_VISIBLE;

  return (
    <div className="pt-3 border-t">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Top Counterparties</p>
        <Badge variant="outline" className="text-[10px]">{counterparties.length}</Badge>
      </div>
      <div className={`space-y-0.5 ${expanded ? 'max-h-40 overflow-y-auto' : ''}`}>
        {visible.map((cp, i) => (
          <div key={cp.id} className="flex items-center justify-between -mx-2 px-2 py-0.5 rounded-md hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                style={{ backgroundColor: CP_COLORS[i % CP_COLORS.length] }}
              />
              <span className="text-sm truncate">{cp.name}</span>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <span className="text-xs text-muted-foreground">{cp.transactionCount} tx</span>
              <span className="text-sm font-semibold tabular-nums w-20 text-right">{formatCurrency(cp.totalAmount)}</span>
            </div>
          </div>
        ))}
      </div>
      {hiddenCount > 0 && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1 w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-0.5"
        >
          {expanded ? 'Show less' : `+${hiddenCount} more`}
        </button>
      )}
    </div>
  );
}

export function CashFlowChart({ cashFlowData, counterparties, accountClass = 'asset', embedded = false }) {
  if (!cashFlowData?.monthlyData?.length) {
    if (embedded) {
      return <div className="py-10 text-center text-sm text-muted-foreground">No cash flow data available</div>;
    }
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No cash flow data available
        </CardContent>
      </Card>
    );
  }

  const { monthlyData, summary } = cashFlowData;
  const isLiability = accountClass === 'liability';

  const getTrendInfo = () => {
    if (!summary?.trend) return { icon: <Minus className="h-3.5 w-3.5" />, label: 'Stable', color: 'text-muted-foreground' };
    if (summary.trend === 'increasing') return { icon: <TrendingUp className="h-3.5 w-3.5" />, label: 'Increasing', color: 'text-burgundy' };
    if (summary.trend === 'decreasing') return { icon: <TrendingDown className="h-3.5 w-3.5" />, label: 'Decreasing', color: 'text-forest-green' };
    return { icon: <Minus className="h-3.5 w-3.5" />, label: 'Stable', color: 'text-muted-foreground' };
  };

  const trend = getTrendInfo();
  const netFlow = summary?.netFlow || 0;

  const content = (
    <>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={monthlyData} margin={{ top: 4, right: 5, left: -10, bottom: 0 }}>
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
              cursor={{ fill: 'hsl(var(--muted))', opacity: 0.3, radius: 4 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const data = payload[0].payload;
                return (
                  <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[160px]">
                    <p className="font-semibold text-sm mb-2">{data.month}</p>
                    <div className="space-y-1">
                      <div className="flex justify-between gap-3">
                        <span className="text-xs text-muted-foreground">{isLiability ? 'Payments:' : 'Inflow:'}</span>
                        <span className="text-xs font-medium text-forest-green">{formatCurrency(data.inflow)}</span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-xs text-muted-foreground">{isLiability ? 'New Charges:' : 'Outflow:'}</span>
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
            <Bar
              dataKey="inflow"
              fill="hsl(var(--chart-2))"
              radius={[3, 3, 0, 0]}
              name={isLiability ? 'Payments' : 'Inflow'}
            />
            <Bar
              dataKey="outflow"
              fill="hsl(var(--chart-4))"
              radius={[3, 3, 0, 0]}
              name={isLiability ? 'New Charges' : 'Outflow'}
            />
            <Line
              type="monotone"
              dataKey="netFlow"
              stroke="hsl(var(--chart-3))"
              strokeWidth={2}
              dot={{ r: 3, fill: 'hsl(var(--background))', stroke: 'hsl(var(--chart-3))', strokeWidth: 2 }}
              activeDot={{ r: 5, fill: 'hsl(var(--chart-3))' }}
              name="Net Flow"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className={`flex items-center gap-1.5 ${trend.color}`}>
          {trend.icon}
          <span className="text-xs font-medium">{trend.label}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-1">
        <div className="text-center">
          <p className="text-xs text-muted-foreground">{isLiability ? 'Avg Payments' : 'Avg Inflow'}</p>
          <p className="text-sm font-semibold text-forest-green tabular-nums">{formatCurrency(summary?.avgInflow || 0)}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted-foreground">{isLiability ? 'Avg Charges' : 'Avg Outflow'}</p>
          <p className="text-sm font-semibold text-burgundy tabular-nums">{formatCurrency(summary?.avgOutflow || 0)}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-muted-foreground">Net Flow</p>
          <p className={`text-sm font-semibold tabular-nums ${netFlow >= 0 ? 'text-forest-green' : 'text-burgundy'}`}>
            {netFlow >= 0 ? '+' : ''}{formatCurrency(netFlow)}
          </p>
        </div>
      </div>

      <div className={`flex items-center gap-2 p-2 rounded-lg ${
        netFlow >= 0
          ? 'bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800'
          : 'bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800'
      }`}>
        {netFlow >= 0 ? (
          <ArrowUpRight className="h-4 w-4 text-emerald-600 flex-shrink-0" />
        ) : (
          <ArrowDownRight className="h-4 w-4 text-rose-600 flex-shrink-0" />
        )}
        <div>
          <p className={`text-sm font-medium ${netFlow >= 0 ? 'text-emerald-900 dark:text-emerald-100' : 'text-rose-900 dark:text-rose-100'}`}>
            {isLiability
              ? netFlow >= 0
                ? `Net paydown of ${formatCurrency(Math.abs(netFlow))} over 12 months`
                : `Net accumulation of ${formatCurrency(Math.abs(netFlow))} over 12 months`
              : netFlow >= 0
                ? `Net positive cash flow of ${formatCurrency(Math.abs(netFlow))} over 12 months`
                : `Net negative cash flow of ${formatCurrency(Math.abs(netFlow))} over 12 months`
            }
          </p>
        </div>
      </div>

      <CounterpartyLegend counterparties={counterparties} />
    </>
  );

  if (embedded) {
    return <div className="p-3 space-y-3">{content}</div>;
  }

  return (
    <Card>
      <CardContent className="pt-2 space-y-4">
        {content}
      </CardContent>
    </Card>
  );
}
