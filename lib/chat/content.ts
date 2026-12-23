// messages.content 형식 (서버·클라이언트 공용, 외부 import 없음 → node --test로 바로 테스트)
//
//   *그는 창밖을 보다가 천천히 고개를 돌렸다.*
//
//   왔어?
//
// - 단락은 빈 줄로 구분. *...* 구간은 상황 묘사(줄글), 나머지("..." 또는 맨 텍스트)는 대사(말풍선)
//   한 줄 안에 섞여 있어도 나눈다: *웃으며* "안녕" → 줄글 "웃으며" + 말풍선 "안녕"
// - 대사가 통째로 따옴표로 감싸여 있으면 따옴표를 뗀다 ("안녕" "반가워" → 말풍선 2개).
//   문장 중간의 따옴표(그가 "괜찮아"라고 했어)는 그대로 둔다
// - AI 답장은 서버가 serializeParts()로 이 형식에 맞춰 저장한다 (묘사 1단락 = 1줄, 묘사 안의 빈 줄은 단락 구분)
// - 사용자 입력은 그대로 저장하고 화면에서만 parseMessageContent()로 나눈다
// - 별표가 없는 기존 메시지는 대사 1개

export type ContentKind = "NARRATION" | "DIALOGUE";
export type ContentPart = { kind: ContentKind; text: string };

const NARRATION_SPAN = /\*([^*]+)\*/g;
/** "..." 또는 “...” 덩어리 하나 */
const QUOTED = /"([^"]*)"|“([^“”]*)”/g;
/** 공백으로 구분된 따옴표 덩어리로만 이루어진 텍스트 */
const ONLY_QUOTED = /^(?:\s*(?:"[^"]*"|“[^“”]*”))+\s*$/;

/** 대사 텍스트 → 말풍선들. 통째로 따옴표 덩어리면 따옴표를 떼고 덩어리마다 말풍선 하나 */
function splitDialogue(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (!ONLY_QUOTED.test(trimmed)) return [trimmed];
  return Array.from(trimmed.matchAll(QUOTED), (m) => (m[1] ?? m[2]).trim()).filter(Boolean);
}

/** 한 줄 → 묘사·대사 조각들 (순서 유지) */
function splitLine(line: string): ContentPart[] {
  const parts: ContentPart[] = [];
  const pushDialogue = (text: string) =>
    splitDialogue(text).forEach((t) => parts.push({ kind: "DIALOGUE", text: t }));

  let last = 0;
  for (const m of line.matchAll(NARRATION_SPAN)) {
    pushDialogue(line.slice(last, m.index));
    const narration = m[1].trim();
    if (narration) parts.push({ kind: "NARRATION", text: narration });
    last = m.index + m[0].length;
  }
  pushDialogue(line.slice(last));
  return parts;
}

export function parseMessageContent(content: string): ContentPart[] {
  const parts: ContentPart[] = [];
  let current: ContentPart | null = null;

  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      current = null; // 빈 줄 = 단락 끝
      continue;
    }
    splitLine(line).forEach((part, i) => {
      // 빈 줄 없이 이어진 같은 종류의 줄은 한 단락 (대사 말풍선 안의 줄바꿈 등).
      // 한 줄 안의 조각끼리는 합치지 않는다
      if (i === 0 && current && current.kind === part.kind) {
        current.text += part.kind === "NARRATION" ? ` ${part.text}` : `\n${part.text}`;
      } else {
        current = { ...part };
        parts.push(current);
      }
    });
  }
  return parts;
}

/** AI 답장 parts → 저장 형식. 별표는 지우고, 묘사는 빈 줄마다 단락을 나눠 단락당 한 줄로, 대사 안의 빈 줄은 한 줄바꿈으로 */
export function serializeParts(parts: ContentPart[]): string {
  return parts
    .map(({ kind, text }) => {
      const clean = text.replace(/\*/g, "").trim();
      if (!clean) return "";
      if (kind === "DIALOGUE") return clean.replace(/\n\s*\n+/g, "\n");
      return clean
        .split(/\n\s*\n/)
        .map((p) => p.trim().replace(/\s*\n\s*/g, " "))
        .filter(Boolean)
        .map((p) => `*${p}*`)
        .join("\n\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
