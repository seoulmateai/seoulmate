import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { avatarUrl, listCharactersForAdmin } from "@/lib/characters/admin";

export default function AdminCharactersPage() {
  return (
    <div className="flex flex-col gap-5 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">캐릭터</h1>
        <Link
          href="/admin/characters/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/80"
        >
          <Plus className="size-4" />
          캐릭터 추가
        </Link>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-[22px] bg-white/5" />}>
        <CharacterList />
      </Suspense>
    </div>
  );
}

// listCharactersForAdmin이 관리자가 아니면 404
async function CharacterList() {
  const characters = await listCharactersForAdmin();

  if (characters.length === 0) {
    return <p className="text-sm text-muted-foreground">아직 캐릭터가 없습니다.</p>;
  }

  return (
    <ul className="divide-y divide-white/8 overflow-hidden rounded-[22px] border border-white/10 bg-card">
      {characters.map((c) => (
        <li key={c.id}>
          <Link
            href={`/admin/characters/${c.id}`}
            className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-white/4"
          >
            <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-muted">
              <Image src={avatarUrl(c.avatar_path)} alt="" fill sizes="48px" className="object-cover object-top" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {c.name} <span className="font-normal text-muted-foreground">{c.age}</span>
              </span>
              <span className="block truncate text-xs text-muted-foreground">{c.occupation}</span>
            </span>
            <span className="flex shrink-0 flex-wrap justify-end gap-1.5 text-[11px]">
              <Badge on={c.is_active} label={c.is_active ? "노출" : "숨김"} />
              <Badge on={c.chat_enabled} label={c.chat_enabled ? "대화 가능" : "Coming soon"} />
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/70">#{c.sort_order}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Badge({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={on ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300" : "rounded-full bg-white/10 px-2 py-0.5 text-white/50"}>
      {label}
    </span>
  );
}
