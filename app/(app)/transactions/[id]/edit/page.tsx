import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import EditTransactionForm from "@/components/transactions/edit-transaction-form";

type EditTransactionPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function updateTransaction(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const transactionId = String(formData.get("transaction_id") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const amount = Number(formData.get("amount") || 0);
  const categoryId = String(formData.get("category_id") || "").trim();
  const transactionDate = String(formData.get("transaction_date") || "").trim();

  if (!transactionId) {
    throw new Error("מזהה פעולה חסר.");
  }

  if (!title) {
    throw new Error("יש להזין כותרת.");
  }

  if (type !== "income" && type !== "expense") {
    throw new Error("סוג פעולה לא תקין.");
  }

  if (!amount || amount < 0) {
    throw new Error("סכום לא תקין.");
  }

  if (!transactionDate) {
    throw new Error("יש להזין תאריך.");
  }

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
    .from("transactions")
    .update({
      title,
      type,
      amount,
      category_id: categoryId,
      transaction_date: transactionDate,
    })
    .eq("id", transactionId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/transactions");
}

export default async function EditTransactionPage({
  params,
}: EditTransactionPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("id, title, type, amount, transaction_date, category_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (transactionError || !transaction) {
    throw new Error("הפעולה לא נמצאה.");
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
          <h1 className="text-3xl font-bold text-slate-900">עריכת פעולה</h1>
          <Link
            href="/transactions"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לתנועות
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <EditTransactionForm
            transaction={{
              id: transaction.id,
              title: transaction.title ?? "",
              type: transaction.type as "income" | "expense",
              amount: Number(transaction.amount),
              transaction_date: transaction.transaction_date,
              category_id: transaction.category_id ?? "",
            }}
            categories={(categories ?? []) as {
              id: string;
              name: string;
              type: "income" | "expense";
            }[]}
            updateTransaction={updateTransaction}
          />
        </div>
      </div>
    </main>
  );
}