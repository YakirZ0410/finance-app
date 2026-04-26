import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  cleanupOrphanedRecurringTransactions,
  generateRecurringTransactionsForUpcomingMonths,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";

function formatCurrency(amount: number, currency: string = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDisplayDate(date: string) {
  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date));
}

export default async function DashboardPage() {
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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const startOfMonth = `${year}-${String(month).padStart(2, "0")}-01`;
  const endOfMonth = new Date(year, month, 0).toISOString().split("T")[0];

  const previousMonthDate = new Date(year, month - 2, 1);
  const previousMonth = previousMonthDate.getMonth() + 1;
  const previousYear = previousMonthDate.getFullYear();

  const previousMonthStart = `${previousYear}-${String(previousMonth).padStart(2, "0")}-01`;
  const previousMonthEnd = new Date(previousYear, previousMonth, 0)
    .toISOString()
    .split("T")[0];

  const { data: transactions, error: transactionsError } = await supabase
    .from("transactions")
    .select("id, type, amount, title, transaction_date, category_id")
    .eq("user_id", user.id)
    .gte("transaction_date", startOfMonth)
    .lte("transaction_date", endOfMonth)
    .order("transaction_date", { ascending: false });

  if (transactionsError) {
    throw new Error(transactionsError.message);
  }

  const { data: previousMonthTransactions, error: previousMonthError } =
    await supabase
      .from("transactions")
      .select("type, amount")
      .eq("user_id", user.id)
      .gte("transaction_date", previousMonthStart)
      .lte("transaction_date", previousMonthEnd);

  if (previousMonthError) {
    throw new Error(previousMonthError.message);
  }

  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name")
    .eq("user_id", user.id);

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }

  const { data: categoryBudgets, error: categoryBudgetsError } = await supabase
    .from("category_budgets")
    .select("category_id, amount")
    .eq("user_id", user.id)
    .eq("year", year)
    .eq("month", month);

  if (categoryBudgetsError) {
    throw new Error(categoryBudgetsError.message);
  }

  const { data: overallBudgetRow, error: overallBudgetError } = await supabase
    .from("monthly_overall_budgets")
    .select("amount")
    .eq("user_id", user.id)
    .eq("year", year)
    .eq("month", month)
    .maybeSingle();

  if (overallBudgetError) {
    throw new Error(overallBudgetError.message);
  }

  const currentTransactions = transactions ?? [];
  const previousTransactions = previousMonthTransactions ?? [];
  const currency = profile?.currency ?? "ILS";

  const totalIncome = currentTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalExpense = currentTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const remainingThisMonth = totalIncome - totalExpense;

  const previousMonthExpense = previousTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const expenseDiff = totalExpense - previousMonthExpense;
  const expenseDiffPercent =
    previousMonthExpense > 0
      ? Math.round((expenseDiff / previousMonthExpense) * 100)
      : 0;

  const categoriesMap = new Map(
    (categories ?? []).map((category) => [category.id, category.name])
  );

  const categoryBudgetMap = new Map(
    (categoryBudgets ?? []).map((budget) => [
      budget.category_id,
      Number(budget.amount),
    ])
  );

  const expenseByCategory = new Map<string, number>();

  for (const transaction of currentTransactions) {
    if (transaction.type !== "expense" || !transaction.category_id) continue;

    const current = expenseByCategory.get(transaction.category_id) ?? 0;
    expenseByCategory.set(
      transaction.category_id,
      current + Number(transaction.amount)
    );
  }

  let topExpenseCategoryName = "אין עדיין נתונים";
  let topExpenseCategoryAmount = 0;

  for (const [categoryId, amount] of expenseByCategory.entries()) {
    if (amount > topExpenseCategoryAmount) {
      topExpenseCategoryAmount = amount;
      topExpenseCategoryName = categoriesMap.get(categoryId) ?? "ללא קטגוריה";
    }
  }

  let topExceededCategoryName = "";
  let topExceededAmount = 0;

  for (const [categoryId, actualAmount] of expenseByCategory.entries()) {
    const budgetAmount = categoryBudgetMap.get(categoryId) ?? 0;
    const exceededBy = actualAmount - budgetAmount;

    if (budgetAmount > 0 && exceededBy > topExceededAmount) {
      topExceededAmount = exceededBy;
      topExceededCategoryName = categoriesMap.get(categoryId) ?? "ללא קטגוריה";
    }
  }

  const totalCategoryBudget = (categoryBudgets ?? []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );

  const overallBudgetAmount = Number(overallBudgetRow?.amount ?? 0);

  const activeMonthlyBudget =
    overallBudgetAmount > 0 ? overallBudgetAmount : totalCategoryBudget;

  const remainingBudget = activeMonthlyBudget - totalExpense;
  const usagePercent =
    activeMonthlyBudget > 0
      ? Math.round((totalExpense / activeMonthlyBudget) * 100)
      : 0;

  let budgetStatusTitle = "עדיין לא הוגדרה מסגרת חודשית";
  let budgetStatusStyle = "bg-slate-100 text-slate-700";
  let budgetStatusText = "כדאי להגדיר מסגרת חודשית כדי להבין אם אתה עומד ביעד שלך.";

  if (activeMonthlyBudget > 0 && usagePercent < 80) {
    budgetStatusTitle = "אתה עומד יפה במסגרת החודשית שלך";
    budgetStatusStyle = "bg-green-50 text-green-700";
    budgetStatusText = `נשארו לך ${formatCurrency(
      remainingBudget,
      currency
    )} מתוך מסגרת של ${formatCurrency(activeMonthlyBudget, currency)}.`;
  } else if (activeMonthlyBudget > 0 && usagePercent < 100) {
    budgetStatusTitle = "אתה מתקרב למסגרת החודשית שלך";
    budgetStatusStyle = "bg-yellow-50 text-yellow-700";
    budgetStatusText = `נשארו לך ${formatCurrency(
      remainingBudget,
      currency
    )} מתוך מסגרת של ${formatCurrency(activeMonthlyBudget, currency)}.`;
  } else if (activeMonthlyBudget > 0) {
    budgetStatusTitle = "חרגת מהמסגרת החודשית שלך";
    budgetStatusStyle = "bg-red-50 text-red-700";
    budgetStatusText = `אתה כרגע מעל המסגרת ב־${formatCurrency(
      Math.abs(remainingBudget),
      currency
    )}.`;
  }

  const recurringCount =
    (
      await supabase
        .from("recurring_transactions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
    ).count ?? 0;

  const quickInsights: string[] = [];

  if (topExpenseCategoryAmount > 0) {
    quickInsights.push(
      `הכי הרבה יצא החודש על ${topExpenseCategoryName} — ${formatCurrency(
        topExpenseCategoryAmount,
        currency
      )}`
    );
  }

  if (previousMonthExpense > 0) {
    if (expenseDiff > 0) {
      quickInsights.push(
        `ההוצאות עלו ב־${expenseDiffPercent}% לעומת החודש הקודם`
      );
    } else if (expenseDiff < 0) {
      quickInsights.push(
        `ההוצאות ירדו ב־${Math.abs(expenseDiffPercent)}% לעומת החודש הקודם`
      );
    } else {
      quickInsights.push("ההוצאות כמעט זהות לחודש הקודם");
    }
  }

  if (activeMonthlyBudget <= 0) {
    quickInsights.push("עדיין לא הגדרת מסגרת חודשית כללית");
  } else if (topExceededAmount > 0) {
    quickInsights.push(
      `יש חריגה בקטגוריית ${topExceededCategoryName} בגובה ${formatCurrency(
        topExceededAmount,
        currency
      )}`
    );
  }

  if (!recurringCount) {
    quickInsights.push("עדיין לא הגדרת הכנסות או הוצאות קבועות");
  }

  const visibleInsights = quickInsights.slice(0, 3);
  const recentTransactions = currentTransactions.slice(0, 5);

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">ברוך הבא</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {profile?.full_name || "משתמש"}
          </p>
          <p className="mt-2 text-slate-600">
            הנה מצב החודש שלך בצורה פשוטה וברורה.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">נכנס החודש</p>
            <p className="text-3xl font-bold text-green-600">
              {formatCurrency(totalIncome, currency)}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">יצא החודש</p>
            <p className="text-3xl font-bold text-red-600">
              {formatCurrency(totalExpense, currency)}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">נשאר לך החודש</p>
            <p
              className={`text-3xl font-bold ${
                remainingThisMonth >= 0 ? "text-slate-900" : "text-red-600"
              }`}
            >
              {formatCurrency(remainingThisMonth, currency)}
            </p>
          </div>
        </div>

        <div className={`rounded-2xl px-5 py-4 shadow-sm ${budgetStatusStyle}`}>
          <p className="font-semibold">{budgetStatusTitle}</p>
          <p className="mt-1 text-sm">{budgetStatusText}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {visibleInsights.length > 0 ? (
            visibleInsights.map((insight, index) => (
              <div key={index} className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-500 mb-2">
                  {index === 0
                    ? "מה בולט החודש"
                    : index === 1
                    ? "בהשוואה לחודש קודם"
                    : "דורש תשומת לב"}
                </p>
                <p className="font-medium text-slate-900">{insight}</p>
              </div>
            ))
          ) : (
            <div className="rounded-2xl bg-white p-5 shadow-sm md:col-span-3">
              <p className="text-slate-500">עדיין אין מספיק נתונים לתובנות.</p>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900 mb-4">פעולות מהירות</h2>

          <div className="grid gap-3 md:grid-cols-4">
            <Link
              href="/transactions/new"
              className="rounded-xl bg-slate-900 px-4 py-3 text-center text-white hover:bg-slate-800"
            >
              הוסף הוצאה
            </Link>

            <Link
              href="/transactions/new"
              className="rounded-xl bg-slate-900 px-4 py-3 text-center text-white hover:bg-slate-800"
            >
              הוסף הכנסה
            </Link>

            <Link
              href="/recurring-transactions/new"
              className="rounded-xl bg-slate-900 px-4 py-3 text-center text-white hover:bg-slate-800"
            >
              הוסף קבועה
            </Link>

            <Link
              href="/budgets"
              className="rounded-xl bg-slate-900 px-4 py-3 text-center text-white hover:bg-slate-800"
            >
              עדכן מסגרת
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <h2 className="text-xl font-bold text-slate-900">פעולות אחרונות</h2>
            <Link
              href="/transactions"
              className="rounded-xl border border-slate-300 px-4 py-2 text-center text-slate-900 hover:bg-slate-50"
            >
              לכל התנועות
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="text-slate-500">אין עדיין פעולות בחודש הנוכחי.</p>
          ) : (
            <div className="space-y-4">
              {recentTransactions.map((transaction) => {
                const categoryName = transaction.category_id
                  ? categoriesMap.get(transaction.category_id) ?? "ללא קטגוריה"
                  : "ללא קטגוריה";
                const typeLabel =
                  transaction.type === "income" ? "הכנסה" : "הוצאה";
                const typeStyles =
                  transaction.type === "income"
                    ? "bg-green-50 text-green-700 ring-green-200"
                    : "bg-red-50 text-red-700 ring-red-200";
                const amountStyles =
                  transaction.type === "income"
                    ? "text-green-600"
                    : "text-red-600";

                return (
                  <div
                    key={transaction.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`inline-flex rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ${typeStyles}`}
                          >
                            {typeLabel}
                          </span>
                          <span className="inline-flex rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
                            {categoryName}
                          </span>
                          <span className="inline-flex rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
                            {formatDisplayDate(transaction.transaction_date)}
                          </span>
                        </div>

                        <div>
                          <p className="text-xl font-semibold leading-tight text-slate-900 md:text-[1.35rem]">
                            {transaction.title || "ללא פירוט"}
                          </p>
                        </div>
                      </div>

                      <div className="flex min-w-fit flex-col items-start gap-3 md:items-end">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-right ring-1 ring-slate-200">
                          <p className="text-xs font-medium text-slate-500">
                            סכום
                          </p>
                          <p className={`text-2xl font-bold ${amountStyles}`}>
                            {transaction.type === "income" ? "+" : "-"}
                            {formatCurrency(Number(transaction.amount), currency)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
