"use client";

import { Loader2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { createCharacter, updateCharacter } from "@/app/admin/characters/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CharacterRow } from "@/lib/characters/admin";
import { AVATAR_ACCEPT, checkAvatarFile, parseCharacterForm } from "@/lib/validation/character";

type Props =
  | { mode: "create" }
  | { mode: "edit"; character: CharacterRow; avatarSrc: string };

type Status = { type: "error" | "success"; message: string } | null;

const textareaClass =
  "w-full min-w-0 rounded-lg border border-input bg-input/30 px-2.5 py-2 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CharacterForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const c = props.mode === "edit" ? props.character : null;

  // 미리보기 blob URL 정리
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function onAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    // 서버에서도 똑같이 검사하지만, 업로드 전에 빨리 알려준다
    const parsed = parseCharacterForm(formData);
    if (!parsed.success) return setStatus({ type: "error", message: parsed.error.issues[0].message });
    const avatar = checkAvatarFile(formData.get("avatar"));
    if (avatar.error) return setStatus({ type: "error", message: avatar.error });
    if (props.mode === "create" && !avatar.file) {
      return setStatus({ type: "error", message: "아바타 사진을 올려주세요." });
    }

    setStatus(null);
    startTransition(async () => {
      // 추가는 성공하면 수정 페이지로 redirect 된다
      const result =
        props.mode === "create"
          ? await createCharacter(formData)
          : await updateCharacter(props.character.id, formData);
      if (!result.ok) return setStatus({ type: "error", message: result.error });
      // 같은 사진이 다음 저장 때 또 올라가지 않게 파일 선택을 비운다 (새 사진은 refresh 후 현재 아바타로 보임)
      const fileInput = form.elements.namedItem("avatar");
      if (fileInput instanceof HTMLInputElement) fileInput.value = "";
      setPreview(null);
      setStatus({ type: "success", message: "저장했습니다." });
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Section title="아바타" description="PNG·JPG·WEBP, 4MB 이하. 가로 1080px 이하 webp로 변환하고 blur도 자동 생성합니다.">
        <div className="flex items-end gap-4">
          <div className="relative aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-xl bg-muted">
            {preview ? (
              // blob URL이라 next/image 대신 img
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="새 아바타 미리보기" className="size-full object-cover object-top" />
            ) : props.mode === "edit" ? (
              <Image src={props.avatarSrc} alt="현재 아바타" fill sizes="112px" className="object-cover object-top" />
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <input
              type="file"
              name="avatar"
              accept={AVATAR_ACCEPT}
              onChange={onAvatarChange}
              className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
            />
            {props.mode === "edit" && (
              <p className="text-xs text-muted-foreground">선택하지 않으면 지금 사진을 유지합니다.</p>
            )}
          </div>
        </div>
      </Section>

      <Section title="공개 정보" description="카드·상세 페이지에 보이는 정보">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="이름" hint="최대 30자">
            <Input name="name" required maxLength={30} defaultValue={c?.name} className="h-10" />
          </Field>
          <Field label="나이">
            <Input name="age" type="number" required min={1} defaultValue={c?.age} className="h-10" />
          </Field>
          <Field label="직업 · 동네" hint="최대 60자">
            <Input name="occupation" required maxLength={60} defaultValue={c?.occupation} className="h-10" />
          </Field>
          <Field label="키워드" hint="쉼표로 구분, 최대 10개">
            <Input name="keywords" defaultValue={c?.keywords.join(", ")} className="h-10" />
          </Field>
          <BadgePicker defaultValue={c?.badge ?? ""} />
          <Field label="정렬 순서" hint="작을수록 앞">
            <Input name="sort_order" type="number" required defaultValue={c?.sort_order ?? 0} className="h-10" />
          </Field>
        </div>
        <Field label="한 줄 소개" hint="카드에 표시, 최대 120자">
          <Input name="bio" required maxLength={120} defaultValue={c?.bio} className="h-10" />
        </Field>
        <Field label="상세 소개">
          <textarea name="intro" required rows={4} defaultValue={c?.intro} className={textareaClass} />
        </Field>
      </Section>

      <Section title="프롬프트" description="시스템 프롬프트에 들어가는 내용. 화면에는 노출되지 않습니다.">
        <TextArea name="appearance" label="외모" optional value={c?.appearance} rows={3} />
        <TextArea name="background" label="배경" value={c?.background} rows={5} />
        <TextArea name="relationship" label="사용자와의 관계" optional value={c?.relationship} rows={3} />
        <TextArea name="personality" label="성격" value={c?.personality} rows={5} />
        <TextArea name="speech_style" label="말투" value={c?.speech_style} rows={5} />
        <TextArea name="extra_rules" label="추가 규칙" optional value={c?.extra_rules} rows={3} />
        <TextArea name="affection_triggers" label="호감도 상승" hint="줄마다 하나" optional value={c?.affection_triggers} rows={4} />
        <TextArea name="affection_loss" label="호감도 하락" hint="줄마다 하나" optional value={c?.affection_loss} rows={4} />
      </Section>

      <Section
        title="스토리"
        description="첫 만남은 새 채팅방의 첫 메시지입니다. 단락은 빈 줄로 구분하고, 상황 묘사 단락은 *...*로 감쌉니다."
      >
        <TextArea name="first_meeting" label="첫 만남" optional max={4000} value={c?.first_meeting} rows={6} />
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <TextArea
            key={n}
            name={`episode_${n}`}
            label={`에피소드 ${n}`}
            optional
            max={2000}
            value={c?.[`episode_${n}`]}
            rows={4}
          />
        ))}
      </Section>

      <Section title="상태">
        <Toggle
          name="is_active"
          label="노출 (is_active)"
          description="끄면 홈·Discover에서 숨겨지고 새 대화를 시작할 수 없습니다. 기존 채팅방은 유지됩니다."
          defaultChecked={c?.is_active ?? false}
        />
        <Toggle
          name="chat_enabled"
          label="대화 가능 (chat_enabled)"
          description="끄면 노출은 되지만 Coming soon으로 표시됩니다."
          defaultChecked={c?.chat_enabled ?? false}
        />
      </Section>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-white/10 bg-background/95 px-4 py-3 backdrop-blur">
        {status && (
          <p
            role={status.type === "error" ? "alert" : "status"}
            className={status.type === "error" ? "text-sm text-destructive" : "text-sm text-emerald-400"}
          >
            {status.message}
          </p>
        )}
        <Button type="submit" size="lg" className="h-11 shrink-0 px-6" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {props.mode === "create" ? "캐릭터 추가" : "저장"}
        </Button>
      </div>
    </form>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[22px] border border-white/10 bg-card p-5">
      <div>
        <h2 className="text-base font-bold">{title}</h2>
        {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">
        {label}
        {hint && <span className="ml-2 text-xs font-normal text-muted-foreground">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function TextArea({
  name,
  label,
  hint,
  optional,
  max,
  value,
  rows,
}: {
  name: string;
  label: string;
  hint?: string;
  optional?: boolean;
  max?: number;
  value?: string | null;
  rows: number;
}) {
  const fullHint = [optional ? "선택" : null, max ? `최대 ${max}자` : null, hint].filter(Boolean).join(" · ");
  return (
    <Field label={label} hint={fullHint || undefined}>
      <textarea
        name={name}
        required={!optional}
        maxLength={max}
        rows={rows}
        defaultValue={value ?? ""}
        className={textareaClass}
      />
    </Field>
  );
}

const BADGE_OPTIONS = [
  { value: "", label: "없음" },
  { value: "new", label: "New" },
  { value: "popular", label: "Popular" },
] as const;

// 세 칸 토글. 안쪽은 radio라 FormData에 badge로 그대로 들어간다 (""= 없음)
function BadgePicker({ defaultValue }: { defaultValue: string }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">배지</legend>
      <div className="grid h-10 grid-cols-3 gap-1 rounded-lg border border-input bg-input/30 p-1">
        {BADGE_OPTIONS.map(({ value, label }) => (
          <label key={value} className="relative">
            <input
              type="radio"
              name="badge"
              value={value}
              defaultChecked={defaultValue === value}
              className="peer sr-only"
            />
            <span className="grid h-full cursor-pointer place-items-center rounded-md text-sm text-muted-foreground transition-colors peer-checked:bg-coral peer-checked:font-semibold peer-checked:text-white peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:text-foreground">
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({
  name,
  label,
  description,
  defaultChecked,
}: {
  name: string;
  label: string;
  description: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-coral" />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}
