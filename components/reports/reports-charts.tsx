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

export default function ReportsCharts({
  expenseByCategory,
  monthlyComparison,
  currency,
  selectedMonthLabel,
  selectedYear,
}: ReportsChartsProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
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
                    margin={{ top: 10, right: 20, left: 20, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={100}
                      tick={{ fontSize: 12 }}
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

              <div className="mt-4 space-y-2">
                {expenseByCategory.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.color || "#64748b" }}
                      />
                      <span className="text-sm text-slate-700">{item.name}</span>
                    </div>

                    <span className="text-sm font-medium text-slate-900">
                      {formatCurrency(item.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-xl font-bold text-slate-900">
            הכנסות מול הוצאות לפי חודשי {selectedYear}
          </h3>

          {monthlyComparison.length === 0 ? (
            <p className="text-slate-500">אין נתונים חודשיים להצגה.</p>
          ) : (
            <div className="h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyComparison}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis />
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
      </div>
    </div>
  );
}
