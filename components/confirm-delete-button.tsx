"use client";

type ConfirmDeleteButtonProps = {
  label?: string;
  confirmMessage?: string;
  className?: string;
};

export default function ConfirmDeleteButton({
  label = "מחק",
  confirmMessage = "האם אתה בטוח שברצונך למחוק את הפריט?",
  className = "rounded-xl border border-red-300 px-4 py-2 text-red-600 hover:bg-red-50",
}: ConfirmDeleteButtonProps) {
  function handleClick(
    e: React.MouseEvent<HTMLButtonElement, MouseEvent>
  ) {
    const confirmed = window.confirm(confirmMessage);

    if (!confirmed) {
      e.preventDefault();
    }
  }

  return (
    <button type="submit" onClick={handleClick} className={className}>
      {label}
    </button>
  );
}