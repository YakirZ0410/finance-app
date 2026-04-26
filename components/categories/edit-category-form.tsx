"use client";

import { useActionState } from "react";

type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
  color: string;
};

type ActionState = {
  error: string;
};

type EditCategoryFormProps = {
  category: Category;
  updateCategory: (
    prevState: ActionState,
    formData: FormData
  ) => Promise<ActionState>;
};

const initialState: ActionState = {
  error: "",
};

export default function EditCategoryForm({
  category,
  updateCategory,
}: EditCategoryFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateCategory,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="category_id" value={category.id} />

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          שם הקטגוריה
        </label>
        <input
          name="name"
          type="text"
          defaultValue={category.name}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          סוג קטגוריה
        </label>
        <select
          name="type"
          defaultValue={category.type}
          className="w-full rounded-xl border border-slate-300 px-4 py-2"
          required
        >
          <option value="expense">הוצאה</option>
          <option value="income">הכנסה</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          צבע
        </label>
        <input
          name="color"
          type="color"
          defaultValue={category.color || "#64748b"}
          className="h-12 w-24 rounded-xl border border-slate-300 px-2 py-1"
        />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {isPending ? "שומר..." : "שמור שינויים"}
      </button>
    </form>
  );
}
