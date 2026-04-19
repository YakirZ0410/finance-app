import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import BudgetRowForm from "@/components/budgets/budget-row-form";
import ConfirmDeleteButton from "@/components/confirm-delete-button";
import FlashMessage from "@/components/flash-message";
import OverallBudgetForm from "@/components/budgets/overall-budget-form";
import {
  cleanupOrphanedRecurringTransactions,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";

type BudgetsPageProps = {
  searchParams: Promise<{
    month?: string;
    year?: string;
    success?: string;
  }>;
};

function getProgressColorClass(usagePercent: number, budgetAmount: number) {
  if (budgetAmount <= 0) return "bg-slate-300";
  if (usagePercent < 80) return "bg-green-500";
  if (usagePercent < 100) return "bg-yellow-500";
  return "bg-red-500";
}

function formatCurrency(amount: number, currency: string = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatMonthYearLabel(month: number, year: number) {
  const monthLabel =
    getMonthOptions().find((item) => item.value === month)?.label ?? "";

  return `${monthLabel} ${year}`;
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
  return [currentYear - 1, currentYear, currentYear + 1];
}

async function saveBudget(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await syncExpiredRecurringTransactions(supabase, user.id);
  await resumeScheduledRecurringTransactions(supabase, user.id);
  await cleanupOrphanedRecurringTransactions(supabase, user.id);

  const categoryId = String(formData.get("category_id") || "").trim();
  const month = Number(formData.get("month") || 0);
  const year = Number(formData.get("year") || 0);
  const amount = Number(formData.get("amount") || 0);

  if (!categoryId) {
    throw new Error("מזהה קטגוריה חסר.");
  }

  if (!month || month < 1 || month > 12) {
    throw new Error("חודש לא תקין.");
  }

  if (!year || year < 2000 || year > 2100) {
    throw new Error("שנה לא תקינה.");
  }

  if (amount < 0) {
    throw new Error("סכום תקציב לא תקין.");
  }

  const { error } = await supabase.from("category_budgets").upsert(
    {
      user_id: user.id,
      category_id: categoryId,
      month,
      year,
      amount,
    },
    {
      onConflict: "user_id,category_id,year,month",
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  redirect(`/budgets?month=${month}&year=${year}&success=saved`);
}

async function resetBudget(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const categoryId = String(formData.get("category_id") || "").trim();
  const month = Number(formData.get("month") || 0);
  const year = Number(formData.get("year") || 0);

  if (!categoryId) {
    throw new Error("מזהה קטגוריה חסר.");
  }

  if (!month || month < 1 || month > 12) {
    throw new Error("חודש לא תקין.");
  }

  if (!year || year < 2000 || year > 2100) {
    throw new Error("שנה לא תקינה.");
  }

  const { error } = await supabase
    .from("category_budgets")
    .delete()
    .eq("user_id", user.id)
    .eq("category_id", categoryId)
    .eq("month", month)
    .eq("year", year);

  if (error) {
    throw new Error(error.message);
  }

  redirect(`/budgets?month=${month}&year=${year}&success=reset`);
}

async function saveOverallBudget(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const month = Number(formData.get("month") || 0);
  const year = Number(formData.get("year") || 0);
  const amount = Number(formData.get("amount") || 0);

  if (!month || month < 1 || month > 12) {
    throw new Error("חודש לא תקין.");
  }

  if (!year || year < 2000 || year > 2100) {
    throw new Error("שנה לא תקינה.");
  }

  if (amount < 0) {
    throw new Error("סכום מסגרת לא תקין.");
  }

  const { error } = await supabase.from("monthly_overall_budgets").upsert(
    {
      user_id: user.id,
      month,
      year,
      amount,
    },
    {
      onConflict: "user_id,year,month",
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  redirect(`/budgets?month=${month}&year=${year}&success=reset`);
}

async function resetOverallBudget(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const month = Number(formData.get("month") || 0);
  const year = Number(formData.get("year") || 0);

  if (!month || month < 1 || month > 12) {
    throw new Error("חודש לא תקין.");
  }

  if (!year || year < 2000 || year > 2100) {
    throw new Error("שנה לא תקינה.");
  }

  const { error } = await supabase
    .from("monthly_overall_budgets")
    .delete()
    .eq("user_id", user.id)
    .eq("month", month)
    .eq("year", year);

  if (error) {
    throw new Error(error.message);
  }

  redirect(`/budgets?month=${month}&year=${year}&success=reset`);
}

export default async function BudgetsPage({
  searchParams,
}: BudgetsPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const successMessageMap: Record<string, string> = {
  saved: "התקציב נשמר בהצלחה.",
  reset: "התקציב אופס בהצלחה.",
};

const successMessage = params?.success
  ? successMessageMap[params.success] ?? ""
  : "";
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const selectedMonth = Number(params?.month ?? currentMonth);
  const selectedYear = Number(params?.year ?? currentYear);

  const startDate = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;
  const endDate = new Date(selectedYear, selectedMonth, 0)
    .toISOString()
    .split("T")[0];

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const { data: expenseCategories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name, color")
    .eq("user_id", user.id)
    .eq("type", "expense")
    .order("name", { ascending: true });

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }
  

  const { data: budgets, error: budgetsError } = await supabase
    .from("category_budgets")
    .select("id, category_id, amount")
    .eq("user_id", user.id)
    .eq("year", selectedYear)
    .eq("month", selectedMonth);

  if (budgetsError) {
    throw new Error(budgetsError.message);
  }

  const { data: expenses, error: expensesError } = await supabase
    .from("transactions")
    .select("category_id, amount")
    .eq("user_id", user.id)
    .eq("type", "expense")
    .gte("transaction_date", startDate)
    .lte("transaction_date", endDate);

  if (expensesError) {
    throw new Error(expensesError.message);
  }

  const budgetsMap = new Map(
    (budgets ?? []).map((budget) => [budget.category_id, Number(budget.amount)])
  );

  const actualExpensesMap = new Map<string, number>();

  for (const expense of expenses ?? []) {
    if (!expense.category_id) continue;

    const currentAmount = actualExpensesMap.get(expense.category_id) ?? 0;
    actualExpensesMap.set(
      expense.category_id,
      currentAmount + Number(expense.amount)
    );
  }

  const rows = (expenseCategories ?? []).map((category) => {
  const budgetAmount = budgetsMap.get(category.id) ?? 0;
  const actualAmount = actualExpensesMap.get(category.id) ?? 0;
  const remaining = budgetAmount - actualAmount;

  const usagePercent =
    budgetAmount > 0 ? Math.round((actualAmount / budgetAmount) * 100) : 0;

  return {
    id: category.id,
    name: category.name,
    color: category.color ?? "#64748b",
    budgetAmount,
    actualAmount,
    remaining,
    usagePercent,
    isOverBudget: budgetAmount > 0 && actualAmount > budgetAmount,
  };
});

  const totalActual = rows.reduce((sum, row) => sum + row.actualAmount, 0);

  const { data: overallBudgetRows, error: overallBudgetError } = await supabase
    .from("monthly_overall_budgets")
    .select("amount, month, year")
    .eq("user_id", user.id)
    .order("year", { ascending: false })
    .order("month", { ascending: false });

  if (overallBudgetError) {
    throw new Error(overallBudgetError.message);
  }

  const explicitOverallBudgetRow =
    (overallBudgetRows ?? []).find((row) => {
      return row.year === selectedYear && row.month === selectedMonth;
    }) ?? null;

  const effectiveOverallBudgetRow =
    (overallBudgetRows ?? []).find((row) => {
      return (
        row.year < selectedYear ||
        (row.year === selectedYear && row.month <= selectedMonth)
      );
    }) ?? null;

  const overallBudgetAmount = Number(effectiveOverallBudgetRow?.amount ?? 0);
  const overallBudgetRemaining = overallBudgetAmount - totalActual;
  const overallBudgetUsagePercent =
    overallBudgetAmount > 0
      ? Math.round((totalActual / overallBudgetAmount) * 100)
      : 0;
  const inheritedFromLabel =
    effectiveOverallBudgetRow &&
    !explicitOverallBudgetRow &&
    overallBudgetAmount > 0
      ? formatMonthYearLabel(
          Number(effectiveOverallBudgetRow.month),
          Number(effectiveOverallBudgetRow.year)
        )
      : "";

  function buildLink(month: number, year: number) {
    return `/budgets?month=${month}&year=${year}`;
  }

  const monthOptions = getMonthOptions();
  const yearOptions = getYearOptions(currentYear);

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">קביעת תקציב</h2>

            <p className="text-slate-600">
              הגדר מסגרת חודשית אחת שתמשיך לחול גם על החודשים הבאים עד שתשנה אותה
            </p>
          </div>
          {successMessage && <FlashMessage message={successMessage} />}
          <div className="flex gap-3">
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
  <div>
    <h3 className="text-xl font-bold text-slate-900">מסגרת חודשית כללית</h3>
    <p className="mt-1 text-slate-600">
      זה הסכום הכולל שאתה רוצה לא לעבור בהוצאות החודש.
    </p>
  </div>

  <div className="grid gap-4 md:grid-cols-3">
    <div>
      <p className="text-sm text-slate-500 mb-1">מסגרת שהוגדרה</p>
      <p className="text-2xl font-bold text-slate-900">
        {formatCurrency(overallBudgetAmount, profile?.currency ?? "ILS")}
      </p>
    </div>

    <div>
      <p className="text-sm text-slate-500 mb-1">הוצאה בפועל</p>
      <p className="text-2xl font-bold text-red-600">
        {formatCurrency(totalActual, profile?.currency ?? "ILS")}
      </p>
    </div>

    <div>
      <p className="text-sm text-slate-500 mb-1">כמה נשאר</p>
      <p
        className={`text-2xl font-bold ${
          overallBudgetRemaining >= 0 ? "text-green-600" : "text-red-600"
        }`}
      >
        {formatCurrency(overallBudgetRemaining, profile?.currency ?? "ILS")}
      </p>
    </div>
  </div>

  <div className="space-y-2">
    <div className="flex items-center justify-between text-sm">
      <span className="text-slate-500">ניצול המסגרת החודשית</span>
      <span className="font-medium text-slate-700">
        {overallBudgetAmount > 0 ? `${overallBudgetUsagePercent}%` : "—"}
      </span>
    </div>

    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
      <div
        className={`h-full rounded-full transition-all ${
          overallBudgetAmount <= 0
            ? "bg-slate-300"
            : overallBudgetUsagePercent < 80
            ? "bg-green-500"
            : overallBudgetUsagePercent < 100
            ? "bg-yellow-500"
            : "bg-red-500"
        }`}
        style={{
          width: `${Math.min(overallBudgetUsagePercent, 100)}%`,
        }}
      />
    </div>
  </div>

  <OverallBudgetForm
    month={selectedMonth}
    year={selectedYear}
    currentAmount={overallBudgetAmount}
    hasExplicitBudgetForMonth={!!explicitOverallBudgetRow}
    inheritedFromLabel={inheritedFromLabel}
    saveOverallBudget={saveOverallBudget}
    resetOverallBudget={resetOverallBudget}
  />
</div>

        <div className="rounded-2xl bg-white p-4 shadow-sm space-y-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              היסטוריית מסגרות חודשיות
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              כאן אפשר לבחור חודש ושנה כדי לראות את המסגרת שהוגדרה לאותו זמן
              ואת ההיסטוריה של התקציב החודשי.
            </p>
          </div>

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

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">מסגרת פעילה</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(overallBudgetAmount, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">הוצאה בפועל</p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(totalActual, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">יתרה לתקציב</p>
            <p
              className={`text-2xl font-bold ${
                overallBudgetRemaining >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {formatCurrency(overallBudgetRemaining, profile?.currency ?? "ILS")}
            </p>
          </div>
        </div>

        {false && (
          <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
            {rows.length === 0 ? (
              <div className="p-6">
                <p className="text-slate-500">לא נמצאו קטגוריות הוצאה.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="space-y-3">
                      <p className="text-lg font-semibold text-slate-900">
                        {row.name}
                      </p>

                      <div className="flex items-center gap-3 text-sm text-slate-500">
                        <span
                          className="inline-block h-4 w-4 rounded-full border border-slate-300"
                          style={{ backgroundColor: row.color }}
                        />
                        <span>
                          {row.budgetAmount <= 0
                            ? "לא הוגדר תקציב"
                            : row.isOverBudget
                              ? "חריגה מהתקציב"
                              : "בתוך התקציב"}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-500">ניצול תקציב</span>
                          <span className="font-medium text-slate-700">
                            {row.budgetAmount > 0 ? `${row.usagePercent}%` : "—"}
                          </span>
                        </div>

                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full transition-all ${getProgressColorClass(
                              row.usagePercent,
                              row.budgetAmount
                            )}`}
                            style={{
                              width: `${Math.min(row.usagePercent, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-4 md:text-left md:items-start">
                      <div>
                        <p className="text-sm text-slate-500">תקציב</p>
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(row.budgetAmount, profile?.currency ?? "ILS")}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm text-slate-500">בפועל</p>
                        <p className="font-semibold text-red-600">
                          {formatCurrency(row.actualAmount, profile?.currency ?? "ILS")}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm text-slate-500">נותר</p>
                        <p
                          className={`font-semibold ${
                            row.remaining >= 0 ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {formatCurrency(row.remaining, profile?.currency ?? "ILS")}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm text-slate-500 mb-2">הגדר / עדכן תקציב</p>

                        <div className="space-y-2">
                          <BudgetRowForm
                            categoryId={row.id}
                            month={selectedMonth}
                            year={selectedYear}
                            currentAmount={row.budgetAmount}
                            saveBudget={saveBudget}
                          />

                          {row.budgetAmount > 0 && (
                            <form action={resetBudget}>
                              <input type="hidden" name="category_id" value={row.id} />
                              <input type="hidden" name="month" value={selectedMonth} />
                              <input type="hidden" name="year" value={selectedYear} />

                              <ConfirmDeleteButton
                                label="אפס תקציב"
                                confirmMessage="האם אתה בטוח שברצונך לאפס את התקציב לקטגוריה הזאת בחודש הנוכחי?"
                                className="w-full rounded-xl border border-orange-300 px-4 py-2 text-orange-600 hover:bg-orange-50"
                              />
                            </form>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
