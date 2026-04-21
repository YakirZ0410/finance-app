"use client";

import type { FormEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { getSuggestedCategory } from "@/lib/category-suggestions";
import { getVisibleCategories } from "@/lib/default-categories";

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

const steps = [
  {
    title: "סוג פעולה",
    description: "בחר אם זו הוצאה או הכנסה קבועה.",
  },
  {
    title: "תאריך התחלה",
    description: "מתי הפעולה הקבועה מתחילה?",
  },
  {
    title: "פירוט וקטגוריה",
    description: "תן שם ברור לפעולה ובחר לה קטגוריה מתאימה.",
  },
  {
    title: "תדירות וסכום",
    description: "בחר כל כמה זמן הפעולה מתבצעת ומה הסכום שלה.",
  },
  {
    title: "תאריך סיום",
    description: "אפשר להשאיר ריק אם הפעולה נמשכת בלי סוף מוגדר.",
  },
  {
    title: "סיכום",
    description: "בדוק את הפרטים לפני שמירת הפעולה הקבועה.",
  },
] as const;

export default function NewRecurringTransactionForm({
  categories,
  today,
  createRecurringTransaction,
}: NewRecurringTransactionFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [startDate, setStartDate] = useState(today);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categoryWasManuallyChanged, setCategoryWasManuallyChanged] = useState(false);
  const [frequency, setFrequency] = useState<"monthly" | "yearly">("monthly");
  const [amount, setAmount] = useState("");
  const [endDate, setEndDate] = useState("");
  const [fillMissingPeriods, setFillMissingPeriods] = useState(false);
  const [step, setStep] = useState(0);

  const filteredCategories = useMemo(() => {
    return getVisibleCategories(categories, type);
  }, [categories, type]);
  const suggestedCategory = useMemo(() => {
    return getSuggestedCategory(title, filteredCategories);
  }, [filteredCategories, title]);
  const selectedCategoryId =
    categoryWasManuallyChanged || !suggestedCategory
      ? categoryId
      : suggestedCategory.category.id;

  const currentStep = steps[step];
  const progress = ((step + 1) / steps.length) * 100;

  function goToNextStep() {
    if (step < steps.length - 1) {
      setStep((currentStepIndex) => currentStepIndex + 1);
    }
  }

  function goToPreviousStep() {
    if (step > 0) {
      setStep((currentStepIndex) => currentStepIndex - 1);
    }
  }

  function isCurrentStepValid() {
    if (step === 0) {
      return type === "expense" || type === "income";
    }

    if (step === 1) {
      return startDate.trim().length > 0;
    }

    if (step === 2) {
      return title.trim().length > 0 && selectedCategoryId.trim().length > 0;
    }

    if (step === 3) {
      return (
        (frequency === "monthly" || frequency === "yearly") &&
        Number(amount) > 0
      );
    }

    if (step === 4) {
      return true;
    }

    if (step === 5) {
      return true;
    }

    return false;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (step !== steps.length - 1 || !isCurrentStepValid()) {
      event.preventDefault();
    }
  }

  function handleSaveClick() {
    if (step === steps.length - 1 && isCurrentStepValid()) {
      formRef.current?.requestSubmit();
    }
  }

  function renderStep() {
    if (step === 0) {
      return (
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            סוג פעולה
          </label>
          <select
            value={type}
            onChange={(e) => {
              const nextType = e.target.value as "expense" | "income";
              const selectedCategory = categories.find(
                (category) => category.id === categoryId
              );

              setType(nextType);
              setCategoryWasManuallyChanged(false);
              setCategoryId("");

              if (selectedCategory && selectedCategory.type !== nextType) {
                setCategoryId("");
              }
            }}
            className="w-full rounded-xl border border-slate-300 px-4 py-2"
            required
          >
            <option value="expense">הוצאה</option>
            <option value="income">הכנסה</option>
          </select>
        </div>
      );
    }

    if (step === 1) {
      return (
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            תאריך התחלה
          </label>
          <input
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            type="date"
            className="w-full rounded-xl border border-slate-300 px-4 py-2"
            required
          />
        </div>
      );
    }

    if (step === 2) {
      return (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              פירוט
            </label>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setCategoryWasManuallyChanged(false);
                setCategoryId("");
              }}
              type="text"
              placeholder="למשל: שכירות / משכורת"
              className="w-full rounded-xl border border-slate-300 px-4 py-2"
              required
            />
          </div>

          {suggestedCategory ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">
                    הצעה אוטומטית: {suggestedCategory.category.name}
                  </p>
                  <p className="mt-1 text-emerald-800">{suggestedCategory.reason}</p>
                </div>
                {selectedCategoryId !== suggestedCategory.category.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryId(suggestedCategory.category.id);
                      setCategoryWasManuallyChanged(false);
                    }}
                    className="shrink-0 rounded-xl border border-emerald-200 bg-white px-3 py-2 font-medium text-emerald-900 transition hover:bg-emerald-100"
                  >
                    השתמש בהצעה
                  </button>
                ) : (
                  <span className="shrink-0 rounded-xl bg-emerald-100 px-3 py-2 font-medium text-emerald-900">
                    נבחר אוטומטית
                  </span>
                )}
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              קטגוריה
            </label>
            <select
              value={selectedCategoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setCategoryWasManuallyChanged(true);
              }}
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
        </div>
      );
    }

    if (step === 3) {
      return (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              תדירות
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as "monthly" | "yearly")}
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
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              type="number"
              step="0.01"
              min="0"
              className="w-full rounded-xl border border-slate-300 px-4 py-2"
              required
            />
          </div>
        </div>
      );
    }

    if (step === 4) {
      return (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              תאריך סיום
            </label>
            <input
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              type="date"
              className="w-full rounded-xl border border-slate-300 px-4 py-2"
            />
            <p className="mt-1 text-sm text-slate-500">
              לא חובה. אם לא תזין תאריך סיום, הפעולה תמשיך אוטומטית גם בחודשים
              הבאים.
            </p>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-300 px-4 py-3">
            <input
              type="checkbox"
              checked={fillMissingPeriods}
              onChange={(e) => setFillMissingPeriods(e.target.checked)}
              className="mt-1 h-4 w-4"
            />
            <span className="text-sm text-slate-800">
              מלא אוטומטית גם את כל החודשים הרלוונטיים מתאריך ההתחלה שנבחר ועד
              החודש הנוכחי
            </span>
          </label>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">סיכום לפני שמירה</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            {title || "פעולה קבועה חדשה"}
          </h3>

          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">סוג פעולה</span>
              <span
                className={`rounded-full px-3 py-1 text-sm font-medium ${
                  type === "income"
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {type === "income" ? "הכנסה" : "הוצאה"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">תאריך התחלה</span>
              <span className="text-sm font-semibold text-slate-900">
                {startDate || "-"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">פירוט</span>
              <span className="text-sm font-semibold text-slate-900">
                {title || "-"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">קטגוריה</span>
              <span className="text-sm font-semibold text-slate-900">
                {filteredCategories.find((category) => category.id === selectedCategoryId)?.name ??
                  "-"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">תדירות</span>
              <span className="text-sm font-semibold text-slate-900">
                {frequency === "monthly" ? "חודשי" : "שנתי"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">תאריך סיום</span>
              <span className="text-sm font-semibold text-slate-900">
                {endDate || "ללא תאריך סיום"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-500">מילוי חודשים קודמים</span>
              <span className="text-sm font-semibold text-slate-900">
                {fillMissingPeriods ? "כן" : "לא"}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-900 px-4 py-4">
              <span className="text-sm font-medium text-slate-300">סכום</span>
              <span className="text-xl font-bold text-white">
                {amount ? Number(amount).toLocaleString("he-IL") : "-"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          בדוק שהתדירות, הקטגוריה והסכום נכונים לפני הלחיצה על שמירה.
        </div>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      action={createRecurringTransaction}
      className="space-y-4"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="start_date" value={startDate} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="category_id" value={selectedCategoryId} />
      <input type="hidden" name="frequency" value={frequency} />
      <input type="hidden" name="amount" value={amount} />
      <input type="hidden" name="end_date" value={endDate} />
      <input
        type="hidden"
        name="fill_missing_periods"
        value={fillMissingPeriods ? "true" : "false"}
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            שלב {step + 1} מתוך {steps.length}
          </span>
          <span>{currentStep.title}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-slate-900 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-lg font-semibold text-slate-900">{currentStep.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{currentStep.description}</p>

        <div className="mt-5">{renderStep()}</div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={goToPreviousStep}
          disabled={step === 0}
          className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          הקודם
        </button>

        {step === steps.length - 1 ? (
          <button
            type="button"
            onClick={handleSaveClick}
            className="rounded-xl bg-slate-900 px-4 py-2 text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!isCurrentStepValid()}
          >
            שמור פעולה קבועה
          </button>
        ) : (
          <button
            type="button"
            onClick={goToNextStep}
            className="rounded-xl bg-slate-900 px-4 py-2 text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!isCurrentStepValid()}
          >
            הבא
          </button>
        )}
      </div>
    </form>
  );
}
