// Display-only baselines. Real likes and chat rooms are added on top.
// A few chats read as 999+; likes stay in the tens.

const CHAT_BASELINE: Record<string, number> = {
  Jihan: 999,
  Haneul: 486,
  Dohyun: 623,
  Doyoon: 999,
};

const LIKE_BASELINE: Record<string, number> = {
  "yeouido-dusk": 64,
  "han-river-desk": 37,
  encore: 81,
  "dressing-room": 28,
  "between-sets": 51,
  "post-set": 43,
  "evening-coffee": 72,
  "mirror-soundcheck": 56,
  "mirror-pocket": 35,
  "late-night": 47,
};

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function socialChatCount(name: string, real = 0): number {
  const seeded = hash(`chat:${name}`);
  const base = CHAT_BASELINE[name] ?? 340 + (seeded % 520);
  return base + real;
}

export function socialLikeCount(postId: string, real = 0): number {
  const seeded = hash(`like:${postId}`);
  const base = LIKE_BASELINE[postId] ?? 22 + (seeded % 68);
  return base + real;
}

/** 999 and above render as the capped "999+" label. */
export function formatSocialCount(count: number): string {
  return count >= 999 ? "999+" : count.toLocaleString("en-US");
}
