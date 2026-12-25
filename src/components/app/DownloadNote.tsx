"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { btn } from "@/components/ui/Button";

/** Saves a note's PDF. A fresh link on each tap, so it still works after the page has been open a long time. */
export function DownloadNote({ path, title, className = "", labelled = false }: { path: string; title: string; className?: string; labelled?: boolean }) {
  const [saving, setSaving] = useState(false);

  const download = async () => {
    setSaving(true);
    const filename = `${title.replace(/[\\/:*?"<>|]+/g, "-")}.pdf`;
    const { data } = await createClient().storage.from("notes").createSignedUrl(path, 60, { download: filename });
    setSaving(false);
    if (data?.signedUrl) window.location.assign(data.signedUrl);
    else alert("The download didn't start. Check your connection and try again.");
  };

  return (
    <button
      type="button"
      aria-label={`Download ${title}`}
      title="Download PDF"
      disabled={saving}
      onClick={download}
      className={labelled ? btn("primary", "sm", `flex-none !bg-b2-basil !text-[#f1f7f6] hover:!bg-b2-forest [[data-theme=light]_&]:!bg-[#17876D] [[data-theme=light]_&]:hover:!bg-[#095544] disabled:opacity-60 min-h-8 px-3 text-[13px] !gap-1.5 ${className}`) : `pressable grid flex-none place-items-center text-b2-meadow disabled:opacity-50 ${className}`}
    >
      <Download size={labelled ? 14 : 18} />
      {labelled && "Download"}
    </button>
  );
}
