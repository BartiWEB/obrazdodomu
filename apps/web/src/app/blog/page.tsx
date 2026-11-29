import type { Metadata } from 'next';
import { InfoPage } from '@/components/info-page';

export const metadata: Metadata = {
  title: 'Inspiracje: jak dobrać i powiesić obraz',
  description: 'Porady o doborze obrazu do wnętrza, wielkości formatu i wieszaniu obrazów.',
  alternates: { canonical: '/blog' },
};

export default function BlogPage() {
  return (
    <InfoPage
      title="Inspiracje"
      lead="Jak dobrać format do ściany, na jakiej wysokości powiesić obraz i jak zestawić kilka prac w galerię. Tu będziemy publikować porady co dwa tygodnie."
      status="Pierwsze artykuły pojawią się wkrótce."
      secondary={{ href: '/obrazy', label: 'Przeglądaj obrazy' }}
    />
  );
}
