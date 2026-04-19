import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import EditCategoryForm from "@/components/categories/edit-category-form";

type ActionState = {
  error: string;
};

type EditCategoryPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function updateCategory(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const categoryId = String(formData.get("category_id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const color = String(formData.get("color") || "").trim();

  if (!categoryId) {
    return { error: "מזהה קטגוריה חסר." };
  }

  if (!name) {
    return { error: "יש להזין שם קטגוריה." };
  }

  if (type !== "income" && type !== "expense") {
    return { error: "סוג קטגוריה לא תקין." };
  }

  const { error } = await supabase
    .from("categories")
    .update({
      name,
      type,
      color: color || null,
    })
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { error: "כבר קיימת קטגוריה עם אותו שם ואותו סוג." };
    }

    return { error: error.message };
  }

  redirect("/categories?success=updated");
}

export default async function EditCategoryPage({
  params,
}: EditCategoryPageProps) {
  const { id } = await params;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: category, error } = await supabase
    .from("categories")
    .select("id, name, type, color")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !category) {
    throw new Error("הקטגוריה לא נמצאה.");
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900">עריכת קטגוריה</h1>
          <Link
            href="/categories"
            className="rounded-xl border border-slate-300 px-4 py-2 text-slate-900 hover:bg-slate-50"
          >
            חזרה לקטגוריות
          </Link>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <EditCategoryForm
            category={{
              id: category.id,
              name: category.name,
              type: category.type as "income" | "expense",
              color: category.color ?? "#64748b",
            }}
            updateCategory={updateCategory}
          />
        </div>
      </div>
    </main>
  );
}