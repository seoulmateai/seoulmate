import { z } from "zod";

// 관리자 캐릭터 폼 (FormData → characters 행). 길이 제한은 DB 칼럼·CHECK와 맞춘다.
// 클라이언트(제출 전 검사)와 Server Action(최종 검증)이 같이 쓴다.

export const AVATAR_MAX_BYTES = 4 * 1024 * 1024;
export const AVATAR_ACCEPT = "image/png,image/jpeg,image/webp";

const required = (label: string, max?: number) => {
  const base = z.string().trim().min(1, `${label}을(를) 입력하세요.`);
  return max ? base.max(max, `${label}은(는) ${max}자 이하로 입력하세요.`) : base;
};

/** 비어 있으면 null (선택 칼럼) */
const optional = (label: string, max?: number) =>
  z
    .string()
    .trim()
    .max(max ?? Number.MAX_SAFE_INTEGER, `${label}은(는) ${max}자 이하로 입력하세요.`)
    .transform((v) => (v === "" ? null : v));

/** 체크박스: 체크되면 "on", 아니면 FormData에 키가 없음 */
const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on");

export const characterSchema = z.object({
  // 공개 정보 (카드·상세)
  name: required("이름", 30),
  age: z.coerce
    .number({ error: "나이는 숫자로 입력하세요." })
    .int("나이는 정수로 입력하세요.")
    .min(1, "나이는 1 이상이어야 합니다.")
    .max(150, "나이를 확인하세요."),
  occupation: required("직업 · 동네", 60),
  bio: required("한 줄 소개", 120),
  intro: required("상세 소개"),
  // 쉼표로 구분 → 배열
  keywords: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(30, "키워드는 하나당 30자 이하로 입력하세요.")).max(10, "키워드는 10개까지입니다.")),
  // "" = 배지 없음 → null
  badge: z
    .enum(["", "popular", "new"], { error: "배지를 다시 선택하세요." })
    .default("")
    .transform((v) => (v === "" ? null : v)),
  sort_order: z.coerce.number({ error: "정렬 순서는 숫자로 입력하세요." }).int("정렬 순서는 정수로 입력하세요."),

  // 프롬프트 (서버 전용)
  appearance: optional("외모"),
  background: required("배경"),
  relationship: optional("관계"),
  personality: required("성격"),
  speech_style: required("말투"),
  extra_rules: optional("추가 규칙"),
  affection_triggers: optional("호감도 상승"),
  affection_loss: optional("호감도 하락"),

  // 스토리
  first_meeting: optional("첫 만남", 4000),
  episode_1: optional("에피소드 1", 2000),
  episode_2: optional("에피소드 2", 2000),
  episode_3: optional("에피소드 3", 2000),
  episode_4: optional("에피소드 4", 2000),
  episode_5: optional("에피소드 5", 2000),

  // 상태
  is_active: checkbox,
  chat_enabled: checkbox,
});

export type CharacterFormValues = z.output<typeof characterSchema>;

/** FormData의 텍스트 필드만 꺼내서 검증 (avatar 파일은 따로 처리) */
export function parseCharacterForm(formData: FormData) {
  const fields: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") fields[key] = value;
  }
  return characterSchema.safeParse(fields);
}

/** 아바타 파일 검사. 파일이 없으면 null (수정 시 기존 사진 유지) */
export function checkAvatarFile(value: FormDataEntryValue | null): { file: File | null; error?: string } {
  if (!(value instanceof File) || value.size === 0) return { file: null };
  if (!AVATAR_ACCEPT.split(",").includes(value.type)) {
    return { file: null, error: "아바타는 PNG, JPG, WEBP 파일만 올릴 수 있습니다." };
  }
  if (value.size > AVATAR_MAX_BYTES) {
    return { file: null, error: "아바타는 4MB 이하로 올려주세요." };
  }
  return { file: value };
}
