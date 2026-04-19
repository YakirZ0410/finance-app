"use client";

type OverallBudgetFormProps = {
  month: number;
  year: number;
  currentAmount: number;
  hasExplicitBudgetForMonth: boolean;
  inheritedFromLabel?: string;
  saveOverallBudget: (formData: FormData) => Promise<void>;
  resetOverallBudget: (formData: FormData) => Promise<void>;
};

export default function OverallBudgetForm({
  month,
  year,
  currentAmount,
  hasExplicitBudgetForMonth,
  inheritedFromLabel,
  saveOverallBudget,
  resetOverallBudget,
}: OverallBudgetFormProps) {
  return (
    <div className="space-y-3">
      {inheritedFromLabel && (
        <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-slate-200">
          המסגרת לחודש זה נלקחה אוטומטית מ־{inheritedFromLabel}. כדי לשנות אותה,
          פשוט שמור סכום חדש עבור החודש הנוכחי.
        </div>
      )}

      <form
        key={`${month}-${year}-${currentAmount}`}
        action={saveOverallBudget}
        className="flex flex-col gap-3 md:flex-row md:items-center"
      >
        <input type="hidden" name="month" value={month} />
        <input type="hidden" name="year" value={year} />

        <input
          name="amount"
          type="number"
          step="0.01"
          min="0"
          defaultValue={currentAmount > 0 ? String(currentAmount) : ""}
          placeholder="למשל: 9000"
          className="w-full rounded-xl border border-slate-300 px-4 py-2 md:w-56"
        />

        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
        >
          שמור מסגרת חודשית
        </button>
      </form>

      {currentAmount > 0 && hasExplicitBudgetForMonth && (
        <form action={resetOverallBudget}>
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="year" value={year} />

          <button
            type="submit"
            className="rounded-xl border border-orange-300 px-4 py-2 text-orange-600 hover:bg-orange-50"
          >
            אפס מסגרת חודשית
          </button>
        </form>
      )}
    </div>
  );
}
