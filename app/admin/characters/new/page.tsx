import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { CharacterForm } from "@/components/admin/character-form";
import { requireAdmin } from "@/lib/auth/admin";

export default function NewCharacterPage() {
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/admin/characters"
        className="inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted-foreground hover:text-coral"
      >
        <ChevronLeft className="size-4" />
        목록
      </Link>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">캐릭터 추가</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          노출·대화 가능은 기본으로 꺼져 있습니다. 내용을 다 채운 뒤 켜세요.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[22px] bg-white/5" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await requireAdmin();
  return <CharacterForm mode="create" />;
}
