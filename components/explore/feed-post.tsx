import Image from "next/image";
import Link from "next/link";

import { PostEngagement } from "@/components/explore/post-actions";
import type { CharacterAvatar } from "@/lib/characters/types";
import type { FeedPostStat } from "@/lib/explore/social";
import type { FeedPost } from "@/lib/explore/posts";

export function FeedPostCard({
  post,
  character,
  stat,
  priority = false,
}: {
  post: FeedPost;
  character: {
    id: string;
    name: string;
    occupation: string;
    avatar: CharacterAvatar;
    chatEnabled: boolean;
  };
  stat: FeedPostStat;
  priority?: boolean;
}) {
  return (
    <article className="md:overflow-hidden md:rounded-3xl md:border md:border-white/10 md:bg-[#100d14]">
      <header className="flex items-center gap-3 px-3 py-2.5 md:px-4 md:py-3.5">
        <Link href={`/explore/${character.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <span className="story-ring shrink-0 rounded-full p-[2px]">
            <span className="relative block size-9 overflow-hidden rounded-full bg-muted md:size-11">
              <Image
                src={character.avatar.src}
                alt=""
                fill
                placeholder={character.avatar.blurDataURL ? "blur" : "empty"}
                blurDataURL={character.avatar.blurDataURL ?? undefined}
                sizes="44px"
                className="object-cover object-top"
              />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{character.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{character.occupation}</span>
          </span>
        </Link>
        {character.chatEnabled ? (
          <Link
            href={`/chats/${character.id}`}
            className="btn-gradient inline-flex h-8 shrink-0 items-center rounded-full px-4 text-xs font-bold transition-[filter] hover:brightness-110"
          >
            Chat
          </Link>
        ) : (
          <span
            aria-disabled
            className="inline-flex h-8 shrink-0 cursor-not-allowed items-center rounded-full border border-white/15 px-4 text-xs font-bold text-white/50"
          >
            Coming soon
          </span>
        )}
      </header>

      <PostEngagement
        characterId={character.id}
        characterName={character.name}
        postId={post.id}
        image={post.image}
        alt={post.alt}
        caption={post.caption}
        stat={stat}
        variant="feed"
        priority={priority}
      />
    </article>
  );
}
