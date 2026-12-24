"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/** Saves a note's PDF. A fresh link on each tap, so it still works after the page has been open a long time. */
export function DownloadNote({ path, title, className = "" }: { path: string; title: string; className?: string }) {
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
      className={`pressable grid flex-none place-items-center text-b2-meadow disabled:opacity-50 ${className}`}
    >
      <Download size={18} />
    </button>
  );
}
