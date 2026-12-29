// Comunidades amigas / afiliados que se muestran sobre el pie de página.
// Para sumar otra, agrega un objeto aquí (sin logo usa las iniciales).
export type Partner = {
  name: string;
  short: string;
  tag: string;
  tagEn: string;
  desc: string;
  descEn: string;
  url: string;
  city?: string;
  color: string;
  logo?: string;   // ruta en /public; si no hay, se muestran las iniciales (short)
  links?: { label: "Instagram" | "Facebook"; url: string }[];
};

export const PARTNERS: Partner[] = [
  {
    name: "Old School Santiago",
    short: "OSS",
    tag: "Liga Pokémon TCG",
    tagEn: "Pokémon TCG league",
    desc: "La liga comunitaria de Pokémon TCG clásico de Santiago: standings de sus torneos, listas de mazos y noticias. Sus reglas son la base de nuestro formato Base-Neo Chileno.",
    descEn: "Santiago's community league for classic Pokémon TCG: tournament standings, deck lists and news. Its rules are the basis of our Base-Neo Chile format.",
    url: "https://oldschoolsantiago.netlify.app/",
    city: "Santiago, Chile",
    color: "#FFD43B",
    logo: "/afiliados/old-school-santiago.webp",
    links: [
      { label: "Instagram", url: "https://www.instagram.com/poke_oldschool_stgo/" },
      { label: "Facebook", url: "https://www.facebook.com/groups/470741058246419" },
    ],
  },
  {
    name: "Pokémon TCG Old School Arg",
    short: "OSA",
    tag: "Comunidad Pokémon TCG",
    tagEn: "Pokémon TCG community",
    desc: "La comunidad argentina de Pokémon TCG clásico: torneos, encuentros y novedades del formato Old School en Argentina.",
    descEn: "Argentina's classic Pokémon TCG community: tournaments, meetups and news about the Old School format in Argentina.",
    url: "https://www.instagram.com/oldschool.tcg.arg/",
    city: "Argentina",
    color: "#74ACDF",
    logo: "/afiliados/old-school-argentina.webp",
    links: [
      { label: "Instagram", url: "https://www.instagram.com/oldschool.tcg.arg/" },
      { label: "Facebook", url: "https://www.facebook.com/p/Pok%C3%A9mon-Tcg-Old-School-Arg-100067926972876/" },
    ],
  },
];
