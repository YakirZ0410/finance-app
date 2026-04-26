import Link from "next/link";
import { redirect } from "next/navigation";
import ConfirmDeleteButton from "@/components/confirm-delete-button";
import FlashMessage from "@/components/flash-message";
import RecurringStatusToggle from "@/components/transactions/recurring-status-toggle";
import SelectAllTransactionsButton from "@/components/transactions/select-all-transactions-button";
import {
  activateRecurringTransaction,
  cancelRecurringPauseFromNextMonth,
  cleanupOrphanedRecurringTransactions,
  pauseRecurringTransactionForCurrentMonth,
  pauseRecurringTransactionFromNextMonth,
  resumeScheduledRecurringTransactions,
  syncExpiredRecurringTransactions,
} from "@/lib/recurring-transactions";
import { createClient } from "@/lib/supabase/server";

function formatCurrency(amount: number, currency = "ILS") {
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

type RecurringTransactionsPageProps = {
  searchParams: Promise<{
    success?: string;
  }>;
};

async function pauseCurrentMonthOnly(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringId = String(formData.get("recurring_id") || "").trim();

  if (!recurringId) {
    throw new Error("לא התקבל מזהה פעולה קבועה.");
  }

  await pauseRecurringTransactionForCurrentMonth(supabase, user.id, recurringId);

  redirect("/recurring-transactions?success=paused-current");
}

async function pauseFromNextMonth(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringId = String(formData.get("recurring_id") || "").trim();

  if (!recurringId) {
    throw new Error("לא התקבל מזהה פעולה קבועה.");
  }

  await pauseRecurringTransactionFromNextMonth(supabase, user.id, recurringId);

  redirect("/recurring-transactions?success=paused-future");
}

async function activateRecurring(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringId = String(formData.get("recurring_id") || "").trim();

  if (!recurringId) {
    throw new Error("לא התקבל מזהה פעולה קבועה.");
  }

  await activateRecurringTransaction(supabase, user.id, recurringId);

  redirect("/recurring-transactions?success=reactivated");
}

async function cancelFuturePause(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringId = String(formData.get("recurring_id") || "").trim();

  if (!recurringId) {
    throw new Error("לא התקבל מזהה פעולה קבועה.");
  }

  await cancelRecurringPauseFromNextMonth(supabase, user.id, recurringId);

  redirect("/recurring-transactions?success=future-pause-cancelled");
}

async function deleteRecurringTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringId = String(formData.get("recurring_id") || "").trim();

  if (!recurringId) {
    throw new Error("לא התקבל מזהה פעולה קבועה.");
  }

  const { error: generatedTransactionsError } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", user.id)
    .eq("source_recurring_id", recurringId);

  if (generatedTransactionsError) {
    throw new Error(generatedTransactionsError.message);
  }

  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("id", recurringId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/recurring-transactions?success=deleted");
}

async function deleteSelectedRecurringTransactions(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringIds = formData
    .getAll("recurring_ids")
    .map((id) => String(id).trim())
    .filter(Boolean);

  if (recurringIds.length === 0) {
    redirect("/recurring-transactions?success=no-selection");
  }

  const { error: generatedTransactionsError } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", user.id)
    .in("source_recurring_id", recurringIds);

  if (generatedTransactionsError) {
    throw new Error(generatedTransactionsError.message);
  }

  const { error } = await supabase
    .from("recurring_transactions")
    .delete()
    .eq("user_id", user.id)
    .in("id", recurringIds);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/recurring-transactions?success=bulk-deleted");
}

export default async function RecurringTransactionsPage({
  searchParams,
}: RecurringTransactionsPageProps) {
  const params = await searchParams;
  const successMessageMap: Record<string, string> = {
    created: "הפעולה הקבועה נוספה בהצלחה.",
    updated: "הפעולה הקבועה עודכנה בהצלחה.",
    deleted: "הפעולה הקבועה נמחקה בהצלחה.",
    "bulk-deleted": "הפעולות הקבועות המסומנות נמחקו בהצלחה.",
    "no-selection": "לא נבחרו פעולות קבועות למחיקה.",
    "paused-current": "הפעולה הקבועה בוטלה לחודש הנוכחי בלבד.",
    "paused-future": "הפעולה הקבועה תיפסק מהחודש הבא והלאה.",
    "future-pause-cancelled": "הבקשה לסיום הפעולה בוטלה.",
    reactivated: "הפעולה הקבועה הופעלה מחדש.",
  };
  const successMessage = params?.success
    ? successMessageMap[params.success] ?? ""
    : "";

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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("currency")
    .eq("id", user.id)
    .single();

  if (profileError) {
    throw new Error(profileError.message);
  }

  const { data: recurringTransactions, error } = await supabase
    .from("recurring_transactions")
    .select(
      "id, title, type, amount, frequency, day_of_month, start_date, end_date, is_active, category_id"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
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

  const currentDate = new Date();
  const currentMonthStart = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  );
  const currentMonthEnd = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  );

  return (
    <main className="min-h-screen p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">פעולות קבועות</h2>
            <p className="text-slate-600">ניהול הכנסות והוצאות שחוזרות על עצמן</p>
          </div>

          <Link
            href="/recurring-transactions/new"
            className="rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
          >
            הוסף פעולה קבועה
          </Link>
        </div>

        {successMessage && <FlashMessage message={successMessage} />}

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {!recurringTransactions || recurringTransactions.length === 0 ? (
            <div className="p-6">
              <p className="text-slate-500">אין עדיין פעולות קבועות.</p>
            </div>
          ) : (
            <div className="space-y-4 p-4 md:p-5">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold text-slate-900">
                    מחיקה מרובה
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    סמן פעולות קבועות למחיקה. המחיקה תסיר גם תנועות שנוצרו מהן.
                  </p>
                </div>

                <form
                  id="bulk-delete-recurring-transactions"
                  action={deleteSelectedRecurringTransactions}
                  className="flex flex-wrap gap-2"
                >
                  <SelectAllTransactionsButton
                    formId="bulk-delete-recurring-transactions"
                    checkboxName="recurring_ids"
                  />
                  <ConfirmDeleteButton
                    label="מחק מסומנות"
                    confirmMessage="האם למחוק את כל הפעולות הקבועות שסימנת ואת התנועות שנוצרו מהן?"
                    className="rounded-xl bg-red-600 px-4 py-2 text-white transition hover:bg-red-700"
                  />
                </form>
              </div>

              {recurringTransactions.map((item) => {
                const categoryName = item.category_id
                  ? categoriesMap.get(item.category_id) ?? "ללא קטגוריה"
                  : "ללא קטגוריה";
                const typeLabel = item.type === "income" ? "הכנסה" : "הוצאה";
                const typeStyles =
                  item.type === "income"
                    ? "bg-green-50 text-green-700 ring-green-200"
                    : "bg-red-50 text-red-700 ring-red-200";
                const amountStyles =
                  item.type === "income" ? "text-green-600" : "text-red-600";
                const frequencyLabel =
                  item.frequency === "monthly" ? "חודשי" : "שנתי";
                const itemEndDate = item.end_date ? new Date(item.end_date) : null;
                const pendingFuturePause =
                  item.is_active &&
                  !!itemEndDate &&
                  itemEndDate.getTime() >= currentMonthStart.getTime() &&
                  itemEndDate.getTime() <= currentMonthEnd.getTime();
                const scheduledToResume =
                  !item.is_active &&
                  new Date(item.start_date).getTime() > currentMonthEnd.getTime();
                const statusNote = pendingFuturePause
                  ? "הפעולה עתידה להסתיים החל מהחודש הבא"
                  : item.is_active && item.end_date
                    ? `הפעולה עתידה להסתיים בתאריך ${formatDisplayDate(
                        item.end_date
                      )}`
                  : scheduledToResume
                    ? `הפעולה תתחדש החל מ־${formatDisplayDate(item.start_date)}`
                    : !item.is_active
                      ? "הפעולה לא פעילה עד שתפעיל אותה מחדש"
                      : "";

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md md:p-5"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="flex min-w-0 flex-1 gap-3">
                        <label className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white">
                          <input
                            type="checkbox"
                            form="bulk-delete-recurring-transactions"
                            name="recurring_ids"
                            value={item.id}
                            className="h-4 w-4"
                            aria-label={`בחר ${item.title || "פעולה קבועה ללא פירוט"}`}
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
                            {frequencyLabel}
                          </span>
                          <span className="inline-flex rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
                            {scheduledToResume ? "מתחדש ב־" : "מתחיל ב־"}
                            {formatDisplayDate(item.start_date)}
                          </span>
                        </div>

                        <div>
                          <p className="text-xl font-semibold leading-tight text-slate-900 md:text-[1.35rem]">
                            {item.title || "ללא פירוט"}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            בכל {frequencyLabel === "חודשי" ? "חודש" : "שנה"} ביום {item.day_of_month}
                          </p>
                          {statusNote && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-amber-700">
                                {statusNote}
                              </p>
                              {pendingFuturePause && (
                                <form action={cancelFuturePause}>
                                  <input
                                    type="hidden"
                                    name="recurring_id"
                                    value={item.id}
                                  />
                                  <button
                                    type="submit"
                                    className="rounded-xl border border-amber-300 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-50"
                                  >
                                    בטל בקשה
                                  </button>
                                </form>
                              )}
                            </div>
                          )}
                        </div>
                        </div>
                      </div>

                      <div className="flex min-w-fit flex-col items-start gap-3 md:items-end">
                        <RecurringStatusToggle
                          recurringId={item.id}
                          isActive={item.is_active}
                          scheduledToResume={scheduledToResume}
                          activateRecurring={activateRecurring}
                          pauseCurrentMonthOnly={pauseCurrentMonthOnly}
                          pauseFromNextMonth={pauseFromNextMonth}
                        />

                        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-right ring-1 ring-slate-200">
                          <p className="text-xs font-medium text-slate-500">סכום</p>
                          <p className={`text-2xl font-bold ${amountStyles}`}>
                            {item.type === "income" ? "+" : "-"}
                            {formatCurrency(Number(item.amount), profile?.currency ?? "ILS")}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/recurring-transactions/${item.id}/edit`}
                            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
                          >
                            ערוך
                          </Link>

                          <form action={deleteRecurringTransaction}>
                            <input type="hidden" name="recurring_id" value={item.id} />
                            <ConfirmDeleteButton confirmMessage="האם אתה בטוח שברצונך למחוק את הפעולה הקבועה הזאת?" />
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
