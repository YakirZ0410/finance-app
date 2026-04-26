"use client";

import { useState } from "react";

type SelectAllTransactionsButtonProps = {
  formId: string;
  checkboxName?: string;
};

export default function SelectAllTransactionsButton({
  formId,
  checkboxName = "transaction_ids",
}: SelectAllTransactionsButtonProps) {
  const [allSelected, setAllSelected] = useState(false);

  function handleClick() {
    const checkboxes = document.querySelectorAll<HTMLInputElement>(
      `input[type="checkbox"][form="${formId}"][name="${checkboxName}"]`
    );
    const nextSelectedState = !allSelected;

    checkboxes.forEach((checkbox) => {
      checkbox.checked = nextSelectedState;
    });

    setAllSelected(nextSelectedState);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 transition hover:bg-white"
    >
      {allSelected ? "בטל סימון הכל" : "סמן הכל"}
    </button>
  );
}
