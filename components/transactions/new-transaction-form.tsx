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

type NewTransactionFormProps = {
  categories: Category[];
  today: string;
  createTransaction: (formData: FormData) => Promise<void>;
};

function buildInstallmentPreviewDate(baseDate: string, monthOffset: number) {
  const [yearText, monthText, dayText] = baseDate.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (!year || !month || !day) {
    return "";
  }

  const targetDate = new Date(year, month - 1 + monthOffset, 1);
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth() + 1;
  const lastDayOfMonth = new Date(targetYear, targetMonth, 0).getDate();
  const safeDay = Math.min(day, lastDayOfMonth);

  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(
    safeDay
  ).padStart(2, "0")}`;
}

function formatPreviewDate(date: string) {
  if (!date) {
    return "";
  }

  return new Intl.DateTimeFormat("he-IL", {
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

function formatPreviewAmount(amount: number) {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 2,
  }).format(amount);
}

const baseSteps = [
  {
    key: "type",
    title: "סוג פעולה",
    description: "בחר אם זו הוצאה או הכנסה.",
  },
  {
    key: "date",
    title: "תאריך",
    description: "מתי הפעולה התבצעה בפועל?",
  },
  {
    key: "details",
    title: "פירוט וקטגוריה",
    description: "תן שם ברור לפעולה ובחר לה קטגוריה מתאימה.",
  },
] as const;

const expenseOnlyStep = {
  key: "amount",
  title: "תשלומים וסכום",
  description: "בחר כמה תשלומים יהיו והזן את הסכום הכולל.",
} as const;

const incomeAmountStep = {
  key: "amount",
  title: "סכום",
  description: "הזן את סכום ההכנסה.",
} as const;

const summaryStep = {
  key: "summary",
  title: "סיכום",
  description: "בדוק את הפרטים לפני שמירת הפעולה.",
} as const;

export default function NewTransactionForm({
  categories,
  today,
  createTransaction,
}: NewTransactionFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [transactionDate, setTransactionDate] = useState(today);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categoryWasManuallyChanged, setCategoryWasManuallyChanged] = useState(false);
  const [installments, setInstallments] = useState(1);
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState(0);

  const filteredCategories = useMemo(() => {
    return getVisibleCategories(categories, type);
  }, [categories, type]);
  const suggestedCategory = useMemo(() => {
    return getSuggestedCategory(title, filteredCategories);
  }, [filteredCategories, title]);
  const steps = useMemo(() => {
    return [
      ...baseSteps,
      type === "expense" ? expenseOnlyStep : incomeAmountStep,
      summaryStep,
    ];
  }, [type]);
  const selectedCategoryId =
    categoryWasManuallyChanged || !suggestedCategory
      ? categoryId
      : suggestedCategory.category.id;

  const currentStep = steps[step];
  const progress = ((step + 1) / steps.length) * 100;
  const currentStepKey = currentStep.key;
  const numericAmount = Number(amount);
  const hasInstallmentPreview =
    type === "expense" &&
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    installments > 1;
  const monthlyInstallmentEstimate = hasInstallmentPreview
    ? numericAmount / installments
    : 0;
  const installmentStartDate = hasInstallmentPreview
    ? buildInstallmentPreviewDate(transactionDate, 0)
    : "";
  const installmentEndDate = hasInstallmentPreview
    ? buildInstallmentPreviewDate(transactionDate, installments - 1)
    : "";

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

  function isCurrentStepValid() {
    if (currentStepKey === "type") {
      return type === "expense" || type === "income";
    }

    if (step === 1) {
      return transactionDate.trim().length > 0;
    }

    if (step === 2) {
      return title.trim().length > 0 && selectedCategoryId.trim().length > 0;
    }

    if (currentStepKey === "amount") {
      return (
        Number(amount) > 0 &&
        (type === "income" ||
          (Number.isInteger(installments) && installments >= 1))
      );
    }

    if (currentStepKey === "summary") {
      return true;
    }

    return false;
  }

  function renderStep() {
    if (currentStepKey === "type") {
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
              setInstallments(1);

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

    if (currentStepKey === "date") {
      return (
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            תאריך
          </label>
          <input
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            type="date"
            className="w-full rounded-xl border border-slate-300 px-4 py-2"
            required
          />
        </div>
      );
    }

    if (currentStepKey === "details") {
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
              placeholder="למשל: רמי לוי / משכורת"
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

    if (currentStepKey === "amount") {
      return (
        <div className="space-y-4">
          {type === "expense" ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                תשלומים
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={installments}
                onChange={(e) =>
                  setInstallments(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-xl border border-slate-300 px-4 py-2"
                required
              />
              <p className="mt-1 text-sm text-slate-500">
                ברירת המחדל היא 1. אם תבחר יותר מתשלום אחד, המערכת תחלק את הסכום הכולל
                ותיצור אוטומטית פעולות לחודשים הבאים.
              </p>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {type === "income" ? "סכום הכנסה" : "סכום כולל"}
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

          {hasInstallmentPreview ? (
            <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-950">
              <p className="font-semibold">
                ההוצאה צפויה לרדת במשך {installments}{" "}
                {installments === 1 ? "חודש" : "חודשים"}
              </p>
              <p className="mt-1">
                בכל חודש ירד בערך {formatPreviewAmount(monthlyInstallmentEstimate)}.
              </p>
              {installmentStartDate && installmentEndDate ? (
                <p className="mt-1 text-blue-800">
                  החל מ-{formatPreviewDate(installmentStartDate)} ועד{" "}
                  {formatPreviewDate(installmentEndDate)}.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">סיכום לפני שמירה</p>
          <h3 className="mt-1 text-xl font-semibold text-slate-900">
            {title || "פעולה חדשה"}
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
              <span className="text-sm font-medium text-slate-500">תאריך</span>
              <span className="text-sm font-semibold text-slate-900">
                {transactionDate || "-"}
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

            {type === "expense" ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
                <span className="text-sm font-medium text-slate-500">תשלומים</span>
                <span className="text-sm font-semibold text-slate-900">
                  {installments}
                </span>
              </div>
            ) : null}

            {hasInstallmentPreview ? (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
                <span className="text-sm font-medium text-slate-500">
                  צפי ירידה
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {installments} {installments === 1 ? "חודש" : "חודשים"} ·{" "}
                  {formatPreviewAmount(monthlyInstallmentEstimate)} בחודש
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-900 px-4 py-4">
              <span className="text-sm font-medium text-slate-300">
                {type === "income" ? "סכום הכנסה" : "סכום כולל"}
              </span>
              <span className="text-xl font-bold text-white">
                {amount ? Number(amount).toLocaleString("he-IL") : "-"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          בדוק שהפירוט, הקטגוריה והסכום נכונים לפני הלחיצה על שמירה.
        </div>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      action={createTransaction}
      className="space-y-4"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="transaction_date" value={transactionDate} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="category_id" value={selectedCategoryId} />
      <input
        type="hidden"
        name="installments"
        value={String(type === "income" ? 1 : installments)}
      />
      <input type="hidden" name="amount" value={amount} />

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
            שמור פעולה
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
