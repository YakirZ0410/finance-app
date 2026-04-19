"use client";

import { useMemo, useState } from "react";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type NewTransactionFormProps = {
  categories: Category[];
  today: string;
  createTransaction: (formData: FormData) => Promise<void>;
};

export default function NewTransactionForm({
  categories,
  today,
  createTransaction,
}: NewTransactionFormProps) {
  const [type, setType] = useState<"expense" | "income">("expense");
  const [installments, setInstallments] = useState(1);

  const filteredCategories = useMemo(() => {
    return categories.filter((category) => category.type === type);
  }, [categories, type]);

  return (
    <form action={createTransaction} className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          סוג פעולה
        </label>
        <select
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as "expense" | "income")}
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
          defaultValue={today}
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
          פירוט
        </label>
        <input
          name="title"
          type="text"
          placeholder="למשל: רמי לוי / משכורת"
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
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
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          תשלומים
        </label>
        <input
          name="installments"
          type="number"
          min="1"
          step="1"
          value={installments}
          onChange={(e) => setInstallments(Math.max(1, Number(e.target.value) || 1))}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
        <p className="mt-1 text-sm text-slate-500">
          ברירת המחדל היא 1. אם תבחר יותר מתשלום אחד, המערכת תחלק את הסכום הכולל
          ותיצור אוטומטית פעולות לחודשים הבאים.
        </p>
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
