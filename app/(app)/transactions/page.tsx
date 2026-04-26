import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import ConfirmDeleteButton from "@/components/confirm-delete-button";
import FlashMessage from "@/components/flash-message";
import SelectAllTransactionsButton from "@/components/transactions/select-all-transactions-button";
import {
  cleanupOrphanedRecurringTransactions,
  generateRecurringTransactionsForUpcomingMonths,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";
import { recategorizeDiningTransactionsAsLeisure } from "@/lib/transaction-recategorization";

function formatCurrency(amount: number, currency: string = "ILS") {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDisplayDate(date: string) {
  return new Intl.DateTimeFormat("he-IL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date));
}

function getMonthOptions() {
  return [
    { value: "1", label: "ינואר" },
    { value: "2", label: "פברואר" },
    { value: "3", label: "מרץ" },
    { value: "4", label: "אפריל" },
    { value: "5", label: "מאי" },
    { value: "6", label: "יוני" },
    { value: "7", label: "יולי" },
    { value: "8", label: "אוגוסט" },
    { value: "9", label: "ספטמבר" },
    { value: "10", label: "אוקטובר" },
    { value: "11", label: "נובמבר" },
    { value: "12", label: "דצמבר" },
  ];
}

function getYearOptions(currentYear: number) {
  return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
}

async function deleteTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const transactionId = String(formData.get("transaction_id") || "").trim();

  if (!transactionId) {
    throw new Error("לא התקבל מזהה פעולה.");
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", transactionId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/transactions?success=deleted");
}

async function deleteSelectedTransactions(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const transactionIds = formData
    .getAll("transaction_ids")
    .map((id) => String(id).trim())
    .filter(Boolean);

  if (transactionIds.length === 0) {
    redirect("/transactions?success=no-selection");
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .in("id", transactionIds)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/transactions?success=bulk-deleted");
}

type TransactionsPageProps = {
  searchParams: Promise<{
    view?: string;
    type?: string;
    month?: string;
    year?: string;
    search?: string;
    success?: string;
  }>;
};


export default async function TransactionsPage({
  searchParams,
}: TransactionsPageProps) {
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
  await recategorizeDiningTransactionsAsLeisure(supabase, user.id);

  const successMessageMap: Record<string, string> = {
  created: "הפעולה נוספה בהצלחה.",
  updated: "הפעולה עודכנה בהצלחה.",
  deleted: "הפעולה נמחקה בהצלחה.",
  "bulk-deleted": "התנועות המסומנות נמחקו בהצלחה.",
  "no-selection": "לא נבחרו תנועות למחיקה.",
};

const successMessage = params?.success
  ? successMessageMap[params.success] ?? ""
  : "";

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const selectedView = params?.view === "year" ? "year" : "month";
  const selectedType = params?.type ?? "all";
  const selectedMonth = Number(params?.month ?? currentMonth);
  const selectedYear = Number(params?.year ?? currentYear);
  const searchTerm = params?.search?.trim() ?? "";

  const startDate =
    selectedView === "year"
      ? `${selectedYear}-01-01`
      : `${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`;
  const endDate =
    selectedView === "year"
      ? `${selectedYear}-12-31`
      : new Date(selectedYear, selectedMonth, 0).toISOString().split("T")[0];

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const baseQuery = supabase
  .from("transactions")
  .select("id, title, type, amount, transaction_date, category_id, created_at")
  .eq("user_id", user.id)
  .gte("transaction_date", startDate)
  .lte("transaction_date", endDate);

let filteredQuery = baseQuery;

if (selectedType === "income") {
  filteredQuery = filteredQuery.eq("type", "income");
} else if (selectedType === "expense") {
  filteredQuery = filteredQuery.eq("type", "expense");
}

if (searchTerm) {
  filteredQuery = filteredQuery.ilike("title", `%${searchTerm}%`);
}

const { data: transactions, error: transactionsError } = await filteredQuery
  .order("transaction_date", { ascending: false })
  .order("created_at", { ascending: false });

  if (transactionsError) {
    throw new Error(transactionsError.message);
  }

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

  const totalIncome = (transactions ?? [])
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

  const totalExpense = (transactions ?? [])
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

  const balance = totalIncome - totalExpense;
  const transactionsCount = transactions?.length ?? 0;

  const monthOptions = getMonthOptions();
  const yearOptions = getYearOptions(currentYear);

  const periodLabel =
    selectedView === "year"
      ? `שנת ${selectedYear}`
      : `${monthOptions.find((month) => Number(month.value) === selectedMonth)?.label ?? ""} ${selectedYear}`;

  function buildFilterLink(
    view: "month" | "year",
    type: string,
    month: number,
    year: number,
    search: string
  ) {
    const query = new URLSearchParams({
      view,
      type,
      year: String(year),
    });

    if (view === "month") {
      query.set("month", String(month));
    }

    if (search.trim()) {
      query.set("search", search.trim());
    }

    return `/transactions?${query.toString()}`;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">כל התנועות</h2>
            {successMessage && <FlashMessage message={successMessage} />}
            <p className="text-slate-600">כאן תוכל לראות ולנהל את כל הפעולות שלך</p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/transactions/new"
              className="rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
            >
              הוסף פעולה
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm space-y-4">
            <form action="/transactions" method="get" className="pt-2">
  <div className="flex flex-col gap-3 md:flex-row">
    <input type="hidden" name="view" value={selectedView} />
    <input type="hidden" name="type" value={selectedType} />
    <input type="hidden" name="year" value={selectedYear} />
    {selectedView === "month" && (
      <input type="hidden" name="month" value={selectedMonth} />
    )}

    <input
      type="text"
      name="search"
      defaultValue={searchTerm}
      placeholder="חיפוש לפי כותרת..."
      className="w-full rounded-xl border border-slate-300 px-4 py-2"
    />

    <button
      type="submit"
      className="rounded-xl bg-slate-900 px-5 py-2 text-white hover:bg-slate-800"
    >
      חפש
    </button>

    <Link
      href={buildFilterLink(
        selectedView,
        selectedType,
        selectedMonth,
        selectedYear,
        ""
      )}
      className="rounded-xl border border-slate-300 px-5 py-2 text-center text-slate-900 hover:bg-slate-50"
    >
      נקה חיפוש
    </Link>
  </div>
</form>
          <div className="flex flex-wrap gap-3">
            <Link
              href={buildFilterLink(
                "month",
                selectedType,
                selectedMonth,
                selectedYear,
                searchTerm
              )}
              className={`rounded-xl px-4 py-2 border ${
                selectedView === "month"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              תצוגה חודשית
            </Link>

            <Link
              href={buildFilterLink(
                "year",
                selectedType,
                selectedMonth,
                selectedYear,
                searchTerm
              )}
              className={`rounded-xl px-4 py-2 border ${
                selectedView === "year"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              תצוגה שנתית
            </Link>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={buildFilterLink(
                selectedView,
                "all",
                selectedMonth,
                selectedYear,
                searchTerm
              )}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "all"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הכל
            </Link>

            <Link
              href={buildFilterLink(
                selectedView,
                "expense",
                selectedMonth,
                selectedYear,
                searchTerm
              )}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "expense"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הוצאות
            </Link>

            <Link
              href={buildFilterLink(
                selectedView,
                "income",
                selectedMonth,
                selectedYear,
                searchTerm
              )}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "income"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הכנסות
            </Link>
          </div>

          {selectedView === "month" && (
            <div className="flex flex-wrap gap-3">
              <div className="flex flex-wrap gap-2">
                {monthOptions.map((month) => (
                  <Link
                    key={month.value}
                    href={buildFilterLink(
                      selectedView,
                      selectedType,
                      Number(month.value),
                      selectedYear,
                      searchTerm
                    )}
                    className={`rounded-xl px-4 py-2 border ${
                      selectedMonth === Number(month.value)
                        ? "bg-slate-900 text-white border-slate-900"
                        : "border-slate-300 text-slate-900 hover:bg-slate-50"
                    }`}
                  >
                    {month.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {yearOptions.map((year) => (
              <Link
                key={year}
                href={buildFilterLink(
                  selectedView,
                  selectedType,
                  selectedMonth,
                  year,
                  searchTerm
                )}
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

        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">הכנסות ב{periodLabel}</p>
            <p className="text-2xl font-bold text-green-600">
              {formatCurrency(totalIncome, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">הוצאות ב{periodLabel}</p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(totalExpense, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">יתרה</p>
            <p
              className={`text-2xl font-bold ${
                balance >= 0 ? "text-slate-900" : "text-red-600"
              }`}
            >
              {formatCurrency(balance, profile?.currency ?? "ILS")}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500 mb-1">מספר פעולות ב{periodLabel}</p>
            <p className="text-2xl font-bold text-slate-900">
              {transactionsCount}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
          {!transactions || transactions.length === 0 ? (
            <div className="p-6">
              <p className="text-slate-500">לא נמצאו תנועות בתקופה שנבחרה.</p>
            </div>
          ) : (
            <div className="space-y-4 p-4 md:p-5">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">
                    מחיקה מרובה
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    סמן את התנועות שברצונך למחוק ואז לחץ על מחיקת מסומנות.
                  </p>
                </div>

                <form
                  id="bulk-delete-transactions"
                  action={deleteSelectedTransactions}
                  className="flex flex-wrap gap-2"
                >
                  <SelectAllTransactionsButton formId="bulk-delete-transactions" />
                  <ConfirmDeleteButton
                    label="מחק מסומנות"
                    confirmMessage="האם למחוק את כל התנועות שסימנת?"
                    className="rounded-xl bg-red-600 px-4 py-2 text-white transition hover:bg-red-700"
                  />
                </form>
              </div>

              {transactions.map((transaction) => {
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
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md md:p-5"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="flex min-w-0 flex-1 gap-3">
                        <label className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white">
                          <input
                            type="checkbox"
                            form="bulk-delete-transactions"
                            name="transaction_ids"
                            value={transaction.id}
                            className="h-4 w-4"
                            aria-label={`בחר ${transaction.title || "פעולה ללא פירוט"}`}
                          />
                        </label>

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
                      </div>

                      <div className="flex min-w-fit flex-col items-start gap-3 md:items-end">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-right ring-1 ring-slate-200">
                          <p className="text-xs font-medium text-slate-500">
                            סכום
                          </p>
                          <p className={`text-2xl font-bold ${amountStyles}`}>
                            {transaction.type === "income" ? "+" : "-"}
                            {formatCurrency(
                              Number(transaction.amount),
                              profile?.currency ?? "ILS"
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/transactions/${transaction.id}/edit`}
                            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
                          >
                            ערוך
                          </Link>

                          <form action={deleteTransaction}>
                            <input
                              type="hidden"
                              name="transaction_id"
                              value={transaction.id}
                            />
                            <ConfirmDeleteButton confirmMessage="האם אתה בטוח שברצונך למחוק את הפעולה הזאת?" />
                          </form>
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
