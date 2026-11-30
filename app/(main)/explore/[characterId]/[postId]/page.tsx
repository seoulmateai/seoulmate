import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MessageLink } from "@/components/explore/message-link";
import { PostEngagement } from "@/components/explore/post-actions";
import { getCharacter, getCharacters } from "@/lib/characters";
import { EMPTY_FEED_STAT, feedStatKey, loadFeedComments, loadFeedStats } from "@/lib/explore/engagement";
import { postForCharacter, postsForCharacter } from "@/lib/explore/posts";

export async function generateStaticParams() {
  const characters = await getCharacters();
  return characters.flatMap((character) =>
    postsForCharacter(character.name).map((post) => ({
      characterId: character.id,
      postId: post.id,
    })),
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/explore/[characterId]/[postId]">): Promise<Metadata> {
  const { characterId, postId } = await params;
  const character = await getCharacter(characterId);
  const post = character ? postForCharacter(character.name, postId) : null;
  return {
    title: character?.isActive && post ? `${character.name} · seoulmate` : "seoulmate",
  };
}

export default function ExplorePostPage({
  params,
}: PageProps<"/explore/[characterId]/[postId]">) {
  return (
    <Suspense
      fallback={
        <div className="page-container pt-3 md:pt-10">
          <div className="mx-auto aspect-[4/5] w-full max-w-lg animate-pulse bg-white/5 max-md:-mx-5" />
        </div>
      }
    >
      <ResolvedPost params={params} />
    </Suspense>
  );
}

async function ResolvedPost({
  params,
}: {
  params: PageProps<"/explore/[characterId]/[postId]">["params"];
}) {
  const { characterId, postId } = await params;
  const character = await getCharacter(characterId);
  if (!character?.isActive) notFound();

  const post = postForCharacter(character.name, postId);
  if (!post) notFound();

  const [stats, comments] = await Promise.all([
    loadFeedStats([{ characterId: character.id, postId: post.id }]),
    loadFeedComments(character.id, post.id),
  ]);
  const stat = stats.get(feedStatKey(character.id, post.id)) ?? EMPTY_FEED_STAT;

  return (
    <div className="page-container flex flex-col pt-3 pb-8 md:pt-10 md:pb-16">
      <div className="mx-auto flex w-full min-w-0 max-w-lg flex-col gap-3">
        <Link
          href={`/explore/${character.id}`}
          className="inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted-foreground transition-colors hover:text-coral"
        >
          <ChevronLeft className="size-4" />
          {character.name}
        </Link>

        <article className="max-md:-mx-5 md:overflow-hidden md:rounded-2xl md:border md:border-white/10 md:bg-[#100d14]">
          <PostEngagement
            characterId={character.id}
            characterName={character.name}
            postId={post.id}
            image={post.image}
            alt={post.alt}
            caption={post.caption}
            stat={stat}
            variant="detail"
            initialComments={comments}
          >
            <MessageLink
              characterId={character.id}
              chatEnabled={character.chatEnabled}
              className="shrink-0"
            />
          </PostEngagement>
        </article>
      </div>
    </div>
  );
}
