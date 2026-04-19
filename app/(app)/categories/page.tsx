import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import ConfirmDeleteButton from "@/components/confirm-delete-button";
import FlashMessage from "@/components/flash-message";

type CategoriesPageProps = {
  searchParams: Promise<{
    type?: string;
    success?: string;
  }>;
};

async function deleteCategory(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const categoryId = String(formData.get("category_id") || "").trim();

  if (!categoryId) {
    throw new Error("לא התקבל מזהה קטגוריה.");
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) {
    throw new Error(error.message);
  }

  redirect("/categories");
}

function getTypeLabel(type: string) {
  if (type === "income") return "הכנסה";
  if (type === "expense") return "הוצאה";
  return "לא ידוע";
}

export default async function CategoriesPage({
  searchParams,
}: CategoriesPageProps) {
  const params = await searchParams;
  const selectedType = params?.type ?? "all";
  const successMessageMap: Record<string, string> = {
  created: "הקטגוריה נוספה בהצלחה.",
  updated: "הקטגוריה עודכנה בהצלחה.",
  deleted: "הקטגוריה נמחקה בהצלחה.",
};

const successMessage = params?.success
  ? successMessageMap[params.success] ?? ""
  : "";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let query = supabase
    .from("categories")
    .select("id, name, type, color, created_at")
    .eq("user_id", user.id)
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (selectedType === "income") {
    query = query.eq("type", "income");
  } else if (selectedType === "expense") {
    query = query.eq("type", "expense");
  }

  const { data: categories, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  function buildFilterLink(type: string) {
    return `/categories?type=${type}`;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">ניהול קטגוריות</h2>
            {successMessage && <FlashMessage message={successMessage} />}
            <p className="text-slate-600">
              כאן תוכל ליצור, לערוך ולמחוק קטגוריות
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/categories/new"
              className="rounded-xl bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
            >
              הוסף קטגוריה
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap gap-3">
            <Link
              href={buildFilterLink("all")}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "all"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הכל
            </Link>

            <Link
              href={buildFilterLink("expense")}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "expense"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הוצאות
            </Link>

            <Link
              href={buildFilterLink("income")}
              className={`rounded-xl px-4 py-2 border ${
                selectedType === "income"
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-300 text-slate-900 hover:bg-slate-50"
              }`}
            >
              הכנסות
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white shadow-sm overflow-hidden">
          {!categories || categories.length === 0 ? (
            <div className="p-6">
              <p className="text-slate-500">לא נמצאו קטגוריות.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-2">
                    <p className="text-lg font-semibold text-slate-900">
                      {category.name}
                    </p>

                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <span>{getTypeLabel(category.type)}</span>
                      <span
                        className="inline-block h-4 w-4 rounded-full border border-slate-300"
                        style={{ backgroundColor: category.color || "#64748b" }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Link
                      href={`/categories/${category.id}/edit`}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
                    >
                      ערוך
                    </Link>

                    <form action={deleteCategory}>
                      <input
                        type="hidden"
                        name="category_id"
                        value={category.id}
                      />
                      <ConfirmDeleteButton confirmMessage="האם אתה בטוח שברצונך למחוק את הקטגוריה הזאת?" />
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}