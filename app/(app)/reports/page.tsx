import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import ReportsCharts from "@/components/reports/reports-charts";
import {
  cleanupOrphanedRecurringTransactions,
  generateRecurringTransactionsForUpcomingMonths,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";

type ReportsPageProps = {
  searchParams: Promise<{
    month?: string;
    year?: string;
  }>;
};

function formatCurrency(amount: number, currency: string = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getMonthOptions() {
  return [
    { value: 1, label: "ינואר" },
    { value: 2, label: "פברואר" },
    { value: 3, label: "מרץ" },
    { value: 4, label: "אפריל" },
    { value: 5, label: "מאי" },
    { value: 6, label: "יוני" },
    { value: 7, label: "יולי" },
    { value: 8, label: "אוגוסט" },
    { value: 9, label: "ספטמבר" },
    { value: 10, label: "אוקטובר" },
    { value: 11, label: "נובמבר" },
    { value: 12, label: "דצמבר" },
  ];
}

function getYearOptions(currentYear: number) {
  return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
}

const categoryChartColors = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#ea580c",
  "#0891b2",
  "#be123c",
  "#4f46e5",
  "#65a30d",
  "#c026d3",
  "#0f766e",
  "#b45309",
];

export default async function ReportsPage({
  searchParams,
}: ReportsPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await syncExpiredRecurringTransactions(supabase, user.id);
  await resumeScheduledRecurringTransactions(supabase, user.id);
  await generateRecurringTransactionsForUpcomingMonths(supabase, user.id);
  await cleanupOrphanedRecurringTransactions(supabase, user.id);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const selectedMonth = Number(params?.month ?? currentMonth);
  const selectedYear = Number(params?.year ?? currentYear);
  const selectedMonthLabel =
    getMonthOptions().find((month) => month.value === selectedMonth)?.label ??
    "";

  const monthStart = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;
  const monthEnd = new Date(selectedYear, selectedMonth, 0)
    .toISOString()
    .split("T")[0];
  const yearStart = `${selectedYear}-01-01`;
  const yearEnd = `${selectedYear}-12-31`;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name, color")
    .eq("user_id", user.id);

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }

  const categoriesMap = new Map(
    (categories ?? []).map((category, index) => [
      category.id,
      {
        name: category.name,
        color:
          category.color && category.color !== "#64748b"
            ? category.color
            : categoryChartColors[index % categoryChartColors.length],
      },
    ])
  );

  const { data: monthExpenses, error: monthExpensesError } = await supabase
    .from("transactions")
    .select("category_id, amount")
    .eq("user_id", user.id)
    .eq("type", "expense")
    .gte("transaction_date", monthStart)
    .lte("transaction_date", monthEnd);

  if (monthExpensesError) {
    throw new Error(monthExpensesError.message);
  }

  const {
    data: selectedMonthTransactions,
    error: selectedMonthTransactionsError,
  } = await supabase
    .from("transactions")
    .select("type, amount, category_id, source_recurring_id")
    .eq("user_id", user.id)
    .gte("transaction_date", monthStart)
    .lte("transaction_date", monthEnd);

  if (selectedMonthTransactionsError) {
    throw new Error(selectedMonthTransactionsError.message);
  }

  const { data: selectedMonthBudgets, error: selectedMonthBudgetsError } =
    await supabase
      .from("category_budgets")
      .select("category_id, amount")
      .eq("user_id", user.id)
      .eq("year", selectedYear)
      .eq("month", selectedMonth);

  if (selectedMonthBudgetsError) {
    throw new Error(selectedMonthBudgetsError.message);
  }

  const expenseByCategoryMap = new Map<string, number>();

  for (const transaction of monthExpenses ?? []) {
    if (!transaction.category_id) continue;

    const current = expenseByCategoryMap.get(transaction.category_id) ?? 0;
    expenseByCategoryMap.set(
      transaction.category_id,
      current + Number(transaction.amount)
    );
  }

  const expenseByCategory = Array.from(expenseByCategoryMap.entries())
    .map(([categoryId, amount]) => {
      const category = categoriesMap.get(categoryId);

      return {
        name: category?.name ?? "ללא קטגוריה",
        value: amount,
        color: category?.color ?? "#64748b",
      };
    })
    .sort((a, b) => b.value - a.value);

  const selectedMonthIncome = (selectedMonthTransactions ?? [])
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const selectedMonthExpense = (selectedMonthTransactions ?? [])
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const selectedMonthFixedExpense = (selectedMonthTransactions ?? [])
    .filter((item) => {
      return item.type === "expense" && !!item.source_recurring_id;
    })
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const selectedMonthVariableExpense =
    selectedMonthExpense - selectedMonthFixedExpense;

  const topExpenseCategory =
    expenseByCategory.length > 0 ? expenseByCategory[0] : null;

  const monthlyComparison: {
    month: string;
    income: number;
    expense: number;
    budget: number;
  }[] = [];

  const { data: selectedYearTransactions, error: selectedYearTransactionsError } =
    await supabase
      .from("transactions")
      .select("type, amount, transaction_date")
      .eq("user_id", user.id)
      .gte("transaction_date", yearStart)
      .lte("transaction_date", yearEnd);

  if (selectedYearTransactionsError) {
    throw new Error(selectedYearTransactionsError.message);
  }

  const { data: overallBudgetRows, error: overallBudgetError } = await supabase
    .from("monthly_overall_budgets")
    .select("amount, month, year")
    .eq("user_id", user.id)
    .order("year", { ascending: false })
    .order("month", { ascending: false });

  if (overallBudgetError) {
    throw new Error(overallBudgetError.message);
  }

  const yearlyTotalsMap = new Map<
    number,
    {
      income: number;
      expense: number;
    }
  >();

  for (let month = 1; month <= 12; month++) {
    yearlyTotalsMap.set(month, { income: 0, expense: 0 });
  }

  for (const transaction of selectedYearTransactions ?? []) {
    const transactionMonth = new Date(transaction.transaction_date).getMonth() + 1;
    const currentTotals = yearlyTotalsMap.get(transactionMonth);

    if (!currentTotals) {
      continue;
    }

    if (transaction.type === "income") {
      currentTotals.income += Number(transaction.amount);
    } else if (transaction.type === "expense") {
      currentTotals.expense += Number(transaction.amount);
    }
  }

  for (const month of getMonthOptions()) {
    const currentTotals = yearlyTotalsMap.get(month.value) ?? {
      income: 0,
      expense: 0,
    };
    const effectiveBudgetRow =
      (overallBudgetRows ?? []).find((row) => {
        return (
          row.year < selectedYear ||
          (row.year === selectedYear && row.month <= month.value)
        );
      }) ?? null;

    monthlyComparison.push({
      month: month.label,
      income: currentTotals.income,
      expense: currentTotals.expense,
      budget: Number(effectiveBudgetRow?.amount ?? 0),
    });
  }

  const expenseByCategoryChartData = expenseByCategory.map((item) => ({
    name: item.name,
    amount: item.value,
    color: item.color,
  }));

  const budgetMap = new Map(
    (selectedMonthBudgets ?? []).map((budget) => [
      budget.category_id,
      Number(budget.amount),
    ])
  );

  const selectedMonthBudget = Array.from(budgetMap.values()).reduce(
    (sum, amount) => sum + amount,
    0
  );

  const selectedMonthBudgetGap = selectedMonthBudget - selectedMonthExpense;

  function buildLink(month: number, year: number) {
    return `/reports?month=${month}&year=${year}`;
  }

  const monthOptions = getMonthOptions();
  const yearOptions = getYearOptions(currentYear);

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ניתוח מצב</h2>
            <p className="text-slate-600">
              גרפים וניתוחים של ההכנסות וההוצאות שלך לפי חודש ושנה
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-3">
            {monthOptions.map((month) => (
              <Link
                key={month.value}
                href={buildLink(month.value, selectedYear)}
                className={`rounded-xl px-4 py-2 border ${
                  selectedMonth === month.value
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-300 text-slate-900 hover:bg-slate-50"
                }`}
              >
                {month.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {yearOptions.map((year) => (
              <Link
                key={year}
                href={buildLink(selectedMonth, year)}
                className={`rounded-xl px-4 py-2 border ${
                  selectedYear === year
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-300 text-slate-900 hover:bg-slate-50"
                }`}
              >
                {year}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">
              הכנסות ב{selectedMonthLabel} {selectedYear}
            </p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(selectedMonthIncome, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">
              הוצאות ב{selectedMonthLabel} {selectedYear}
            </p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(selectedMonthExpense, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">
              פער מול תקציב ב{selectedMonthLabel}
            </p>
            <p
              className={`text-2xl font-bold ${
                selectedMonthBudgetGap >= 0 ? "text-slate-900" : "text-red-600"
              }`}
            >
              {formatCurrency(selectedMonthBudgetGap, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">הקטגוריה המובילה בהוצאות</p>
            <p className="text-lg font-bold text-slate-900">
              {topExpenseCategory?.name ?? "אין נתונים"}
            </p>
            <p className="mt-2 text-sm font-medium text-red-600">
              {topExpenseCategory
                ? formatCurrency(topExpenseCategory.value, profile?.currency ?? "ILS")
                : "—"}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-3">
              חלוקת הוצאות ב{selectedMonthLabel}
            </p>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  הוצאות קבועות
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {formatCurrency(
                    selectedMonthFixedExpense,
                    profile?.currency ?? "ILS"
                  )}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">
                  הוצאות משתנות
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {formatCurrency(
                    selectedMonthVariableExpense,
                    profile?.currency ?? "ILS"
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        <ReportsCharts
          expenseByCategory={expenseByCategoryChartData}
          monthlyComparison={monthlyComparison}
          currency={profile?.currency ?? "ILS"}
          selectedMonthLabel={selectedMonthLabel}
          selectedYear={selectedYear}
        />
      </div>
    </main>
  );
}
