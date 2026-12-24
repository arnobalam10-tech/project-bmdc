-- Notes are filed under a subject (Medicine, General Surgery, ...); the title is the topic shown under it.

alter table public.notes add column if not exists subject_id uuid references public.subjects on delete restrict;
update public.notes n set subject_id = c.subject_id from public.chapters c where c.id = n.chapter_id and n.subject_id is null;

-- a note no longer needs a chapter, and removing a chapter must not delete its notes
alter table public.notes alter column chapter_id drop not null;
alter table public.notes drop constraint notes_chapter_id_fkey;
alter table public.notes add constraint notes_chapter_id_fkey
  foreign key (chapter_id) references public.chapters on delete set null;

-- an insert that only names a chapter still gets its subject
create or replace function public.fill_note_subject()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.subject_id is null and new.chapter_id is not null then
    select subject_id into new.subject_id from public.chapters where id = new.chapter_id;
  end if;
  return new;
end $$;
revoke all on function public.fill_note_subject() from public, anon, authenticated;

create trigger notes_fill_subject before insert or update on public.notes
  for each row execute function public.fill_note_subject();

alter table public.notes alter column subject_id set not null;
