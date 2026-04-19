"use client";

import { useState } from "react";

type RecurringStatusToggleProps = {
  recurringId: string;
  isActive: boolean;
  scheduledToResume: boolean;
  activateRecurring: (formData: FormData) => Promise<void>;
  pauseCurrentMonthOnly: (formData: FormData) => Promise<void>;
  pauseFromNextMonth: (formData: FormData) => Promise<void>;
};

export default function RecurringStatusToggle({
  recurringId,
  isActive,
  scheduledToResume,
  activateRecurring,
  pauseCurrentMonthOnly,
  pauseFromNextMonth,
}: RecurringStatusToggleProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!isActive) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          className="inline-flex items-center gap-3 rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-slate-200"
          aria-pressed="false"
        >
          <span className="h-5 w-9 rounded-full bg-slate-300 p-0.5">
            <span className="block h-4 w-4 rounded-full bg-white" />
          </span>
          <span>לא פעיל</span>
        </button>

        {isOpen && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-right shadow-sm">
            <p className="text-sm text-slate-700">
              {scheduledToResume
                ? "הפעולה מתוכננת לחזור אוטומטית. אפשר גם להפעיל אותה עכשיו."
                : "רוצה להחזיר את הפעולה למצב פעיל?"}
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              <form action={activateRecurring}>
                <input type="hidden" name="recurring_id" value={recurringId} />
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-white hover:bg-slate-800"
                >
                  הפעל עכשיו
                </button>
              </form>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl border border-transparent px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"
              >
                סגור
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="inline-flex items-center gap-3 rounded-full bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200"
        aria-pressed="true"
      >
        <span className="flex h-5 w-9 items-center rounded-full bg-emerald-500 p-0.5">
          <span className="mr-auto block h-4 w-4 rounded-full bg-white" />
        </span>
        <span>פעיל</span>
      </button>

      {isOpen && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 text-right shadow-sm">
          <p className="text-sm text-slate-700">איך לבטל את הפעולה הקבועה?</p>

          <div className="mt-3 flex flex-wrap gap-2">
            <form action={pauseCurrentMonthOnly}>
              <input type="hidden" name="recurring_id" value={recurringId} />
              <button
                type="submit"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 hover:bg-slate-50"
              >
                בטל רק לחודש הנוכחי
              </button>
            </form>

            <form action={pauseFromNextMonth}>
              <input type="hidden" name="recurring_id" value={recurringId} />
              <button
                type="submit"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 hover:bg-slate-50"
              >
                בטל מהחודש הבא והלאה
              </button>
            </form>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-xl border border-transparent px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"
            >
              סגור
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
