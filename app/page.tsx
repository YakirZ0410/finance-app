import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-10 shadow-md text-center">
        <h1 className="text-3xl font-bold text-slate-900 mb-4">
          מערכת לניהול התנהלות כלכלית
        </h1>

        <p className="text-slate-600 text-lg mb-8">
          נהל הכנסות, הוצאות ופעולות קבועות במקום אחד.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/login"
            className="rounded-xl bg-slate-900 px-6 py-3 text-white hover:bg-slate-800"
          >
            התחברות
          </Link>

          <Link
            href="/signup"
            className="rounded-xl border border-slate-300 px-6 py-3 text-slate-900 hover:bg-slate-50"
          >
            הרשמה
          </Link>
        </div>
      </div>
    </main>
  );
}