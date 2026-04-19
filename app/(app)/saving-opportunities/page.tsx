import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  cleanupOrphanedRecurringTransactions,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";

type SavingOpportunitiesPageProps = {
  searchParams: Promise<{
    month?: string;
    year?: string;
  }>;
};

type MonthOption = {
  value: number;
  label: string;
};

type MonthlyBudgetRow = {
  amount: number;
  month: number;
  year: number;
};

function formatCurrency(amount: number, currency = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getMonthOptions(): MonthOption[] {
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

function getMonthLabel(month: number) {
  return getMonthOptions().find((item) => item.value === month)?.label ?? "";
}

function buildMonthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getEffectiveBudgetForMonth(
  budgetRows: MonthlyBudgetRow[],
  year: number,
  month: number
) {
  const matchingRow =
    budgetRows.find((row) => row.year === year && row.month === month) ?? null;

  if (matchingRow) {
    return Number(matchingRow.amount);
  }

  const fallbackRow =
    budgetRows.find((row) => {
      return row.year < year || (row.year === year && row.month <= month);
    }) ?? null;

  return Number(fallbackRow?.amount ?? 0);
}

function getMonthRange(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = new Date(year, month, 0).toISOString().split("T")[0];

  return { start, end };
}

export default async function SavingOpportunitiesPage({
  searchParams,
}: SavingOpportunitiesPageProps) {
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
  await cleanupOrphanedRecurringTransactions(supabase, user.id);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const selectedMonth = Number(params?.month ?? currentMonth);
  const selectedYear = Number(params?.year ?? currentYear);
  const selectedMonthLabel = getMonthLabel(selectedMonth);
  const previousMonthDate = new Date(selectedYear, selectedMonth - 2, 1);
  const previousMonth = previousMonthDate.getMonth() + 1;
  const previousYear = previousMonthDate.getFullYear();

  const selectedRange = getMonthRange(selectedYear, selectedMonth);

  const analysisStartDate = new Date(selectedYear, selectedMonth - 12, 1);
  const analysisStart = `${analysisStartDate.getFullYear()}-${String(
    analysisStartDate.getMonth() + 1
  ).padStart(2, "0")}-01`;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const currency = profile?.currency ?? "ILS";

  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", user.id);

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }

  const categoriesMap = new Map(
    (categories ?? []).map((category) => [category.id, category.name])
  );

  const { data: transactions, error: transactionsError } = await supabase
    .from("transactions")
    .select("id, title, type, amount, transaction_date, category_id")
    .eq("user_id", user.id)
    .eq("type", "expense")
    .gte("transaction_date", analysisStart)
    .lte("transaction_date", selectedRange.end)
    .order("transaction_date", { ascending: true });

  if (transactionsError) {
    throw new Error(transactionsError.message);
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

  const expenseTransactions = transactions ?? [];
  const budgetRows = (overallBudgetRows ?? []).map((row) => ({
    amount: Number(row.amount),
    month: Number(row.month),
    year: Number(row.year),
  }));

  const selectedMonthKey = buildMonthKey(selectedYear, selectedMonth);
  const previousMonthKey = buildMonthKey(previousYear, previousMonth);

  const categoryTotalsByMonth = new Map<string, number>();
  const monthlyExpenseTotals = new Map<string, number>();
  const recurringSmallExpenseMap = new Map<
    string,
    {
      title: string;
      count: number;
      total: number;
      months: Set<string>;
    }
  >();

  for (const transaction of expenseTransactions) {
    const transactionDate = new Date(transaction.transaction_date);
    const transactionMonth = transactionDate.getMonth() + 1;
    const transactionYear = transactionDate.getFullYear();
    const monthKey = buildMonthKey(transactionYear, transactionMonth);
    const amount = Number(transaction.amount);

    monthlyExpenseTotals.set(
      monthKey,
      (monthlyExpenseTotals.get(monthKey) ?? 0) + amount
    );

    if (transaction.category_id) {
      const categoryMonthKey = `${monthKey}:${transaction.category_id}`;
      categoryTotalsByMonth.set(
        categoryMonthKey,
        (categoryTotalsByMonth.get(categoryMonthKey) ?? 0) + amount
      );
    }

    const normalizedTitle = transaction.title.trim().toLowerCase();
    const recurringKey = `${transaction.category_id ?? "uncategorized"}:${normalizedTitle}`;

    // Treat small recurring expenses as items up to 120 ILS that repeat across months.
    if (amount <= 120 && normalizedTitle) {
      const existingRecurring = recurringSmallExpenseMap.get(recurringKey) ?? {
        title: transaction.title,
        count: 0,
        total: 0,
        months: new Set<string>(),
      };

      existingRecurring.count += 1;
      existingRecurring.total += amount;
      existingRecurring.months.add(monthKey);
      recurringSmallExpenseMap.set(recurringKey, existingRecurring);
    }
  }

  const selectedMonthCategoryTotals = Array.from(categoriesMap.entries())
    .map(([categoryId, categoryName]) => ({
      categoryId,
      categoryName,
      amount: categoryTotalsByMonth.get(`${selectedMonthKey}:${categoryId}`) ?? 0,
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const topExpenseCategory = selectedMonthCategoryTotals[0] ?? null;

  const categoryGrowthData = Array.from(categoriesMap.entries())
    .map(([categoryId, categoryName]) => {
      const currentAmount =
        categoryTotalsByMonth.get(`${selectedMonthKey}:${categoryId}`) ?? 0;
      const previousAmount =
        categoryTotalsByMonth.get(`${previousMonthKey}:${categoryId}`) ?? 0;

      return {
        categoryId,
        categoryName,
        currentAmount,
        previousAmount,
        diff: currentAmount - previousAmount,
      };
    })
    .filter((item) => item.currentAmount > 0 || item.previousAmount > 0)
    .sort((a, b) => b.diff - a.diff);

  const highestIncreaseCategory =
    categoryGrowthData.find((item) => item.diff > 0) ?? null;

  const recurringSmallExpenses = Array.from(recurringSmallExpenseMap.values()).filter(
    (item) => item.months.size >= 2
  );
  const recurringSmallExpensesCount = recurringSmallExpenses.length;
  const recurringSmallExpensesMonthlyEstimate = recurringSmallExpenses.reduce(
    (sum, item) => sum + item.total / item.months.size,
    0
  );

  const monthlyEntries = Array.from(monthlyExpenseTotals.entries())
    .map(([monthKey, amount]) => {
      const [yearString, monthString] = monthKey.split("-");
      return {
        monthKey,
        year: Number(yearString),
        month: Number(monthString),
        amount,
        budget: getEffectiveBudgetForMonth(
          budgetRows,
          Number(yearString),
          Number(monthString)
        ),
      };
    })
    .sort((a, b) => {
      return `${a.year}-${String(a.month).padStart(2, "0")}`.localeCompare(
        `${b.year}-${String(b.month).padStart(2, "0")}`
      );
    });

  const monthsWithBudgetOverrun = monthlyEntries.filter((item) => {
    return item.budget > 0 && item.amount > item.budget;
  });

  const selectedMonthExpenseTotal = monthlyExpenseTotals.get(selectedMonthKey) ?? 0;
  const bestMonth =
    monthlyEntries.length > 0
      ? [...monthlyEntries].sort((a, b) => a.amount - b.amount)[0]
      : null;

  const bestMonthSavingsOpportunity = bestMonth
    ? Math.max(selectedMonthExpenseTotal - bestMonth.amount, 0)
    : 0;

  const topCategoryPotentialMonthlySaving = topExpenseCategory
    ? topExpenseCategory.amount * 0.1
    : 0;

  const recentMonthsForCategoryAverage = monthlyEntries
    .map((item) => item.monthKey)
    .slice(-6);

  const topCategoryAverageAmount = topExpenseCategory
    ? recentMonthsForCategoryAverage.reduce((sum, monthKey) => {
        return (
          sum +
          (categoryTotalsByMonth.get(`${monthKey}:${topExpenseCategory.categoryId}`) ?? 0)
        );
      }, 0) / Math.max(recentMonthsForCategoryAverage.length, 1)
    : 0;

  const topCategoryAverageDiffPercent =
    topExpenseCategory && topCategoryAverageAmount > 0
      ? Math.round(
          ((topExpenseCategory.amount - topCategoryAverageAmount) /
            topCategoryAverageAmount) *
            100
        )
      : 0;

  function buildLink(month: number, year: number) {
    return `/saving-opportunities?month=${month}&year=${year}`;
  }

  const insightCards = [
    {
      title: "הקטגוריה הכי כבדה",
      value: topExpenseCategory
        ? `${topExpenseCategory.categoryName} · ${formatCurrency(
            topExpenseCategory.amount,
            currency
          )}`
        : "אין עדיין נתונים",
      description: topExpenseCategory
        ? `זו הקטגוריה שבה הוצאת הכי הרבה ב-${selectedMonthLabel} ${selectedYear}.`
        : "ברגע שיהיו הוצאות בקטגוריות, נציג כאן את הקטגוריה המובילה.",
    },
    {
      title: "העלייה הגדולה מול חודש קודם",
      value: highestIncreaseCategory
        ? `${highestIncreaseCategory.categoryName} · +${formatCurrency(
            highestIncreaseCategory.diff,
            currency
          )}`
        : "אין עלייה חריגה",
      description: highestIncreaseCategory
        ? `בחודש הקודם היו ${formatCurrency(
            highestIncreaseCategory.previousAmount,
            currency
          )}, והחודש ${formatCurrency(
            highestIncreaseCategory.currentAmount,
            currency
          )}.`
        : "לא נמצאה קטגוריה שעלתה לעומת החודש הקודם.",
    },
    {
      title: "הוצאות חוזרות קטנות",
      value:
        recurringSmallExpensesCount > 0
          ? `${recurringSmallExpensesCount} הוצאות · ${formatCurrency(
              recurringSmallExpensesMonthlyEstimate,
              currency
            )} בחודש`
          : "לא נמצאו כרגע",
      description:
        recurringSmallExpensesCount > 0
          ? "אלו הוצאות קטנות שחוזרות על עצמן ומצטברות לסכום חודשי משמעותי."
          : "אין כרגע דפוס ברור של הוצאות קטנות שחוזרות על עצמן.",
    },
    {
      title: "חודשים עם חריגה קבועה",
      value:
        monthsWithBudgetOverrun.length > 0
          ? `${monthsWithBudgetOverrun.length} חודשים`
          : "אין חריגה קבועה",
      description:
        monthsWithBudgetOverrun.length > 0
          ? monthsWithBudgetOverrun
              .slice(-3)
              .map((item) => `${getMonthLabel(item.month)} ${item.year}`)
              .join(" · ")
          : "לפי התקציב החודשי שהוגדר, לא זוהתה כרגע חריגה חוזרת.",
    },
  ];

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold text-slate-900">
                הזדמנויות לחיסכון
              </h2>
              <p className="mt-2 text-slate-600">
                כאן מוצגות תובנות פרקטיות מתוך ההוצאות שלך, כדי לזהות מהר איפה
                אפשר לחסוך בלי לחפש ידנית בתוך כל התנועות.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-3">
            {getMonthOptions().map((month) => (
              <Link
                key={month.value}
                href={buildLink(month.value, selectedYear)}
                className={`rounded-xl border px-4 py-2 ${
                  selectedMonth === month.value
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 text-slate-900 hover:bg-slate-50"
                }`}
              >
                {month.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {getYearOptions(currentYear).map((year) => (
              <Link
                key={year}
                href={buildLink(selectedMonth, year)}
                className={`rounded-xl border px-4 py-2 ${
                  selectedYear === year
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 text-slate-900 hover:bg-slate-50"
                }`}
              >
                {year}
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {insightCards.map((card) => (
            <article key={card.title} className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{card.title}</p>
              <p className="mt-3 text-xl font-bold text-slate-900">{card.value}</p>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {card.description}
              </p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 xl:grid-cols-2">
          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900">תובנות מיידיות</h3>
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">חיסכון של 10% בקטגוריה מובילה</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {topExpenseCategory
                    ? `אם תקטין את ההוצאה על ${topExpenseCategory.categoryName} ב-10%, תחסוך כ-${formatCurrency(
                        topCategoryPotentialMonthlySaving,
                        currency
                      )} בחודש`
                    : "ברגע שתהיה קטגוריה מובילה, נחשב כאן חיסכון פוטנציאלי."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">השוואה לממוצע שלך</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {topExpenseCategory && topCategoryAverageAmount > 0
                    ? `ההוצאה על ${topExpenseCategory.categoryName} ${
                        topCategoryAverageDiffPercent >= 0 ? "גבוהה" : "נמוכה"
                      } ב-${Math.abs(topCategoryAverageDiffPercent)}% מהממוצע שלך`
                    : "אין עדיין מספיק היסטוריה כדי להשוות לממוצע שלך."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">שמירה על החודש הטוב ביותר</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {bestMonth && bestMonthSavingsOpportunity > 0
                    ? `אם תשמור על רמת ההוצאות של ${getMonthLabel(
                        bestMonth.month
                      )} ${bestMonth.year}, תחסוך עוד ${formatCurrency(
                        bestMonthSavingsOpportunity,
                        currency
                      )} בחודש`
                    : "כרגע אין פער מהותי מול החודש הטוב ביותר שלך."}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900">איפה שווה לבדוק קודם</h3>
            <div className="mt-5 space-y-4">
              {recurringSmallExpenses.slice(0, 4).map((item) => (
                <div key={`${item.title}-${item.total}`} className="rounded-2xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    מופיע ב-{item.months.size} חודשים שונים ומצטבר לכ-{formatCurrency(
                      item.total / item.months.size,
                      currency
                    )} בחודש
                  </p>
                </div>
              ))}

              {recurringSmallExpenses.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                  עדיין לא זוהו הוצאות קטנות שחוזרות על עצמן לאורך כמה חודשים.
                </div>
              )}

              {monthsWithBudgetOverrun.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <p className="font-semibold text-amber-900">
                    חריגה שחוזרת על עצמה
                  </p>
                  <p className="mt-2 text-sm leading-6 text-amber-800">
                    זוהו {monthsWithBudgetOverrun.length} חודשים שבהם ההוצאות עברו
                    את המסגרת החודשית שהוגדרה. זה סימן טוב לבדוק אם המסגרת נמוכה
                    מדי או שההוצאות חזרו לעלות בצורה קבועה.
                  </p>
                </div>
              )}
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
