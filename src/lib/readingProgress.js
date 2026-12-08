/**
 * Reading progress and bookmarks, stored per member in Supabase
 * (public.book_reading_progress). Row Level Security keeps every row to its owner,
 * and each row joins the catalogue row it belongs to.
 */

export async function currentUserId(supabase) {
  const { data } = await supabase.auth.getUser();
  return data?.user?.id || null;
}

export async function listReadingProgress(supabase) {
  const { data, error } = await supabase
    .from("book_reading_progress")
    .select("*, book:ccel_library_books(*)")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getReadingProgress(supabase, bookId) {
  const userId = await currentUserId(supabase);
  if (!userId) return null;
  const { data, error } = await supabase
    .from("book_reading_progress")
    .select("*, book:ccel_library_books(*)")
    .eq("user_id", userId)
    .eq("book_id", bookId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveReadingProgress(supabase, bookId, patch = {}) {
  const userId = await currentUserId(supabase);
  if (!userId) throw new Error("Sign in to save your reading.");

  const row = {
    user_id: userId,
    book_id: bookId,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("book_reading_progress")
    .upsert(row, { onConflict: "user_id,book_id" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Flip the saved state of a book, creating its progress row when it has none. */
export async function toggleBookmark(supabase, bookId, current) {
  const next = !current;
  await saveReadingProgress(supabase, bookId, { is_bookmarked: next });
  return next;
}
