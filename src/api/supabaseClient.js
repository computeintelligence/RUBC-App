import { supabase } from "@/lib/supabase";
import { createEntities } from "@/lib/entities";
import { signedUrl, uploadFile } from "@/lib/storage";

const entities = createEntities(supabase);

const Core = {
  UploadFile: ({ file }) => uploadFile(supabase, file, "public"),
  UploadPublicFile: ({ file }) => uploadFile(supabase, file, "public"),
  UploadPrivateFile: ({ file }) => uploadFile(supabase, file, "private"),
  CreateFileSignedUrl: ({ file_uri, expires_in }) => signedUrl(supabase, file_uri, expires_in),
};

export const supabaseData = {
  entities,
  integrations: { Core },
};
