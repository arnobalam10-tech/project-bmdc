import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Lock } from "lucide-react";
import { requireUser } from "@/lib/access";
import { EmptyState, PageHeader, Pill } from "@/components/ui/primitives";
import { DownloadNote } from "@/components/app/DownloadNote";

export const metadata: Metadata = { title: "Notes" };

type Note = { id: string; title: string; page_count: number | null; is_free_sample: boolean; subject_id: string; sort: number; storage_path: string };

export default async function NotesPage() {
  const { supabase, full } = await requireUser();
  const [{ data: notes }, { data: subjects }, { data: views }] = await Promise.all([
    supabase.from("notes").select("id,title,page_count,is_free_sample,subject_id,sort,storage_path").order("sort").order("created_at"),
    supabase.from("subjects").select("id,name").order("sort"),
    supabase.from("note_views").select("note_id"),
  ]);
  const list = (notes ?? []) as Note[];
  const seen = new Set((views ?? []).map((v) => v.note_id));
  const groups = (subjects ?? []).map((sj) => ({ ...sj, notes: list.filter((n) => n.subject_id === sj.id) })).filter((g) => g.notes.length);

  return (
    <>
      <PageHeader title="Notes" sub="PDF notes by subject. Read them here or download them." />
      {list.length === 0 ? (
        <EmptyState title="No notes yet." sub="Notes are added as the course goes on." />
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="mb-3 text-lg font-semibold text-b2-meadow">{g.name}</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {g.notes.map((n) => {
                  const open = full || n.is_free_sample;
                  return (
                    <li
                      key={n.id}
                      className="flex flex-wrap items-center rounded-[20px] border border-b2-border bg-b2-dark transition-colors hover:border-b2-meadow"
                    >
                      <Link href={`/notes/${n.id}`} className="flex min-h-16 min-w-0 flex-auto items-center gap-3 p-4">
                        <span className="grid size-11 flex-none place-items-center rounded-xl bg-b2-pine text-b2-meadow">
                          {open ? <FileText size={22} /> : <Lock size={20} className="text-b2-stone" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium [overflow-wrap:anywhere]">{n.title}</span>
                          <span className="text-xs text-b2-pistachio">
                            {n.page_count ? `${n.page_count} pages` : "PDF"}
                            {seen.has(n.id) ? " · opened" : ""}
                          </span>
                        </span>
                        {n.is_free_sample && !full && <Pill>Free</Pill>}
                      </Link>
                      {open && (
                        <DownloadNote path={n.storage_path} title={n.title} labelled className="my-3 ml-auto mr-3" />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
