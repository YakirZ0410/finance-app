"use client";

import { useMemo, useState } from "react";
import { getVisibleCategories } from "@/lib/default-categories";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type RecurringTransaction = {
  id: string;
  title: string;
  type: "income" | "expense";
  amount: number;
  category_id: string;
  frequency: "monthly" | "yearly";
  day_of_month: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
};

type EditRecurringTransactionFormProps = {
  recurringTransaction: RecurringTransaction;
  categories: Category[];
  updateRecurringTransaction: (formData: FormData) => Promise<void>;
};

export default function EditRecurringTransactionForm({
  recurringTransaction,
  categories,
  updateRecurringTransaction,
}: EditRecurringTransactionFormProps) {
  const [type, setType] = useState<"expense" | "income">(
    recurringTransaction.type
  );

  const filteredCategories = useMemo(() => {
    return getVisibleCategories(categories, type, recurringTransaction.category_id);
  }, [categories, recurringTransaction.category_id, type]);

  return (
    <form action={updateRecurringTransaction} className="space-y-4">
      <input
        type="hidden"
        name="recurring_transaction_id"
        value={recurringTransaction.id}
      />
      <input
        type="hidden"
        name="is_active"
        value={recurringTransaction.is_active ? "on" : "off"}
      />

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
          תאריך התחלה
        </label>
        <input
          name="start_date"
          type="date"
          defaultValue={recurringTransaction.start_date}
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
          defaultValue={recurringTransaction.category_id}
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
          defaultValue={recurringTransaction.title}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          placeholder="למשל: שכירות / משכורת"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          תדירות
        </label>
        <select
          name="frequency"
          defaultValue={recurringTransaction.frequency}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        >
          <option value="monthly">חודשי</option>
          <option value="yearly">שנתי</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          סכום
        </label>
        <input
          name="amount"
          type="number"
          step="0.01"
          min="0"
          defaultValue={recurringTransaction.amount}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          תאריך סיום
        </label>
        <input
          name="end_date"
          type="date"
          defaultValue={recurringTransaction.end_date || ""}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
        />
        <p className="mt-1 text-sm text-slate-500">
          לא חובה. אם לא תזין תאריך סיום, הפעולה תמשיך אוטומטית גם בחודשים הבאים.
        </p>
      </div>

      <button
        type="submit"
        className="w-full rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
      >
        שמור פעולה קבועה
      </button>
    </form>
  );
}
