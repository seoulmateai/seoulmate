import { ChevronLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CharacterForm } from "@/components/admin/character-form";
import { avatarUrl, getCharacterForAdmin } from "@/lib/characters/admin";

export default function EditCharacterPage({ params }: PageProps<"/admin/characters/[id]">) {
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/admin/characters"
        className="inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted-foreground hover:text-coral"
      >
        <ChevronLeft className="size-4" />
        목록
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[22px] bg-white/5" />}>
        <Edit params={params} />
      </Suspense>
    </div>
  );
}

// getCharacterForAdmin이 관리자가 아니면 404
async function Edit({ params }: { params: PageProps<"/admin/characters/[id]">["params"] }) {
  const { id } = await params;
  const character = await getCharacterForAdmin(id);
  if (!character) notFound();

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{character.name}</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            persona v{character.persona_version} · 수정{" "}
            {new Date(character.updated_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
          </p>
        </div>
        {character.is_active && (
          <Link
            href={`/characters/${character.id}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-coral"
          >
            사이트에서 보기
            <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>
      <CharacterForm mode="edit" character={character} avatarSrc={avatarUrl(character.avatar_path)} />
    </>
  );
}
