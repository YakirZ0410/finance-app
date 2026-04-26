"use client";

import {
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";

type ExpenseByCategoryItem = {
  name: string;
  amount: number;
  color: string;
};

type MonthlyComparisonItem = {
  month: string;
  income: number;
  expense: number;
  budget: number;
};

type MonthlyComparisonChartItem = MonthlyComparisonItem & {
  monthIndex: number;
};

type ReportsChartsProps = {
  expenseByCategory: ExpenseByCategoryItem[];
  monthlyComparison: MonthlyComparisonItem[];
  currency: string;
  selectedMonthLabel: string;
  selectedYear: number;
};

function formatCurrency(amount: number, currency: string = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatAxisAmount(amount: number) {
  return new Intl.NumberFormat("he-IL", {
    maximumFractionDigits: 0,
    notation: "compact",
  }).format(amount);
}

function formatCategoryAxisName(name: string) {
  const maxLength = 18;

  if (name.length <= maxLength) {
    return name;
  }

  return `${name.slice(0, maxLength - 1)}…`;
}

export default function ReportsCharts({
  expenseByCategory,
  monthlyComparison,
  currency,
  selectedMonthLabel,
  selectedYear,
}: ReportsChartsProps) {
  const monthlyComparisonChartData: MonthlyComparisonChartItem[] =
    monthlyComparison.map((item, index) => ({
      ...item,
      monthIndex: index + 1,
    }));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-xl font-bold text-slate-900">
          הכנסות מול הוצאות לפי חודשי {selectedYear}
        </h3>

        {monthlyComparisonChartData.length === 0 ? (
          <p className="text-slate-500">אין נתונים חודשיים להצגה.</p>
        ) : (
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyComparisonChartData}
                margin={{ top: 12, right: 20, left: 8, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                {monthlyComparisonChartData.slice(0, -1).map((item) => (
                  <ReferenceLine
                    key={`month-divider-${item.month}`}
                    x={item.monthIndex + 0.5}
                    xAxisId="month-divider-axis"
                    stroke="#334155"
                    strokeDasharray="6 5"
                    strokeOpacity={0.9}
                    strokeWidth={2}
                    ifOverflow="extendDomain"
                  />
                ))}
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <XAxis
                  xAxisId="month-divider-axis"
                  dataKey="monthIndex"
                  domain={[0.5, 12.5]}
                  hide
                  type="number"
                />
                <YAxis
                  tick={{ dx: -14, fontSize: 12, fill: "#475569" }}
                  tickFormatter={(value) => formatAxisAmount(Number(value))}
                  tickMargin={16}
                  width={96}
                />
                <Tooltip
                  formatter={(value: number) =>
                    formatCurrency(Number(value), currency)
                  }
                />
                <Legend
                  formatter={(value) => (
                    <span className="text-sm text-slate-700">{value}</span>
                  )}
                />
                <Bar
                  dataKey="income"
                  name="הכנסות"
                  fill="#16a34a"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="budget"
                  name="תקציב"
                  fill="#0f172a"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="expense"
                  name="הוצאות"
                  fill="#dc2626"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-xl font-bold text-slate-900">
          הוצאות לפי קטגוריה בחודש {selectedMonthLabel} {selectedYear}
        </h3>

        {expenseByCategory.length === 0 ? (
          <p className="text-slate-500">אין נתוני הוצאות להצגה בחודש שנבחר.</p>
        ) : (
          <>
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={expenseByCategory}
                  layout="vertical"
                  margin={{ top: 10, right: 20, left: 12, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12, fill: "#475569" }}
                    tickFormatter={(value) => formatAxisAmount(Number(value))}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={190}
                    tick={{ dx: -18, fontSize: 12, fill: "#475569" }}
                    tickFormatter={(value) =>
                      formatCategoryAxisName(String(value))
                    }
                    tickMargin={18}
                  />
                  <Tooltip
                    formatter={(value: number) =>
                      formatCurrency(Number(value), currency)
                    }
                  />
                  <Bar
                    dataKey="amount"
                    name="הוצאות"
                    radius={[8, 8, 8, 8]}
                  >
                    {expenseByCategory.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color || "#64748b"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {expenseByCategory.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color || "#64748b" }}
                    />
                    <span className="truncate text-sm text-slate-700">
                      {item.name}
                    </span>
                  </div>

                  <span className="shrink-0 pr-3 text-sm font-medium text-slate-900">
                    {formatCurrency(item.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
