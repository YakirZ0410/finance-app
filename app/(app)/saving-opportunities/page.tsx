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
  const topRecurringSmallExpense =
    recurringSmallExpenses.length > 0
      ? [...recurringSmallExpenses].sort(
          (a, b) => b.total / b.months.size - a.total / a.months.size
        )[0]
      : null;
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

  const previousSelectedMonthDate = new Date(selectedYear, selectedMonth - 2, 1);
  const nextSelectedMonthDate = new Date(selectedYear, selectedMonth, 1);
  const selectedMonthBudget = getEffectiveBudgetForMonth(
    budgetRows,
    selectedYear,
    selectedMonth
  );
  const selectedMonthBudgetOverrun =
    selectedMonthBudget > 0
      ? Math.max(selectedMonthExpenseTotal - selectedMonthBudget, 0)
      : 0;
  const selectedMonthTransactions = expenseTransactions.filter((transaction) => {
    const transactionDate = new Date(transaction.transaction_date);

    return (
      transactionDate.getFullYear() === selectedYear &&
      transactionDate.getMonth() + 1 === selectedMonth
    );
  });
  const flexibleCategoryNames = new Set(["פנאי", "מתנות", "קניות לבית"]);
  const flexibleSpendingKeywords = [
    "מנוי",
    "נטפליקס",
    "spotify",
    "ספוטיפיי",
    "וולט",
    "תן ביס",
    "קפה",
    "מסעדה",
    "בילוי",
    "קניות",
  ];
  const flexibleExpenses = selectedMonthTransactions
    .map((transaction) => ({
      title: transaction.title,
      amount: Number(transaction.amount),
      categoryName: transaction.category_id
        ? categoriesMap.get(transaction.category_id) ?? ""
        : "",
    }))
    .filter((transaction) => {
      const normalizedTitle = transaction.title.toLowerCase();

      return (
        flexibleCategoryNames.has(transaction.categoryName) ||
        flexibleSpendingKeywords.some((keyword) =>
          normalizedTitle.includes(keyword.toLowerCase())
        )
      );
    })
    .sort((a, b) => b.amount - a.amount);
  const flexibleSpendingTotal = flexibleExpenses.reduce(
    (sum, transaction) => sum + transaction.amount,
    0
  );
  const flexibleSpendingExamples = flexibleExpenses
    .slice(0, 2)
    .map((transaction) => transaction.title)
    .join(", ");
  const largestTopCategoryTransaction = topExpenseCategory
    ? selectedMonthTransactions
        .filter((transaction) => transaction.category_id === topExpenseCategory.categoryId)
        .sort((a, b) => Number(b.amount) - Number(a.amount))[0] ?? null
    : null;

  const opportunityCandidates = [
    selectedMonthBudgetOverrun > 0
      ? {
          title: "חריגה מהמסגרת החודשית",
          value: formatCurrency(selectedMonthBudgetOverrun, currency),
          description: `ההוצאות ב-${selectedMonthLabel} עברו את התקציב שהוגדר, ולכן צריך להחזיר את החודש למסגרת.`,
          action: "צמצם החודש הוצאות לא הכרחיות בגובה החריגה, והגדר יעד יומי שנשאר עד סוף החודש.",
          priority: "גבוהה",
          impact: selectedMonthBudgetOverrun,
        }
      : null,
    flexibleSpendingTotal > 0
      ? {
          title: "מצאתי הוצאות שקל לצמצם",
          value: formatCurrency(flexibleSpendingTotal * 0.25, currency),
          description: flexibleSpendingExamples
            ? `בחודש הזה יש הוצאות גמישות כמו ${flexibleSpendingExamples}.`
            : "בחודש הזה יש הוצאות גמישות שאפשר להקטין בלי לפגוע בהוצאות חובה.",
          action: `קבע גבול להוצאות הגמישות וחסוך כ-${formatCurrency(
            flexibleSpendingTotal * 0.25,
            currency
          )} על ידי צמצום רבע מהן.`,
          priority: flexibleSpendingTotal >= 400 ? "גבוהה" : "בינונית",
          impact: flexibleSpendingTotal * 0.25,
        }
      : null,
    topExpenseCategory
      ? {
          title: `הקטן את ${topExpenseCategory.categoryName}`,
          value: formatCurrency(topCategoryPotentialMonthlySaving, currency),
          description:
            largestTopCategoryTransaction
              ? `ההוצאה הגדולה ביותר בקטגוריה היא ${largestTopCategoryTransaction.title} בסך ${formatCurrency(
                  Number(largestTopCategoryTransaction.amount),
                  currency
                )}.`
              : topCategoryAverageAmount > 0
              ? `זו הקטגוריה הכי כבדה החודש, והיא ${
                  topCategoryAverageDiffPercent >= 0 ? "גבוהה" : "נמוכה"
                } ב-${Math.abs(topCategoryAverageDiffPercent)}% מהממוצע שלך.`
              : `זו הקטגוריה שבה הוצאת הכי הרבה ב-${selectedMonthLabel}.`,
          action: `קבע תקרה נמוכה ב-10% ל-${topExpenseCategory.categoryName} בחודש הבא, וחסוך כ-${formatCurrency(
            topCategoryPotentialMonthlySaving,
            currency
          )}.`,
          priority: topCategoryAverageDiffPercent >= 20 ? "גבוהה" : "בינונית",
          impact: topCategoryPotentialMonthlySaving,
        }
      : null,
    recurringSmallExpensesCount > 0
      ? {
          title: "הוצאות קטנות שחוזרות",
          value: formatCurrency(recurringSmallExpensesMonthlyEstimate, currency),
          description: topRecurringSmallExpense
            ? `${topRecurringSmallExpense.title} חוזרת בכמה חודשים ומוערכת בכ-${formatCurrency(
                topRecurringSmallExpense.total / topRecurringSmallExpense.months.size,
                currency
              )} בחודש.`
            : `${recurringSmallExpensesCount} הוצאות קטנות חוזרות מזוהות לאורך כמה חודשים.`,
          action: topRecurringSmallExpense
            ? `אם ${topRecurringSmallExpense.title} לא חיונית, בטל אותה וחסוך כ-${formatCurrency(
                topRecurringSmallExpense.total / topRecurringSmallExpense.months.size,
                currency
              )} בכל חודש.`
            : "בטל או החלף הוצאה חוזרת אחת שאינה חיונית, כדי להקטין את ההוצאה הקבועה כבר מהחודש הבא.",
          priority: recurringSmallExpensesMonthlyEstimate >= 100 ? "גבוהה" : "בינונית",
          impact: recurringSmallExpensesMonthlyEstimate,
        }
      : null,
    highestIncreaseCategory
      ? {
          title: `עלייה חדה ב-${highestIncreaseCategory.categoryName}`,
          value: `+${formatCurrency(highestIncreaseCategory.diff, currency)}`,
          description: `בחודש הקודם היו ${formatCurrency(
            highestIncreaseCategory.previousAmount,
            currency
          )}, והחודש ${formatCurrency(highestIncreaseCategory.currentAmount, currency)}.`,
          action: `החזר את ${highestIncreaseCategory.categoryName} לרמת החודש הקודם וחסוך עד ${formatCurrency(
            highestIncreaseCategory.diff,
            currency
          )}.`,
          priority: highestIncreaseCategory.diff >= 300 ? "גבוהה" : "בינונית",
          impact: highestIncreaseCategory.diff,
        }
      : null,
    bestMonth && bestMonthSavingsOpportunity > 0
      ? {
          title: "חזרה לחודש הטוב ביותר שלך",
          value: formatCurrency(bestMonthSavingsOpportunity, currency),
          description: `${getMonthLabel(bestMonth.month)} ${
            bestMonth.year
          } היה חודש חסכוני יותר בהשוואה לחודש הנוכחי.`,
          action: `אמץ מחדש הרגל אחד מ-${getMonthLabel(bestMonth.month)} ${
            bestMonth.year
          }, כמו פחות רכישות לא מתוכננות, כדי להתקרב לחיסכון הזה.`,
          priority: "נמוכה",
          impact: bestMonthSavingsOpportunity,
        }
      : null,
  ]
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((first, second) => second.impact - first.impact);

  const topOpportunity = opportunityCandidates[0] ?? null;
  const recommendedOpportunities = opportunityCandidates.slice(0, 3);

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
            <div>
              <p className="text-sm font-medium text-cyan-700">
                {selectedMonthLabel} {selectedYear}
              </p>
              <h2 className="text-2xl font-bold text-slate-950">
                הזדמנויות לחיסכון
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                המסך מציג קודם את ההזדמנות הכי משמעותית לחודש הנבחר, ואז רק את
                הפעולות שכדאי לבצע עכשיו.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              <Link
                href={buildLink(
                  previousSelectedMonthDate.getMonth() + 1,
                  previousSelectedMonthDate.getFullYear()
                )}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-cyan-50"
              >
                חודש קודם
              </Link>
              <span className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">
                {selectedMonthLabel} {selectedYear}
              </span>
              <Link
                href={buildLink(
                  nextSelectedMonthDate.getMonth() + 1,
                  nextSelectedMonthDate.getFullYear()
                )}
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-cyan-50"
              >
                חודש הבא
              </Link>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
          {topOpportunity ? (
            <div className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
              <div>
                <p className="text-sm font-semibold text-emerald-700">
                  ההזדמנות הכי חשובה החודש
                </p>
                <h3 className="mt-2 text-2xl font-bold text-slate-950">
                  {topOpportunity.title}
                </h3>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                  {topOpportunity.description}
                </p>
                <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                  {topOpportunity.action}
                </p>
              </div>

              <div className="rounded-3xl bg-emerald-600 px-6 py-5 text-center text-white">
                <p className="text-sm text-emerald-100">חיסכון אפשרי</p>
                <p className="mt-2 text-3xl font-black">{topOpportunity.value}</p>
                <p className="mt-2 text-xs font-medium text-emerald-100">
                  חשיבות: {topOpportunity.priority}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center">
              <h3 className="text-xl font-bold text-slate-900">
                עדיין אין מספיק נתונים לזיהוי הזדמנות ברורה
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                אחרי שיהיו עוד הוצאות בחודש הנבחר, נציג כאן המלצה אחת ממוקדת.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                מה כדאי לעשות עכשיו
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                עד 3 פעולות פרקטיות בלבד, מסודרות לפי פוטנציאל ההשפעה.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {recommendedOpportunities.length > 0 ? (
              recommendedOpportunities.map((opportunity, index) => (
                <article
                  key={opportunity.title}
                  className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[auto_1fr_auto] md:items-start"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-sm font-bold text-white">
                    {index + 1}
                  </div>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-900">{opportunity.title}</h4>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          opportunity.priority === "גבוהה"
                            ? "bg-red-50 text-red-700"
                            : opportunity.priority === "בינונית"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {opportunity.priority}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-white p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                        מסקנה שמצאנו
                      </p>
                      <p className="mt-1 text-sm leading-6 text-slate-700">
                        {opportunity.description}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                        פעולה לביצוע
                      </p>
                      <p className="mt-1 text-sm font-medium leading-6 text-emerald-950">
                        {opportunity.action}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm">
                    <p className="text-xs font-medium text-slate-500">
                      השפעה אפשרית
                    </p>
                    <p className="mt-1 text-lg font-black text-slate-950">
                      {opportunity.value}
                    </p>
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
                <p className="font-bold text-slate-900">
                  אין כרגע מספיק נתונים להסקת מסקנה אישית לחודש הזה.
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  כדי לקבל המלצות פרקטיות, הוסף עוד פעולות עם קטגוריות או בחר חודש
                  שבו יש יותר הוצאות. לאחר מכן נוכל לזהות בזבוזים חוזרים, קטגוריות
                  שעלו והוצאות גמישות שאפשר להקטין.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <details>
            <summary className="cursor-pointer text-lg font-bold text-slate-900">
              ניתוח נוסף למי שרוצה להעמיק
            </summary>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">הקטגוריה הכי כבדה</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {topExpenseCategory
                    ? `${topExpenseCategory.categoryName} · ${formatCurrency(
                        topExpenseCategory.amount,
                        currency
                      )}`
                    : "אין עדיין נתונים"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">עלייה מול חודש קודם</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {highestIncreaseCategory
                    ? `${highestIncreaseCategory.categoryName} · +${formatCurrency(
                        highestIncreaseCategory.diff,
                        currency
                      )}`
                    : "אין עלייה חריגה"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">הוצאות קטנות חוזרות</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {recurringSmallExpensesCount > 0
                    ? `${recurringSmallExpensesCount} הוצאות · ${formatCurrency(
                        recurringSmallExpensesMonthlyEstimate,
                        currency
                      )} בחודש`
                    : "לא נמצאו כרגע"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm text-slate-500">חודשים עם חריגה מתקציב</p>
                <p className="mt-2 text-lg font-bold text-slate-900">
                  {monthsWithBudgetOverrun.length > 0
                    ? `${monthsWithBudgetOverrun.length} חודשים`
                    : "אין חריגה קבועה"}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {recurringSmallExpenses.slice(0, 4).map((item) => (
                <div
                  key={`${item.title}-${item.total}`}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <p className="font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    מופיע ב-{item.months.size} חודשים שונים ומצטבר לכ-
                    {formatCurrency(item.total / item.months.size, currency)} בחודש
                  </p>
                </div>
              ))}
            </div>
          </details>
        </section>
      </div>
    </main>
  );
}
