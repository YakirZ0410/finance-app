"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type SimulatorPoint = {
  label: string;
  deposits: number;
  grossValue: number;
  gap: number;
};

function formatCurrency(amount: number, currency = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function calculateInvestmentProjection(params: {
  initialAmount: number;
  monthlyDeposit: number;
  years: number;
  annualReturnRate: number;
}) {
  const totalMonths = Math.max(Math.round(params.years * 12), 0);
  const annualRate = params.annualReturnRate / 100;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const taxRate = 0.25;

  let currentValue = Math.max(params.initialAmount, 0);
  let totalDeposits = Math.max(params.initialAmount, 0);
  const chartData: SimulatorPoint[] = [
    {
      label: "התחלה",
      deposits: totalDeposits,
      grossValue: currentValue,
      gap: 0,
    },
  ];

  for (let month = 1; month <= totalMonths; month += 1) {
    currentValue = currentValue * (1 + monthlyRate);
    currentValue += Math.max(params.monthlyDeposit, 0);
    totalDeposits += Math.max(params.monthlyDeposit, 0);

    const shouldPushPoint = month % 12 === 0 || month === totalMonths;

    if (shouldPushPoint) {
      const yearsPassed = month / 12;
      const roundedYears = Number.isInteger(yearsPassed)
        ? String(yearsPassed)
        : yearsPassed.toFixed(1);

      chartData.push({
        label: `שנה ${roundedYears}`,
        deposits: totalDeposits,
        grossValue: currentValue,
        gap: currentValue - totalDeposits,
      });
    }
  }

  const grossValue = currentValue;
  const profit = Math.max(grossValue - totalDeposits, 0);
  const estimatedTax = profit * taxRate;
  const netValue = grossValue - estimatedTax;

  return {
    totalDeposits,
    grossValue,
    profit,
    estimatedTax,
    netValue,
    chartData,
  };
}

export default function InvestmentSimulator() {
  const [initialAmount, setInitialAmount] = useState(10000);
  const [monthlyDeposit, setMonthlyDeposit] = useState(1000);
  const [years, setYears] = useState(10);
  const [annualReturnRate, setAnnualReturnRate] = useState(6);

  const projection = useMemo(() => {
    return calculateInvestmentProjection({
      initialAmount,
      monthlyDeposit,
      years,
      annualReturnRate,
    });
  }, [annualReturnRate, initialAmount, monthlyDeposit, years]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold text-slate-900">סימולטור השקעה</h2>
          <p className="mt-2 text-slate-600">
            סימולציה פשוטה של גמל להשקעה: מגדירים סכום התחלתי, הפקדה חודשית,
            מספר שנים ותשואה שנתית ממוצעת, ומקבלים תמונה ברורה של ברוטו, מס
            משוער ונטו.
          </p>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              סכום התחלתי
            </span>
            <input
              type="number"
              min="0"
              step="100"
              value={initialAmount}
              onChange={(event) => setInitialAmount(Number(event.target.value) || 0)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              הפקדה חודשית
            </span>
            <input
              type="number"
              min="0"
              step="100"
              value={monthlyDeposit}
              onChange={(event) => setMonthlyDeposit(Number(event.target.value) || 0)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              מספר שנים
            </span>
            <input
              type="number"
              min="1"
              max="50"
              step="1"
              value={years}
              onChange={(event) => setYears(Number(event.target.value) || 1)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              תשואה שנתית ממוצעת (%)
            </span>
            <input
              type="number"
              min="0"
              max="20"
              step="0.1"
              value={annualReturnRate}
              onChange={(event) =>
                setAnnualReturnRate(Number(event.target.value) || 0)
              }
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-slate-900 outline-none transition focus:border-slate-900"
            />
          </label>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          החישוב מניח ריבית שנתית שמומרת לקצב חודשי לצורך הסימולציה, ומס קבוע של
          25% על הרווחים בלבד.
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">סך ההפקדות</p>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(projection.totalDeposits)}
          </p>
        </article>

        <article className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">שווי עתידי ברוטו</p>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(projection.grossValue)}
          </p>
        </article>

        <article className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">רווח מצטבר</p>
          <p className="mt-3 text-2xl font-bold text-green-600">
            {formatCurrency(projection.profit)}
          </p>
        </article>

        <article className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">מס משוער על הרווח</p>
          <p className="mt-3 text-2xl font-bold text-red-600">
            {formatCurrency(projection.estimatedTax)}
          </p>
        </article>

        <article className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">שווי סופי נטו</p>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(projection.netValue)}
          </p>
        </article>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-xl font-bold text-slate-900">איך הכסף גדל לאורך זמן</h3>
        <p className="mt-2 text-sm text-slate-600">
          הגרף משווה בין סך ההפקדות שלך, שווי ההשקעה ברוטו, והפער ביניהם כדי
          להמחיש את אפקט הריבית דריבית.
        </p>

        <div className="mt-6 h-[380px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={projection.chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis />
              <Tooltip
                formatter={(value: number) => formatCurrency(Number(value))}
              />
              <Legend
                formatter={(value) => (
                  <span className="text-sm text-slate-700">{value}</span>
                )}
              />
              <Line
                type="monotone"
                dataKey="deposits"
                name="סך ההפקדות"
                stroke="#0f172a"
                strokeWidth={3}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="grossValue"
                name="שווי השקעה"
                stroke="#16a34a"
                strokeWidth={3}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="gap"
                name="פער"
                stroke="#2563eb"
                strokeWidth={3}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
