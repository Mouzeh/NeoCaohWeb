#!/usr/bin/env python3
"""Genera data/reglas/{es,en,slugs}.json para /reglas y /en/rules.

Entradas (redacción propia de NEOTCG; el compendium se cita, no se copia):
  r00–r08.txt  reglas en español: "#tema" y "- texto. {ítems de la fuente}"
  e00–e04.txt  las mismas reglas en inglés, en el mismo orden
  ataques.json ataques y poderes de cada carta (salen de game/cardData del servidor)
  titulos.json título de cada tema; src.json, citas de cada ítem
Uso: python3 scripts/guia-reglas/construir.py
"""
import glob, json, os, re, unicodedata, collections
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..')
J = lambda p: json.load(open(p, encoding='utf8'))
TIT, SRC = J(f'{H}/titulos.json'), J(f'{H}/src.json')
CAT = J(f'{ROOT}/public/data/cards.json')
OMITIR = {59}  # Buried Fossil (Skyridge): esa expansión no está en el juego

def slug(s):
    s = unicodedata.normalize('NFD', s.lower().replace('♀', ' f').replace('♂', ' m')).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.replace("'", '')).strip('-')

def cargar(pref):
    R, c = {}, None
    for f in sorted(glob.glob(f'{H}/{pref}0?.txt')):
        for l in open(f, encoding='utf8'):
            l = l.rstrip()
            if l.startswith('#'): c = int(l[1:]); R[c] = []
            elif l:
                m = re.match(r'- (.+?)(?: \{([\d,]+)\})?$', l)
                R[c].append((m[1], [int(x) for x in m[2].split(',')] if m[2] else []))
    return R
ES, EN = cargar('r'), cargar('e')
for k in ES: assert len(ES[k]) == len(EN[k]), k

# ── Catálogo ──────────────────────────────────────────
# Edición real de cada carta. cards.json dice de qué carpeta sale la imagen, y las de
# Base/Jungle reeditadas en Legendary Collection figuran allí: manda el prefijo del id.
CLASICAS = {c['id']: {'Jungla': 'Jungle'}.get(c['set'], c['set']) for c in J(f'{ROOT}/data/classic-cards.json')}
PREF = {'bs': 'Base Set', 'jg': 'Jungle', 'fo': 'Fossil', 'tr': 'Team Rocket', 'lc': 'Legendary Collection', 'g2': 'Gym Challenge', 'si': 'Southern Islands', 'wp': 'Wizards Promo', 'promo': 'Promo', 'snp': 'Promo'}
for cid, v in CAT.items():
    if v[1] != 'Promo' or cid.startswith('bs_'): v[1] = CLASICAS.get(cid) or PREF.get(cid.split('_')[0].lower(), v[1])
CAT = {k: v for k, v in CAT.items() if v[1] != 'Promo'}  # promos ajenas a Wizards: no están en el compendium

norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
porNombre = collections.defaultdict(list)
for cid, v in CAT.items(): porNombre[norm(v[0])].append((cid, v))
SETS = ['Base Set', 'Jungle', 'Fossil', 'Team Rocket', 'Gym Heroes', 'Gym Challenge', 'Neo Genesis', 'Neo Discovery', 'Neo Revelation', 'Neo Destiny', 'Southern Islands', 'Legendary Collection', 'Wizards Promo']
ALIAS = {'darkdugrio': 'darkdugtrio', 'darkrapidsh': 'darkrapidash', 'mewtwolv60': 'mewtwo', 'kogaskoffinglv15': 'kogaskoffing', 'teamrocketmeowth': 'teamrocketsmeowth', 'nidoranf': 'nidoranfemale', 'darkexeggcutor': 'darkexeggutor', 'darkflaafy': 'darkflaaffy', 'imposteroaksinvention': 'impostorprofessoroaksinvention',  'pokemonbreederfields': 'pokemonbreederfields'}

ATQ = J(f'{H}/ataques.json')
firma = lambda cid: tuple(ATQ.get(cid, []))
tiene = lambda cid, a: bool(a) and norm(a) in [norm(x) for x in firma(cid)]

def buscar(nombre, sets, ataque=None):
    n = norm(nombre); n = ALIAS.get(n, n)
    ops = porNombre.get(n) or ([o for k, v in porNombre.items() if k.startswith(n) and len(k) - len(n) < 3 for o in v] if len(n) > 4 else [])
    if n.startswith('unown'): ops = porNombre.get(n) or porNombre.get('unown' + n[5:]) or ops
    if not ops: return None
    def peso(o):
        s = o[1][1]
        return (0 if s in sets else 1, 0 if tiene(o[0], ataque) else 1, 1 if s == 'Legendary Collection' else 0, 1 if o[0].endswith('_nh') else 0, SETS.index(s) if s in SETS else 99)
    return min(ops, key=peso)

def buscarTodas(nombre, sets, ataque=None):
    """Una carta por cada edición citada («Base Set & Fossil»). Las reediciones de Legendary van a la original."""
    sets = [s for s in sets if s != 'Legendary Collection'] or sets
    out = []
    for s in sets:
        c = buscar(nombre, [s], ataque)
        if c and c[1][1] == s: out.append(c)
    if out and out[0][1][1] == 'Legendary Collection': out = []
    c = buscar(nombre, sets if 'Legendary Collection' not in sets else [], ataque)
    return out or ([c] if c else [])

SECC = [(0, 'erratas'), (7, 'poderes'), (83, 'ataques'), (283, 'unown'), (293, 'entrenadores'), (384, 'energias'), (391, 'generales'), (406, 'equipos')]
secc = lambda i: [s for a, s in SECC if i >= a][-1]
GEN = {7: ('Pokémon Powers en general', 'Pokémon Powers in general'), 283: ('Unown en general', 'Unown in general'), 293: ('Entrenadores en general', 'Trainers in general'),
 384: ('Energías en general', 'Energy in general'), 391: ('Atacar', 'Attacking'), 392: ('La Banca', 'The Bench'), 393: ('Cartas legales, idiomas y reimpresiones', 'Legal cards, languages and reprints'),
 394: ('Armar el mazo', 'Building a deck'), 395: ('Pila de descartes', 'Discard pile'), 396: ('Evolucionar', 'Evolving'), 397: ('Monedas y dados', 'Coins and dice'), 398: ('La mano', 'Your hand'),
 399: ('KO y Premios', 'Knock Outs and Prizes'), 400: ('Retirada', 'Retreating'), 401: ('Barajar', 'Shuffling'), 402: ('Empezar la partida', 'Starting the game'), 403: ('Condiciones Especiales', 'Special Conditions'),
 404: ('Jugar Entrenadores', 'Playing Trainers'), 405: ('Ganar y perder', 'Winning and losing'), 406: ('Juego en equipos en general', 'Team play in general')}
MINUS = {'of', 'the', 'in', 'on', 'with', 'for'}
def titular(s):
    s = re.sub(r'\s+', ' ', s).strip(' .')
    out = []
    for i, w in enumerate(s.lower().split(' ')):
        out.append(w if i and w in MINUS else re.sub(r"(^|[-/(])([a-zà-ÿ])", lambda m: m[1] + m[2].upper(), w))
    s = ' '.join(out)
    for a, b in (('Pokemon', 'Pokémon'), ('Pokedex', 'Pokédex'), ('Esp', 'ESP'), ('Lt. surge', 'Lt. Surge'), ('Xxxxx', 'XXXXX'), ('Mr. fuji', 'Mr. Fuji'), ('Pluspower', 'PlusPower'), ('Step in', 'Step In'), ('Pull in', 'Pull In')): s = re.sub(rf'\b{a}\b', b, s)
    return s
def setsDe(s):
    s = s.replace(':', '').lower().replace('gymchallenge', 'gym challenge').replace('gym heroes', 'gym heroes')
    return [x for x in SETS if x.lower() in s] + (['Team Rocket'] if 'rocket' in s and 'team rocket' not in s else []) + (['Wizards Promo'] if 'promo' in s else [])

# ── Citas ─────────────────────────────────────────────
MES = dict(zip('jan feb mar apr may jun jul aug sep oct nov dec'.split(), 'ene feb mar abr may jun jul ago sep oct nov dic'.split()))
def cita(s, es):
    s = re.sub(r'\s+', ' ', s).strip(' ;')
    if not s: return 'Compendium, sin fecha' if es else 'Compendium, undated'
    s = re.sub(r'\[?https?://\S+\]?', '', s); s = re.sub(r'WotC?Chat', 'WotC Chat', s); s = s.replace('WOtC', 'WotC')
    s = re.sub(r'\b(\d{1,2})-(\d{1,2})-(0[0-4])\b', lambda m: f"{list(MES)[int(m[1]) - 1].title()} {int(m[2])}, 20{m[3]}", s)
    if not es: return s
    s = re.sub(r'\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? ?(\d{1,2}),? ?((?:19|20)\d\d)?', lambda m: f"{int(m[2])} {MES[m[1].lower()]}" + (f" {m[3]}" if m[3] else '') + ', ', s)
    for a, b in ((r'\bQ(?=\d)', 'P'), (r'WotC Chats? Announcements?', 'anuncios del chat de WotC'), (r'Announcements WotC Chat', 'anuncios del chat de WotC'), (r'WotC Chats?', 'chat de WotC'), (r'WotC Rules Team Update', 'actualización del equipo de reglas de WotC'),
                 (r'WotC Pokemon Multiplayer Rules', 'Reglas multijugador de WotC'), (r'Pokemon Master Rules Updates', 'actualización de reglas de WotC'), (r'WotC.s Online Pokemon Rules', ''), (r'\bItem\b', 'punto'), (r'\bafter-', 'tras '), (r'\bpost-', 'tras '), (r'WotC Website', 'sitio de WotC'),
                 (r'mid-point Announc?ement', 'anuncio intermedio'), (r'Original Question', 'pregunta original'), (r'Current Ruling', 'ruling vigente'), (r'\*?latest ruling', 'ruling más reciente'), (r'^Question', 'pregunta'), (r'Last Updated', 'actualizado'), (r'see also', 'mira también'), (r' and ', ' y '), (r' & ', ' y ')):
        s = re.sub(a, b, s)
    return re.sub(r',(?:\s*,)+', ',', re.sub(r'\s+([,;.)])', r'\1', re.sub(r'\s+', ' ', s))).replace(',;', ';').strip(' ,')

# ── Menciones de cartas dentro del texto (se leen en inglés: menos ambiguo) ──
nombres = sorted({v[0] for v in CAT.values()}, key=len, reverse=True)
NO = {'Recall', 'Switch', 'Energy', 'Revive'}
rxN = re.compile(r"(?<![\w'])(" + '|'.join(re.escape(n) for n in nombres) + r")(?![\w-])(?!'s)")
def menciones(t):
    t = t.replace('’', "'")
    return {m for m in rxN.findall(t) if m not in NO} | {f'Unown-{x}' for x in re.findall(r'Unown-([A-Z])\b', t)}

entradas, sinCarta = [], []
for i in sorted(ES):
    if i in OMITIR: continue
    raw = re.sub(r'\[.*?\]', '', TIT[i]).split('//')[0]; s = secc(i); cartas = []
    m = re.match(r'([^(]+)\((.*?)\)?(?:\s\..*)?$', raw.strip())
    if i in GEN: t = GEN[i]
    elif i in (385,): t = ('Energía Oscura y Energía Metal', 'Darkness and Metal Energy')
    else:
        base = raw.split('(')[0]
        t = (titular(base),) * 2
        if i == 296: t = ('Berry, Gold Berry y Miracle Berry', 'Berry, Gold Berry and Miracle Berry')
        if i == 299: t = ("Blaine's Quiz #1, #2 y #3", "Blaine's Quiz #1, #2 and #3")
        if i == 317: t = ('Energy Removal y Super Energy Removal', 'Energy Removal and Super Energy Removal')
        if i == 318: t = ('Energy Retrieval y Super Energy Retrieval', 'Energy Retrieval and Super Energy Retrieval')
        if i == 311: t = ('Devolution Spray y Hyper Devolution Spray', 'Devolution Spray and Hyper Devolution Spray')
        if i == 306: t = ('Clefairy Doll y Mysterious Fossil', 'Clefairy Doll and Mysterious Fossil')
        if i == 315: t = ('Energy Charge y Power Charge', 'Energy Charge and Power Charge')
        if i == 360: t = ('Potion y Super Potion', 'Potion and Super Potion')
        if i == 105: t = ('Conversion 1 y 2', 'Conversion 1 and 2')
    if i not in GEN:
        det = ' '.join(re.findall(r'\(([^)]*)\)?', raw))
        if s in ('erratas', 'entrenadores', 'energias') or (s == 'equipos' and ' - ' not in det):
            b = {296: 'BERRY/GOLD BERRY/MIRACLE BERRY', 299: "BLAINE'S QUIZ #1/BLAINE'S QUIZ #2/BLAINE'S QUIZ #3", 385: 'DARKNESS ENERGY/METAL ENERGY', 421: 'ENTEI', 318: 'ENERGY RETRIEVAL/SUPER ENERGY RETRIEVAL', 315: 'ENERGY CHARGE'}.get(i) or re.sub(r'\([^)]*\)?', '', raw)
            for n in b.split('/'):
                if not n.strip(): continue
                cs = buscarTodas(n, ['Neo Revelation'] if i == 421 else setsDe(det))
                cartas += [c for c in cs if c not in cartas]
                if not cs: sinCarta.append((i, n.strip()))
        else:
            ataque = re.sub(r'\([^)]*\)?', '', raw).strip()
            # La fuente atribuye Tantrum a Dark Primeape, pero el ataque es de Primeape (Jungle)
            d2 = {262: 'Primeape - Jungle Expansion'}.get(i) or det.replace('Neo Revelation', 'Neo: Revelation')
            for trozo in re.split(r'[;,]| et\.? al|(?<=Promo) (?=Lt)', d2):
                trozo = trozo.strip()
                if not trozo or trozo in ('others', '.', '&', '& Promo'): continue
                izq, _, der = trozo.partition(' - ')
                for n in re.split(r',| & ', izq):
                    n = re.sub(r'^(&|and|Promo) ', '', n.strip()).strip()
                    if not n or n.lower() in ('others',): continue
                    cs = buscarTodas(n, setsDe(der or det), ataque)
                    cartas += [c for c in cs if c not in cartas]
                    if not cs: sinCarta.append((i, n))
        if s in ('poderes', 'ataques') and any(tiene(c[0], ataque) for c in cartas):
            cartas = [c for c in cartas if tiene(c[0], ataque)]  # fuera las que en realidad no lo tienen
    entradas.append({'i': i, 's': s, 't': t, 'cartas': cartas})

# Reglas chilenas (fuente: Old School Santiago). Se citan aparte del compendium.
OSS = 'https://oldschoolsantiago.netlify.app/'
CL = [
 (("Metronome de Clefable en Base-Neo", "Clefable's Metronome in Base-Neo"), ['Clefable'], ('Old School Santiago, 23 oct 2026', 'Old School Santiago, Oct 23, 2026'), [
  ("Clefable copia sin pagar los costos que el ataque pide «in order to use this attack». Vale para Blaine's Arcanine, Ponyta, Lt. Surge's Raichu y Typhlosion.", "Clefable copies without paying the costs an attack asks for \"in order to use this attack\". That covers Blaine's Arcanine, Ponyta, Lt. Surge's Raichu and Typhlosion."),
  ("La excepción son los ataques corregidos en Legendary Collection. Si no pagas su requisito, no hacen nada: Charizard, Charmeleon, Charmander, Ninetales, Arcanine y Zapdos de Base Set, y Flareon de Jungle.", "The exception is attacks corrected in Legendary Collection. If you don't meet their requirement, they do nothing: Charizard, Charmeleon, Charmander, Ninetales, Arcanine and Zapdos from Base Set, and Flareon from Jungle."),
  ("En Hall of Fame es distinto: hay que pagar siempre esos costos, porque los textos siguen el formato japonés.", "Hall of Fame is different: you always pay those costs, because its texts follow the Japanese format.")]),
 (("Muk y los poderes al jugar desde la mano", "Muk and powers used when played from the hand"), ['Muk', 'Magby', 'Goop Gas Attack'], ('Regla de la guía Old School Santiago, como se aplica en NEOTCG', 'Old School Santiago guide rule, as applied in NEOTCG'), [
  ("Los poderes que se activan «cuando juegas esta carta desde tu mano» funcionan siempre. No los detienen Toxic Gas, Sputter ni Goop Gas Attack.", "Powers that trigger \"when you play this card from your hand\" always work. Toxic Gas, Sputter and Goop Gas Attack don't stop them.")]),
 (("Sneasel de Neo Genesis", "Neo Genesis Sneasel"), ['Sneasel'], ('Ajuste por defecto de las mesas Base-Neo en NEOTCG', 'Default setting for Base-Neo tables in NEOTCG'), [
  ("Está prohibido por defecto en Base-Neo. En NEOTCG, quien crea la mesa puede permitirlo.", "It's banned by default in Base-Neo. In NEOTCG, whoever creates the table can allow it.")]),
 (("Qué texto manda", "Which text applies"), [], ('Guía Old School Santiago, como se aplica en NEOTCG', 'Old School Santiago guide, as applied in NEOTCG'), [
  ("Base-Neo se juega con las cartas de Base Set a Neo Destiny, el texto en inglés y los rulings del compendium.", "Base-Neo is played with cards from Base Set to Neo Destiny, the English text and the compendium's rulings.")]),
]

# ── Dudas: por sección o por palabras de cada regla ───
DUDAS = [ # id, slug es, slug en, nombre es, nombre en, sección o None, regex sobre el texto en inglés
 ('estados', 'condiciones-especiales', 'special-conditions', 'Condiciones Especiales', 'Special Conditions', None, r'Asleep|Sleep\b|Confus|Paraly|Poison|Burned|\bBurn\b|\bChar\b|Special Condition'),
 ('dano', 'dano-y-contadores', 'damage-and-counters', 'Daño y contadores', 'Damage and counters', None, r'Weakness|Resistance|\bcounters?\b|damage'),
 ('energia', 'energias', 'energy', 'Energías', 'Energy', 'energias', r'Energy'),
 ('evolucion', 'evolucion', 'evolution', 'Evolucionar e involucionar', 'Evolving and devolving', None, r'[Ee]vol|[Dd]evol|Breeder'),
 ('cambio', 'retirada-y-cambios', 'retreat-and-switching', 'Retirada y cambios', 'Retreat and switching', None, r'[Rr]etreat|[Ss]witch|goes to the Bench|on the Bench|to the Bench'),
 ('ko', 'ko-y-premios', 'knock-outs-and-prizes', 'KO y Premios', 'Knock Outs and Prizes', None, r'Knock|Prize|win the game|lose the game'),
 ('bebes', 'bebes', 'babies', 'Bebés', 'Baby Pokémon', None, r'\bBab(?:y|ies)\b'),
 ('monedas', 'monedas', 'coin-flips', 'Monedas', 'Coin flips', None, r'\b[Ff]lip|\bheads\b|\btails\b|\bcoin'),
 ('copiar', 'copiar-ataques', 'copying-attacks', 'Copiar ataques', 'Copying attacks', None, r'[Cc]op(?:y|ies|ied)|Metronome|Sketch|Mirror Move'),
 ('poderes', 'pokemon-powers', 'pokemon-powers', 'Pokémon Powers', 'Pokémon Powers', 'poderes', None),
 ('entrenadores', 'entrenadores', 'trainers', 'Entrenadores y Estadios', 'Trainers and Stadiums', 'entrenadores', None),
 ('ataques', 'ataques', 'attacks', 'Ataques', 'Attacks', 'ataques', None),
 ('generales', 'reglas-generales', 'general-rules', 'Reglas generales y torneos', 'General and tournament rules', 'generales', None),
 ('unown', 'unown', 'unown', 'Unown', 'Unown', 'unown', None),
 ('equipos', 'juego-en-equipos', 'team-play', 'Juego en equipos', 'Team play', 'equipos', None),
 ('erratas', 'erratas', 'errata', 'Erratas', 'Errata', 'erratas', None),
 ('chile', 'base-neo-chileno', 'base-neo-chile', 'Base-Neo Chileno', 'Base-Neo Chile', 'chile', None),
]
SECNOM = {'erratas': ('Errata', 'Errata'), 'poderes': ('Pokémon Power', 'Pokémon Power'), 'ataques': ('Ataque', 'Attack'), 'unown': ('Unown', 'Unown'), 'entrenadores': ('Entrenador', 'Trainer'), 'energias': ('Energía', 'Energy'), 'generales': ('Regla general', 'General rule'), 'equipos': ('En equipos', 'Team play'), 'chile': ('Base-Neo Chileno', 'Base-Neo Chile')}

# Cada carta se identifica por nombre + edición + ataques: Entei promocional y los dos Entei
# de Neo Revelation son tres cartas. El slug lleva la edición sólo si el nombre se repite, y
# el ataque o poder propio si se repite dentro de la misma edición.
usadas = {}
def usar(c): k = (c[1][0], c[1][1], firma(c[0])); usadas.setdefault(k, c); return k
for e in entradas: e['k'] = [usar(c) for c in e['cartas']]
CLC = [[usar(c) for c in (buscar(n, []) for n in cs) if c] for _t, cs, _f, _r in CL]
def mencion(nombre):
    """Ediciones a las que apunta un nombre suelto: las que ya son tema de la guía o, si no, la primera."""
    ks = sorted(k for k in temas_de if k[0] == nombre)
    if ks: return ks
    c = buscar(nombre, [])
    return [usar(c)] if c else []
temas_de = set(usadas)
MENC = {(i, j): sorted({k for n in menciones(t) for k in mencion(n)}) for i in EN for j, (t, _) in enumerate(EN[i]) if i not in OMITIR}
MENCL = {(a, j): sorted({k for n in menciones(r[1]) for k in mencion(n)}) for a, (_t, _c, _f, rs) in enumerate(CL) for j, r in enumerate(rs)}
veces = collections.Counter(k[0] for k in usadas)
def propio(k):
    otras = [x for x in usadas if x[:2] == k[:2] and x != k]
    return next((a for a in k[2] if all(a not in o[2] for o in otras)), '') if otras else ''
SL = {k: slug(k[0]) + (f'-{slug(k[1])}' if veces[k[0]] > 1 else '') + (f'-{slug(propio(k))}' if propio(k) else '') for k in usadas}
assert len(set(SL.values())) == len(SL)

def construir(l):
    E, vistos = [], collections.Counter()
    def poner(tid, s, titulo, cs, reglas):
        base = slug(titulo) if s not in ('equipos', 'erratas') else f'{slug(titulo)}-{slug(SECNOM[s][l])}'
        vistos[base] += 1; a = base if vistos[base] == 1 else f'{base}-{vistos[base]}'
        E.append({'a': a, 's': s, 't': titulo, 'c': cs, 'r': reglas})
    for e in entradas:
        i = e['i']; cs = [SL[k] for k in e['k']]; reglas = []
        for j, ((tes, it), (ten, _)) in enumerate(zip(ES[i], EN[i])):
            d = [k for k, *_x, sec, rx in DUDAS if rx and re.search(rx, ten)]
            mm = sorted({SL[k] for k in MENC[i, j]} - set(cs))
            f = []
            for x in it:
                z = cita(SRC[i][x - 1], l == 0)
                if z not in f: f.append(z)
            reglas.append({'x': tes if l == 0 else ten, 'd': d, 'm': mm, 'f': f})
        poner(i, e['s'], e['t'][l], cs, reglas)
    for a, (t, _cs, f, rs) in enumerate(CL):
        cc = [SL[k] for k in CLC[a]]
        poner(None, 'chile', t[l], cc, [{'x': r[l], 'd': [k for k, *_x, sec, rx in DUDAS if rx and re.search(rx, r[1])], 'm': sorted({SL[k] for k in MENCL[a, j]} - set(cc)), 'f': [f[l]]} for j, r in enumerate(rs)])
    return E

os.makedirs(f'{ROOT}/data/reglas', exist_ok=True); fin = {}
for l, code in ((0, 'es'), (1, 'en')):
    E = construir(l); n = collections.Counter(); cu = collections.Counter()
    for e in E:
        for r in e['r']:
            for d in r['d']: n[d] += 1
            for m in set(e['c']) | set(r['m']): cu[m] += 1
        for k, *_x, sec, rx in DUDAS:
            if sec == e['s']: n[k] += sum(1 for r in e['r'] if k not in r['d'])
    dudas = [{'id': k, 'slug': (a, b)[l], 'alt': (b, a)[l], 'n': (ne, nn)[l], 's': sec, 'q': n[k]} for k, a, b, ne, nn, sec, rx in DUDAS]
    cartas = {SL[k]: {'n': k[0], 'id': c[0], 'k': c[1][2][0], 'set': slug(k[1]), **({'v': propio(k)} if propio(k) else {}), 'q': cu[SL[k]]} for k, c in sorted(usadas.items(), key=lambda x: (SETS.index(x[0][1]), x[0][0])) if cu[SL[k]]}
    eds = [{'id': slug(x), 'n': {'Wizards Promo': ('Promos Wizards', 'Wizards Promos')[l]}.get(x, x)} for x in SETS if any(c['set'] == slug(x) for c in cartas.values())]
    out = {'dudas': dudas, 'secciones': {k: v[l] for k, v in SECNOM.items()}, 'ediciones': eds, 'cartas': cartas, 'temas': E}
    json.dump(out, open(f'{ROOT}/data/reglas/{code}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    fin[code] = [d['slug'] for d in dudas]
    print(code, len(E), 'temas', sum(len(e['r']) for e in E), 'reglas', len(cartas), 'cartas', os.path.getsize(f'{ROOT}/data/reglas/{code}.json') // 1024, 'KB', dict(n))
chocan = set(fin['es'] + fin['en']) & set(cartas)
print('choques', chocan)
chocan |= set(fin['es'] + fin['en']) & {slug(k[0]) for k in usadas}
json.dump({**fin, 'cartas': sorted(cartas)}, open(f'{ROOT}/data/reglas/slugs.json', 'w'), separators=(',', ':'))
if sinCarta: print('sin carta en el catálogo:', sinCarta)
