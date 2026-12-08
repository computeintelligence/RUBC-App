import { useEffect, useState } from "react";
import { supabaseData } from "@/api/supabaseClient";
import { Image } from "@/components/ui/image";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

// Member avatar: shows the uploaded photo, or their initials when none is set.
// Photos are stored privately, so the link is minted when the avatar appears.
export default function UserAvatar({ user, className = "", textClassName = "" }) {
  const uri = user?.avatar_url;
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!uri) {
      setUrl("");
      return undefined;
    }
    if (/^https?:\/\//.test(uri)) {
      setUrl(uri);
      return undefined;
    }
    let active = true;
    supabaseData.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 3600 })
      .then(({ signed_url }) => active && setUrl(signed_url))
      .catch(() => active && setUrl(""));
    return () => {
      active = false;
    };
  }, [uri]);

  return (
    <span className={cn("avatar overflow-hidden", className)}>
      {url ? (
        <Image
          src={url}
          alt={user?.full_name ? `${user.full_name}'s photo` : "Member photo"}
          fittingType="fill"
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <span className={textClassName}>{initials(user?.full_name)}</span>
      )}
    </span>
  );
}