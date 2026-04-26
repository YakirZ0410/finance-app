import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import EditRecurringTransactionForm from "@/components/transactions/edit-recurring-transaction-form";
import { ensureDefaultCategories } from "@/lib/default-categories";
import { generateRecurringTransactionsForUpcomingMonths } from "@/lib/recurring-transactions";

type EditRecurringTransactionPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function updateRecurringTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const recurringTransactionId = String(
    formData.get("recurring_transaction_id") || ""
  ).trim();
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const amount = Number(formData.get("amount") || 0);
  const categoryId = String(formData.get("category_id") || "").trim();
  const frequency = String(formData.get("frequency") || "").trim();
  const startDate = String(formData.get("start_date") || "").trim();
  const endDate = String(formData.get("end_date") || "").trim();
  const isActive = formData.get("is_active") === "on";

  if (!recurringTransactionId) {
    throw new Error("מזהה פעולה קבועה חסר.");
  }

  if (!title) {
    throw new Error("יש להזין פירוט.");
  }

  if (type !== "income" && type !== "expense") {
    throw new Error("סוג פעולה לא תקין.");
  }

  if (!amount || amount < 0) {
    throw new Error("סכום לא תקין.");
  }

  if (frequency !== "monthly" && frequency !== "yearly") {
    throw new Error("תדירות לא תקינה.");
  }

  if (!startDate) {
    throw new Error("יש להזין תאריך התחלה.");
  }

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

  const { error } = await supabase
    .from("recurring_transactions")
    .update({
      title,
      type,
      amount,
      category_id: categoryId,
      frequency,
      day_of_month: dayOfMonth,
      start_date: startDate,
      end_date: endDate || null,
      is_active: isActive,
    })
    .eq("id", recurringTransactionId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  const now = new Date();
  const currentMonthStart = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}-01`;

  const { error: deleteFutureGeneratedTransactionsError } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", user.id)
    .eq("source_recurring_id", recurringTransactionId)
    .gte("transaction_date", currentMonthStart);

  if (deleteFutureGeneratedTransactionsError) {
    throw new Error(deleteFutureGeneratedTransactionsError.message);
  }

  await generateRecurringTransactionsForUpcomingMonths(supabase, user.id);

  redirect("/recurring-transactions?success=updated");
}

export default async function EditRecurringTransactionPage({
  params,
}: EditRecurringTransactionPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  await ensureDefaultCategories(supabase, user.id);

  const { data: recurringTransaction, error: recurringTransactionError } =
    await supabase
      .from("recurring_transactions")
      .select(
        "id, title, type, amount, category_id, frequency, day_of_month, start_date, end_date, is_active"
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

  if (recurringTransactionError || !recurringTransaction) {
    throw new Error("הפעולה הקבועה לא נמצאה.");
  }

  const { data: categories, error: categoriesError } = await supabase
    .from("categories")
    .select("id, name, type")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (categoriesError) {
    throw new Error(categoriesError.message);
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">
            עריכת פעולה קבועה
          </h1>
          <Link
            href="/recurring-transactions"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לפעולות קבועות
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <EditRecurringTransactionForm
            recurringTransaction={{
              id: recurringTransaction.id,
              title: recurringTransaction.title,
              type: recurringTransaction.type as "income" | "expense",
              amount: Number(recurringTransaction.amount),
              category_id: recurringTransaction.category_id ?? "",
              frequency: recurringTransaction.frequency as "monthly" | "yearly",
              day_of_month: recurringTransaction.day_of_month,
              start_date: recurringTransaction.start_date,
              end_date: recurringTransaction.end_date ?? "",
              is_active: recurringTransaction.is_active,
            }}
            categories={(categories ?? []) as {
              id: string;
              name: string;
              type: "income" | "expense";
            }[]}
            updateRecurringTransaction={updateRecurringTransaction}
          />
        </div>
      </div>
    </main>
  );
}
