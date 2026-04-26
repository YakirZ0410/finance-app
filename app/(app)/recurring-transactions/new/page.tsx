import Link from "next/link";
import { redirect } from "next/navigation";
import NewRecurringTransactionForm from "@/components/transactions/new-recurring-transaction-form";
import { ensureDefaultCategories } from "@/lib/default-categories";
import {
  backfillRecurringTransactionsFromStartDate,
  generateRecurringTransactionsForUpcomingMonths,
} from "@/lib/recurring-transactions";
import { createClient } from "@/lib/supabase/server";

async function createRecurringTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const amount = Number(formData.get("amount") || 0);
  const categoryId = String(formData.get("category_id") || "").trim();
  const frequency = String(formData.get("frequency") || "").trim();
  const startDate = String(formData.get("start_date") || "").trim();
  const endDate = String(formData.get("end_date") || "").trim();
  const fillMissingPeriods = formData.get("fill_missing_periods") === "true";

  if (!title) throw new Error("יש להזין פירוט.");
  if (type !== "income" && type !== "expense") throw new Error("סוג פעולה לא תקין.");
  if (!amount || amount < 0) throw new Error("סכום לא תקין.");
  if (frequency !== "monthly" && frequency !== "yearly") throw new Error("תדירות לא תקינה.");
  if (!startDate) throw new Error("יש להזין תאריך התחלה.");

  const parsedStartDate = new Date(startDate);

  if (Number.isNaN(parsedStartDate.getTime())) {
    throw new Error("תאריך התחלה לא תקין.");
  }

  if (endDate) {
    const parsedEndDate = new Date(endDate);

    if (Number.isNaN(parsedEndDate.getTime())) {
      throw new Error("תאריך סיום לא תקין.");
    }

    if (endDate < startDate) {
      throw new Error("תאריך הסיום חייב להיות שווה או מאוחר מתאריך ההתחלה.");
    }
  }

  const dayOfMonth = parsedStartDate.getDate();

  const { data: selectedCategory, error: categoryError } = await supabase
    .from("categories")
    .select("id, type, user_id")
    .eq("id", categoryId)
    .eq("user_id", user.id)
    .single();

  if (categoryError || !selectedCategory) {
    throw new Error("הקטגוריה שנבחרה לא קיימת.");
  }

  if (selectedCategory.type !== type) {
    throw new Error("הקטגוריה לא תואמת לסוג הפעולה.");
  }

  const { data: insertedRecurringTransaction, error } = await supabase
    .from("recurring_transactions")
    .insert({
      user_id: user.id,
      title,
      type,
      amount,
      category_id: categoryId,
      frequency,
      day_of_month: dayOfMonth,
      start_date: startDate,
      end_date: endDate || null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !insertedRecurringTransaction) {
    throw new Error(error?.message ?? "הפעולה הקבועה לא נשמרה.");
  }

  if (fillMissingPeriods) {
    await backfillRecurringTransactionsFromStartDate(
      supabase,
      user.id,
      insertedRecurringTransaction.id
    );
  }

  await generateRecurringTransactionsForUpcomingMonths(supabase, user.id);

  redirect("/recurring-transactions?success=created");
}

export default async function NewRecurringTransactionPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await ensureDefaultCategories(supabase, user.id);

  const { data: categories, error } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  const today = new Date().toISOString().split("T")[0];

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">הוספת פעולה קבועה</h1>
          <Link
            href="/recurring-transactions"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לפעולות קבועות
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <NewRecurringTransactionForm
            categories={(categories ?? []) as {
              id: string;
              name: string;
              type: "income" | "expense";
            }[]}
            today={today}
            createRecurringTransaction={createRecurringTransaction}
          />
        </div>
      </div>
    </main>
  );
}
