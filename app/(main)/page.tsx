import { CharacterGrid, type CharacterCard } from "@/components/discover/character-grid";
import { HomeHero } from "@/components/home/hero-carousel";
import { ClosingBanner, SceneRow, TonightStories } from "@/components/home/landing";
import { SiteFooter } from "@/components/layout/site-footer";
import { getCharacters, getChatCounts } from "@/lib/characters";
import { socialChatCount } from "@/lib/social-proof";

export default async function HomePage() {
  const [characters, chatCounts] = await Promise.all([getCharacters(), getChatCounts()]);
  const cards: CharacterCard[] = characters.map(
    ({ id, name, age, occupation, bio, badge, avatar, chatEnabled }) => ({
      id,
      name,
      age,
      occupation,
      bio,
      badge,
      avatar,
      chatEnabled,
      chatCount: socialChatCount(name, chatCounts.get(id) ?? 0),
    }),
  );
  return (
    <div className="flex flex-col pb-8">
      <HomeHero characters={cards} />
      <TonightStories characters={cards} />
      <div className="page-container pt-4 pb-8">
        <CharacterGrid characters={cards} />
        <SceneRow characters={cards} />
        <ClosingBanner />
        <SiteFooter className="mt-8 justify-center border-0 text-center" />
      </div>
    </div>
  );
}
