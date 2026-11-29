// kern.outdoor : données de l'étude de cas (carrousels, formats, anatomie, chiffres, médias à fournir).
export function kernData(fr: boolean) {
  // carrousels : dossiers post 1, 2, 3 (public/work/kern-outdoor/car/p<n>-<i>.webp, 720 × 960)
  const CAR = [
    { n: 9, t: fr ? 'prépare ton premier bivouac' : 'your first bivouac' },
    { n: 9, t: fr ? 'le guide ultime du bivouac' : 'the ultimate bivouac guide' },
    { n: 8, t: fr ? 'tu pars pas en rando sans ton tel' : 'never hike without your phone' },
  ];
  // les cinq formats (assets/kern.outdoor/5 formats côte à côte → public/work/kern-outdoor/fmt/f<n>-<i>.webp, 720 × 960)
  // BROUILLON (22/11) : noms proposés, à valider
  const FMT = fr ? [
    { t: 'la sélection culture' },
    { t: 'le conseil matériel' },
    { t: 'les applis' },
    { t: 'le guide en épisodes' },
    { t: "le billet d'humeur" },
  ] : [
    { t: 'the culture pick' },
    { t: 'the gear advice' },
    { t: 'the apps' },
    { t: 'the guide series' },
    { t: 'the opinion piece' },
  ];
  // l'anatomie d'un carrousel (« prépare ton premier bivouac », 9 slides → public/work/kern-outdoor/anat/a<n>.webp)
  // BROUILLON (22/11) : noms proposés, à valider
  const ANAT = fr ? [
    { t: "l'accroche" },
    { t: 'rassurer' },
    { t: 'le budget' },
    { t: 'le setup' },
    { t: "l'erreur type" },
    { t: 'les astuces' },
    { t: 'la sécurité' },
    { t: "l'appel à l'action" },
    { t: 'la signature' },
  ] : [
    { t: 'the hook' },
    { t: 'reassure' },
    { t: 'the budget' },
    { t: 'the setup' },
    { t: 'the classic mistake' },
    { t: 'the tips' },
    { t: 'safety' },
    { t: 'the call to action' },
    { t: 'the sign-off' },
  ];
  // résultats (TikTok Studio, relevés le 17/11/2026), en fin d'étude : la taille du compte, la portée, la durée de vie (la recherche)
  const FIG = {
    res: [['19\u00a0K', fr ? 'abonnés' : 'followers'], [fr ? '2,9\u00a0M' : '2.9\u00a0M', fr ? 'de vues sur une vidéo' : 'views on one video'], [fr ? '60\u00a0%' : '60%', fr ? 'des vues viennent de la recherche' : 'of views come from search']],
    line: fr ? 'aucun partenariat rémunéré' : 'no paid partnerships',
    src: fr ? 'TikTok, novembre 2026' : 'TikTok, November 2026',
  };
  // médias à fournir : emplacements gris (carrés, grille stricte) à leur place dans l'étude, retirés à la livraison
  const SLOT: Record<string, string> = {
    grid: fr ? 'la grille du profil TikTok qui défile' : 'the scrolling TikTok profile grid',
    before: fr ? 'le fil avant février 2026' : 'the feed before February 2026',
    after: fr ? 'le fil après' : 'the feed after',
    formats: fr ? 'les 5 formats côte à côte' : 'the 5 formats side by side',
    anatomy: fr ? "l'anatomie d'un carrousel" : 'anatomy of a carousel',
    reel: fr ? 'le showreel vidéo, 15 à 20 s' : 'the video reel, 15 to 20 s',
    overlay: fr ? "le kit d'habillage animé" : 'the animated overlay kit',
  };
  const todo = fr ? 'à fournir' : 'to come';
  // l'anatomie montrée : cinq slides sur neuf (accroche, setup, sécurité, appel à l'action, signature)
  const ANAT_KEY = [0, 3, 6, 7, 8];
  return { CAR, FMT, ANAT, ANAT_KEY, FIG, SLOT, todo };
}
