import type { PublicArtwork } from './api';

/**
 * Przykładowe obrazy do podglądu sklepu BEZ uruchomionego backendu.
 * Używane wyłącznie w trybie deweloperskim (NODE_ENV !== 'production'), gdy API nie odpowiada.
 * Grafiki są oryginalnymi abstrakcjami wygenerowanymi dla projektu (public/demo).
 */
export const DEMO_CATEGORIES = [
  { slug: 'krajobrazy', name: 'Krajobrazy', description: null, parentId: null },
  { slug: 'abstrakcja', name: 'Abstrakcja', description: null, parentId: null },
  { slug: 'botanika', name: 'Botanika', description: null, parentId: null },
  { slug: 'minimalizm', name: 'Minimalizm', description: null, parentId: null },
  { slug: 'miasta', name: 'Miasta', description: null, parentId: null },
];

function demo(
  id: number,
  slug: string,
  title: string,
  description: string,
  category: (typeof DEMO_CATEGORIES)[number],
  orientation: 'PORTRAIT' | 'LANDSCAPE' | 'SQUARE',
  px: [number, number],
  colors: string[],
): PublicArtwork {
  const url = `/demo/${slug}.jpg`;
  return {
    id: `cmdemo${String(id).padStart(19, '0')}`,
    slug,
    title,
    description,
    tags: [],
    dominantColors: colors,
    previewUrl: url,
    thumbnailUrl: url,
    // Rozdzielczość pliku master w docelowym sklepie — demo zakłada pełną jakość druku
    masterWidthPx: px[0],
    masterHeightPx: px[1],
    orientations: [orientation],
    productTypes: ['CANVAS', 'POSTER'],
    seoTitle: null,
    seoDescription: null,
    category: { slug: category.slug, name: category.name },
  };
}

type DemoCategory = (typeof DEMO_CATEGORIES)[number];
const [krajobrazy, abstrakcja, botanika, minimalizm, miasta] = DEMO_CATEGORIES as [DemoCategory, DemoCategory, DemoCategory, DemoCategory, DemoCategory];

export const DEMO_ARTWORKS: PublicArtwork[] = [
  demo(7, 'zlote-spekania', 'Złote spękania', 'Czerń, grafit i kość słoniowa przecięte złotymi żyłkami. Nowoczesna abstrakcja do jasnych, minimalistycznych wnętrz.', abstrakcja, 'PORTRAIT', [12000, 16800], ['#151311', '#B8894E']),
  demo(8, 'zloty-nurt', 'Złoty nurt', 'Płynna kompozycja czerni i złota na kremowym tle. Mocny, elegancki akcent nad sofą lub komodą.', abstrakcja, 'PORTRAIT', [12000, 16800], ['#161412', '#E8C78F']),
  demo(9, 'miasto-o-swicie', 'Miasto o świcie', 'Sylwety wieżowców z ciepłym światłem w oknach i bladym słońcem nad dachami.', miasta, 'LANDSCAPE', [16800, 12000], ['#2A2622', '#D9B98A']),
  demo(10, 'mglisty-las', 'Mglisty las', 'Ciemne świerki i warstwy gór we mgle. Spokojny, stonowany pejzaż do sypialni i gabinetu.', krajobrazy, 'PORTRAIT', [12000, 16800], ['#33312D', '#DCD7CF']),
  demo(1, 'poloniny-o-zmierzchu', 'Połoniny o zmierzchu', 'Warstwy bieszczadzkich wzgórz w ochrze, oliwce i głębokiej zieleni pod ciepłym, wieczornym niebem.', krajobrazy, 'PORTRAIT', [12000, 16800], ['#D8BF95', '#3B4536']),
  demo(2, 'mgla-nad-sanem', 'Mgła nad Sanem', 'Chłodny poranek w dolinie: szarozielone pasma wzgórz i smuga mgły nad wodą.', krajobrazy, 'PORTRAIT', [12000, 16800], ['#8FA09C', '#2E3C39']),
  demo(3, 'zlote-pole', 'Złote pole', 'Dojrzałe zboże pod niskim, pomarańczowym słońcem. Szeroki, spokojny horyzont do salonu.', minimalizm, 'LANDSCAPE', [16800, 12000], ['#E3C88F', '#C0602E']),
  demo(4, 'nokturn', 'Nokturn', 'Sierp księżyca nad ciemną granią i rozgwieżdżone niebo. Mocny akcent na jasną ścianę.', krajobrazy, 'PORTRAIT', [12000, 16800], ['#20263A', '#E9DDBF']),
  demo(5, 'luki', 'Łuki', 'Geometryczna kompozycja łuków w terakocie, butelkowej zieleni i miodowej żółci.', abstrakcja, 'SQUARE', [14000, 14000], ['#B5694A', '#2F4A3A']),
  demo(6, 'ogrod-botaniczny', 'Ogród botaniczny', 'Rytm liści w odcieniach zieleni z mosiężnym akcentem na ciemnym tle.', botanika, 'PORTRAIT', [12000, 16800], ['#1F3329', '#88B07E']),
];

export const isDevPreview = process.env.NODE_ENV !== 'production';
