"use client";

import { useMemo, useState } from "react";
import { getVisibleCategories } from "@/lib/default-categories";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type Transaction = {
  id: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  transaction_date: string;
  category_id: string;
};

type EditTransactionFormProps = {
  transaction: Transaction;
  categories: Category[];
  updateTransaction: (formData: FormData) => Promise<void>;
};

export default function EditTransactionForm({
  transaction,
  categories,
  updateTransaction,
}: EditTransactionFormProps) {
  const [type, setType] = useState<"income" | "expense">(transaction.type);

  const filteredCategories = useMemo(() => {
    return getVisibleCategories(categories, type, transaction.category_id);
  }, [categories, transaction.category_id, type]);

  return (
    <form action={updateTransaction} className="space-y-4">
      <input type="hidden" name="transaction_id" value={transaction.id} />

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          סוג פעולה
        </label>
        <select
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as "income" | "expense")}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        >
          <option value="expense">הוצאה</option>
          <option value="income">הכנסה</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          תאריך
        </label>
        <input
          name="transaction_date"
          type="date"
          defaultValue={transaction.transaction_date}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          פירוט
        </label>
        <input
          name="title"
          type="text"
          placeholder="למשל: רמי לוי / משכורת"
          defaultValue={transaction.title}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          קטגוריה
        </label>
        <select
          name="category_id"
          defaultValue={transaction.category_id}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        >
          <option value="">בחר קטגוריה</option>
          {filteredCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          סכום כולל
        </label>
        <input
          name="amount"
          type="number"
          step="0.01"
          min="0"
          defaultValue={transaction.amount}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
      >
        שמור פעולה
      </button>
    </form>
  );
}
