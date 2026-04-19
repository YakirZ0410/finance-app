type FlashMessageProps = {
  type?: "success" | "error";
  message: string;
};

export default function FlashMessage({
  type = "success",
  message,
}: FlashMessageProps) {
  const styles =
    type === "success"
      ? "border-green-200 bg-green-50 text-green-800"
      : "border-red-200 bg-red-50 text-red-800";

  return (
    <div className={`rounded-2xl border px-4 py-3 ${styles}`}>
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}