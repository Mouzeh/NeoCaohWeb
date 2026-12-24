#!/usr/bin/env python3
"""Excel con las cartas que tiene (marcadas) y las que le faltan a un jugador de NeoTCG.

Uso: npm run cartas-jugador                  (pregunta el nombre)
     npm run cartas-jugador -- Deliriumtz    (directo)
Deja el archivo en ~/Downloads. Sólo LEE la base de producción (fly ssh, readonly).
Necesita `fly` con sesión iniciada. La primera vez instala XlsxWriter en ~/.cache/neotcg-excel.
"""
import base64, datetime, json, os, re, subprocess, sys
from pathlib import Path

VENV = Path.home() / '.cache/neotcg-excel'
try:
    import xlsxwriter
except ImportError:
    py = VENV / 'bin/python'
    if Path(sys.prefix) == VENV: sys.exit('No se pudo cargar XlsxWriter: borra ~/.cache/neotcg-excel y prueba de nuevo.')
    if subprocess.run([py, '-c', 'import xlsxwriter'], capture_output=True).returncode if py.exists() else True:
        print('Preparando (sólo la primera vez)…')
        subprocess.run([sys.executable, '-m', 'venv', VENV], check=True)
        subprocess.run([py, '-m', 'pip', '-q', '--disable-pip-version-check', 'install', 'XlsxWriter'], check=True)
    os.execv(py, [str(py), __file__, *sys.argv[1:]])

# Corre dentro del servidor. Cada carta sale una sola vez, en su edición de origen:
# Base Set y Jungla por su lista oficial; el resto, por su archivo de cardData.
# Fuera: buzzap_* (fichas de combate) y arg_promos (sólo para mazos, no se coleccionan).
REMOTE = r'''
const say = console.log; console.log = () => {};
const D = require('/app/node_modules/better-sqlite3');
const db = new D('/data/tcg_neo.db', { readonly: true });
const name = Buffer.from('__NAME__', 'base64').toString();
const out = o => say('@@' + JSON.stringify(o));
const u = db.prepare('SELECT id, username FROM users WHERE username = ? COLLATE NOCASE').get(name);
if (!u) out({ similar: db.prepare("SELECT username FROM users WHERE instr(lower(username), lower(?)) > 0 ORDER BY username LIMIT 10").all(name.slice(0, 5)).map(r => r.username) });
else {
  const G = '/app/game/', cd = require(G + 'cardData'), cs = require(G + 'sets/classicSets');
  const PROMO = 'Secret Neo PROMO';
  const files = [['Fossil','fossil','fossil'],['Team Rocket','team_rocket','team_rocket'],['Gym Heroes','gym_heroes','gym_heroes'],
    ['Gym Challenge','gym_challenge','gym_challenge'],['Legendary Collection','legendary_collection','legendary_collection'],
    ['Neo Genesis','neo_genesis','neo_genesis'],['Neo Discovery','neo_discovery','neo_discovery'],['Neo Revelation','neo_revelation','neo_revelation'],
    ['Neo Destiny','neo_destiny','neo_destiny'],['Southern Islands','southern_islands','promos'],['Wizards Promos','wizards_promos','promos'],[PROMO,'secret_neo_promo','promos']];
  const seen = new Set(), cards = [];
  const add = (set, ed, id, number, rarity) => {
    const c = cd[id]; if (!c || seen.has(id)) return; seen.add(id);
    cards.push({ id, set, ed, name: c.name, number: String(number ?? c.number ?? ''), rarity: rarity || c.rarity || '', type: c.type, ptype: c.pokemon_type || c.energy_type || '' });
  };
  for (const [n, id, r] of cs.BASE_SET) add('Base Set', 'base_set', id, n + '/102', r);
  for (const [n, id, r] of cs.JUNGLE) add('Jungle', 'jungle', id, n + '/64', r);
  const promos = ['sneasel_alt', 'elekid_promo', 'steelix_promo', 'feraligatr_promo', 'meganium_promo'];
  for (const [set, f, ed] of files) {
    const ids = Object.keys(require(G + 'cardData/' + f)).filter(i => !promos.includes(i));
    if (set === PROMO) ids.unshift(...promos);
    if (set === 'Fossil') ids.push('fo_ditto');
    if (set !== PROMO) ids.sort((a, b) => (parseInt(cd[a]?.number) || 999) - (parseInt(cd[b]?.number) || 999));
    for (const id of ids) add(set, ed, id);
  }
  const map = (sql, ...a) => Object.fromEntries(db.prepare(sql).all(...a).map(r => [r.k, r.v]));
  out({ user: u.username, cards,
    inv: map('SELECT card_id k, quantity v FROM inventory WHERE player_id = ? AND quantity > 0', u.id),
    gts: map("SELECT card_id k, COUNT(*) v FROM gts_listings_v2 WHERE seller_id = ? AND status = 'active' GROUP BY card_id", u.id),
    released: map('SELECT edition k, released v FROM release_editions') });
}
'''

RARITY = {'COMMON': 'Común', 'UNCOMMON': 'Poco común', 'RARE': 'Rara', 'RARE_HOLO': 'Rara holo', 'HOLO_RARE': 'Rara holo', 'ULTRA_RARE': 'Ultra rara'}
TYPE = {'FIRE': 'Fuego', 'WATER': 'Agua', 'GRASS': 'Planta', 'LIGHTNING': 'Eléctrico', 'PSYCHIC': 'Psíquico', 'FIGHTING': 'Lucha',
        'COLORLESS': 'Incoloro', 'DARKNESS': 'Oscuridad', 'METAL': 'Metal'}


def fetch(name):
    js = base64.b64encode(REMOTE.replace('__NAME__', base64.b64encode(name.encode()).decode()).encode()).decode()
    cmd = f"node -e \"eval(Buffer.from('{js}','base64').toString())\""
    try:
        r = subprocess.run(['fly', 'ssh', 'console', '-a', 'caoh-tcg', '-C', cmd], capture_output=True, text=True, timeout=90)
    except FileNotFoundError: sys.exit('Falta el comando `fly`.')
    except subprocess.TimeoutExpired: sys.exit('El servidor no respondió en 90 s.')
    line = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
    if not line: sys.exit(f'No se pudo leer el servidor (¿`fly auth login`?):\n{(r.stderr or r.stdout)[-800:]}')
    return json.loads(line[2:])


def kind(c):
    if c['type'] == 'TRAINER': return 'Entrenador'
    if c['type'] == 'ENERGY': return 'Energía'
    return TYPE.get(c['ptype'], c['ptype'].title())


def build(d, path):
    today = datetime.date.today()
    wb = xlsxwriter.Workbook(path)
    wb.set_calc_mode('auto')
    F = lambda **k: wb.add_format({'font_name': 'Arial', 'font_size': 10, 'valign': 'vcenter', **k})
    txt, mid, pct = F(), F(align='center'), F(align='center', num_format='0%')
    head = F(bold=True, font_color='white', bg_color='#1F2A44', align='center')
    title, note = F(bold=True, font_size=16), F(font_color='#666666')
    tot, totp = F(bold=True, align='center', top=1), F(bold=True, align='center', top=1, num_format='0%')
    green = wb.add_format({'bg_color': '#C6EFCE', 'font_color': '#006100'})

    cards, inv, gts = d['cards'], d['inv'], d['gts']
    onsale = lambda c: d['released'].get(c['ed'], 1) == 1
    sets = list(dict.fromkeys(c['set'] for c in cards))
    sale = {c['set']: onsale(c) for c in cards}
    sets.sort(key=lambda s: not sale[s])                       # primero las que ya salieron
    cards = sorted(cards, key=lambda c: sets.index(c['set']))
    qty = lambda c: inv.get(c['id'], 0)
    have = {s: sum(qty(c) > 0 for c in cards if c['set'] == s) for s in sets}
    size = {s: sum(c['set'] == s for c in cards) for s in sets}

    res, all_, mis = (wb.add_worksheet(n) for n in ('Resumen', 'Todas las cartas', 'Le faltan'))
    last = len(cards) + 1

    # ── Resumen ──
    res.hide_gridlines(2)
    res.write('A1', f'Cartas de {d["user"]}', title)
    res.write('A2', f'NeoTCG · datos del {today:%d-%m-%Y} · cada carta distinta cuenta una vez', note)
    for i, h in enumerate(['Edición', 'Total', 'Tiene', 'Le faltan', 'Avance', 'Ya salió']): res.write(3, i, h, head)
    for r, s in enumerate(sets, 5):
        res.write(f'A{r}', s, txt)
        res.write_formula(f'B{r}', f"=COUNTIF('Todas las cartas'!$B$2:$B${last},A{r})", mid, size[s])
        res.write_formula(f'C{r}', f"=COUNTIFS('Todas las cartas'!$B$2:$B${last},A{r},'Todas las cartas'!$G$2:$G${last},\">0\")", mid, have[s])
        res.write_formula(f'D{r}', f'=B{r}-C{r}', mid, size[s] - have[s])
        res.write_formula(f'E{r}', f'=IF(B{r}=0,0,C{r}/B{r})', pct, have[s] / size[s])
        res.write(f'F{r}', 'Sí' if sale[s] else 'Todavía no', mid)
    end = 4 + len(sets); H, T = sum(have.values()), len(cards)
    res.write(end, 0, 'TOTAL', F(bold=True, top=1))
    for col, v in (('B', T), ('C', H), ('D', T - H)): res.write_formula(f'{col}{end+1}', f'=SUM({col}5:{col}{end})', tot, v)
    res.write_formula(f'E{end+1}', f'=IF(B{end+1}=0,0,C{end+1}/B{end+1})', totp, H / T)
    res.write(end, 5, '', tot)
    res.conditional_format(f'E5:E{end}', {'type': 'data_bar', 'bar_color': '#8FD19E', 'bar_solid': True, 'min_type': 'num', 'max_type': 'num', 'min_value': 0, 'max_value': 1})
    res.write(end + 2, 0, '«Ya salió» indica si la edición está liberada en la tienda del juego.', note)
    res.write(end + 3, 0, 'Las copias publicadas en el GTS no se suman a la cantidad; esas cartas llevan una nota.', note)
    res.set_column('A:A', 26); res.set_column('B:F', 13)

    # ── Todas (las que tiene, marcadas) ──
    cols = ['¿La tiene?', 'Edición', 'N.º', 'Carta', 'Rareza', 'Tipo', 'Cantidad', 'Nota']
    nota = lambda c: f'{gts[c["id"]]} en el GTS' if c['id'] in gts else ''
    all_.write_row(0, 0, cols, head)
    for r, c in enumerate(cards, 2):
        all_.write_formula(f'A{r}', f'=IF(G{r}>0,"✔","")', mid, '✔' if qty(c) else '')
        for col, v, f in (('B', c['set'], txt), ('C', c['number'], mid), ('D', c['name'], txt), ('E', RARITY.get(c['rarity'], '—'), txt), ('F', kind(c), txt), ('H', nota(c), txt)):
            all_.write_string(f'{col}{r}', v, f)
        all_.write_number(f'G{r}', qty(c), mid)
    all_.conditional_format(f'A2:H{last}', {'type': 'formula', 'criteria': '=$G2>0', 'format': green})
    all_.autofilter(0, 0, last - 1, 7)

    # ── Le faltan ──
    miss = [c for c in cards if not qty(c)]
    mis.write_row(0, 0, ['Edición', 'N.º', 'Carta', 'Rareza', 'Tipo', 'Ya salió', 'Nota'], head)
    for r, c in enumerate(miss, 1):
        for i, (v, f) in enumerate([(c['set'], txt), (c['number'], mid), (c['name'], txt), (RARITY.get(c['rarity'], '—'), txt), (kind(c), txt), ('Sí' if onsale(c) else 'Todavía no', mid), (nota(c), txt)]):
            mis.write_string(r, i, v, f)
    if miss: mis.autofilter(0, 0, len(miss), 6)

    for ws, w in ((all_, (12, 22, 10, 32, 13, 13, 11, 14)), (mis, (22, 10, 32, 13, 13, 12, 14))):
        ws.freeze_panes(1, 0); ws.set_landscape(); ws.fit_to_pages(1, 0); ws.repeat_rows(0)
        for i, x in enumerate(w): ws.set_column(i, i, x)
    wb.close()

    lost = sorted(set(inv) - {c['id'] for c in cards})
    if lost: print('⚠ Tiene cartas que no están en el catálogo del Excel:', ', '.join(lost))
    print(f'{d["user"]}: tiene {H} de {T} cartas distintas; le faltan {T - H}.')
    for s in sets:
        if sale[s] or have[s]: print(f'  {s}: {have[s]}/{size[s]}')
    print(f'→ {path}')


def main():
    try: name = ' '.join(sys.argv[1:]).strip() or input('Nombre del jugador: ').strip()
    except (EOFError, KeyboardInterrupt): sys.exit('\nCancelado.')
    if not name: sys.exit('Falta el nombre del jugador.')
    d = fetch(name)
    if 'similar' in d:
        sys.exit(f'No existe el jugador «{name}».' + (f' Parecidos: {", ".join(d["similar"])}' if d['similar'] else ''))
    safe = re.sub(r'[^\w .-]', '_', d['user'])
    build(d, str(Path.home() / 'Downloads' / f'Cartas {safe} {datetime.date.today():%Y-%m-%d}.xlsx'))


main()
