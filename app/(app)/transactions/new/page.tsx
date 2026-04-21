import Link from "next/link";
import { redirect } from "next/navigation";
import NewTransactionForm from "@/components/transactions/new-transaction-form";
import { ensureDefaultCategories } from "@/lib/default-categories";
import { createClient } from "@/lib/supabase/server";

function buildInstallmentDate(baseDate: string, monthOffset: number) {
  const [yearText, monthText, dayText] = baseDate.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  const targetDate = new Date(year, month - 1 + monthOffset, 1);
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth() + 1;
  const lastDayOfMonth = new Date(targetYear, targetMonth, 0).getDate();
  const safeDay = Math.min(day, lastDayOfMonth);

  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(
    safeDay
  ).padStart(2, "0")}`;
}

function splitInstallments(totalAmount: number, installments: number) {
  const totalAgorot = Math.round(totalAmount * 100);
  const baseAmount = Math.floor(totalAgorot / installments);
  const remainder = totalAgorot - baseAmount * installments;

  return Array.from({ length: installments }, (_, index) => {
    const currentAmount = baseAmount + (index < remainder ? 1 : 0);
    return currentAmount / 100;
  });
}

async function createTransaction(formData: FormData) {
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
  const installments = Number(formData.get("installments") || 1);
  const categoryId = String(formData.get("category_id") || "").trim();
  const transactionDate = String(formData.get("transaction_date") || "").trim();

  if (!title) {
    throw new Error("יש להזין פירוט.");
  }

  if (type !== "income" && type !== "expense") {
    throw new Error("סוג פעולה לא תקין.");
  }

  if (!amount || amount < 0) {
    throw new Error("סכום לא תקין.");
  }

  if (!Number.isInteger(installments) || installments < 1) {
    throw new Error("מספר התשלומים אינו תקין.");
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

  const installmentAmounts = splitInstallments(amount, installments);
  const transactionsToInsert = installmentAmounts.map((installmentAmount, index) => {
    const installmentNumber = index + 1;
    const installmentTitle =
      installments > 1 ? `${title} (${installmentNumber}/${installments})` : title;

    return {
      user_id: user.id,
      title: installmentTitle,
      type,
      amount: installmentAmount,
      category_id: categoryId,
      transaction_date: buildInstallmentDate(transactionDate, index),
    };
  });

  const { error } = await supabase.from("transactions").insert(transactionsToInsert);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/transactions?success=created");
}

export default async function NewTransactionPage() {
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
          <h1 className="text-3xl font-bold text-slate-900">הוספת פעולה</h1>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לדשבורד
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <NewTransactionForm
            categories={(categories ?? []) as {
              id: string;
              name: string;
              type: "income" | "expense";
            }[]}
            today={today}
            createTransaction={createTransaction}
          />
        </div>
      </div>
    </main>
  );
}
