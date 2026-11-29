import { Personalization } from '@/components/home/personalization';
import { Bestsellers, Collections, FinalCta, HomeHero, TrustBar } from '@/components/home/sections';
import { listArtworks, type ArtworkList } from '@/lib/api';

export const revalidate = 120;

export default async function HomePage() {
  // Bestsellery: do czasu zebrania danych sprzedażowych — najnowsze obrazy z katalogu
  const best = await listArtworks({ perPage: 8 }).catch((): ArtworkList | null => null);

  return (
    <>
      <HomeHero />
      <TrustBar />
      <Collections />
      <Personalization />
      <Bestsellers artworks={best?.items ?? []} />
      <FinalCta />
    </>
  );
}
