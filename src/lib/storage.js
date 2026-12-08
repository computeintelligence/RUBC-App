/**
 * File storage on Supabase, split by the app's categories:
 *   library      — book covers and book files (public)
 *   media        — sermon videos and thumbnails (public)
 *   avatars      — member photos (private)
 *   notes-audio  — voice notes (private)
 * Paths are always `<user id>/<timestamp>-<name>`, which the storage policies
 * use to keep private files to their owner.
 */

const PUBLIC_BY_TYPE = (type = "") => (type.startsWith("video/") ? "media" : "library");
const PRIVATE_BY_TYPE = (type = "") => (type.startsWith("audio/") ? "notes-audio" : "avatars");

export async function uploadFile(supabase, file, visibility = "public") {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) throw new Error("Sign in to upload files.");

  const bucket = visibility === "private" ? PRIVATE_BY_TYPE(file.type) : PUBLIC_BY_TYPE(file.type);
  const safeName = String(file.name || "file").replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${auth.user.id}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw error;

  if (visibility === "private") return { file_uri: `${bucket}/${path}` };
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { file_url: data.publicUrl };
}

export async function signedUrl(supabase, fileUri, expiresIn = 3600) {
  if (!fileUri) throw new Error("No file to sign.");
  if (/^https?:\/\//.test(fileUri)) return { signed_url: fileUri };

  const [bucket, ...rest] = String(fileUri).split("/");
  if (!bucket || rest.length === 0) throw new Error("Unknown file reference.");

  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(rest.join("/"), expiresIn);
  if (error) throw error;
  return { signed_url: data.signedUrl };
}
