"use client";

type BudgetRowFormProps = {
  categoryId: string;
  month: number;
  year: number;
  currentAmount: number;
  saveBudget: (formData: FormData) => Promise<void>;
};

export default function BudgetRowForm({
  categoryId,
  month,
  year,
  currentAmount,
  saveBudget,
}: BudgetRowFormProps) {
  return (
    <form
      key={`${categoryId}-${month}-${year}-${currentAmount}`}
      action={saveBudget}
      className="flex flex-col gap-2 md:flex-row md:items-center"
    >
      <input type="hidden" name="category_id" value={categoryId} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="year" value={year} />

      <input
        name="amount"
        type="number"
        step="0.01"
        min="0"
        defaultValue={currentAmount > 0 ? String(currentAmount) : ""}
        placeholder="הגדר תקציב"
        className="w-full rounded-xl border border-slate-300 px-3 py-2 md:w-40"
      />

      <button
        type="submit"
        className="rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
      >
        שמור
      </button>
    </form>
  );
}
