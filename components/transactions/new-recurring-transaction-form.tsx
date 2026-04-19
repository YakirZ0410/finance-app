"use client";

import { useMemo, useState } from "react";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

type NewRecurringTransactionFormProps = {
  categories: Category[];
  today: string;
  createRecurringTransaction: (formData: FormData) => Promise<void>;
};

export default function NewRecurringTransactionForm({
  categories,
  today,
  createRecurringTransaction,
}: NewRecurringTransactionFormProps) {
  const [type, setType] = useState<"expense" | "income">("expense");

  const filteredCategories = useMemo(() => {
    return categories.filter((category) => category.type === type);
  }, [categories, type]);

  return (
    <form action={createRecurringTransaction} className="space-y-4">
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
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
        />
        <p className="mt-1 text-sm text-slate-500">
          לא חובה. אם לא תזין תאריך סיום, הפעולה תמשיך אוטומטית גם בחודשים הבאים.
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-slate-300 px-4 py-3">
        <input
          name="fill_missing_periods"
          type="checkbox"
          value="true"
          className="mt-1 h-4 w-4"
        />
        <span className="text-sm text-slate-800">
          מלא אוטומטית גם את כל החודשים הרלוונטיים מתאריך ההתחלה שנבחר ועד החודש הנוכחי
        </span>
      </label>

      <button
        type="submit"
        className="w-full rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
      >
        שמור פעולה קבועה
      </button>
    </form>
  );
}
