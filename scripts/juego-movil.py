#!/usr/bin/env python3
"""Versión web para teléfonos (PWA de iPhone): NeoTcgMac.movil.pck

El navegador carga el .pck entero en RAM y Safari cierra la página si se pasa. Este script
arma un segundo .pck liviano desde una COPIA del proyecto (~/.neotcg-movil) y parcha la
exportación web para que sólo los teléfonos lo usen; el escritorio sigue con el normal.
  cartas: hasta 640 px, calidad 0.75 · resto de imágenes grandes: misma medida, más compresión
  música: primeros 45 s en bucle (Godot web la descomprime entera en memoria)
Uso: juego-movil.py <carpeta de la exportación web>   (lo llama subir-juego.sh)
"""
import os, re, subprocess, sys
from pathlib import Path

GODOT = os.path.expanduser('~/Downloads/Godot.app/Contents/MacOS/Godot')
SRC = Path.home() / 'pokemon-tcg'
TMP = Path.home() / '.neotcg-movil'
OUT = Path(sys.argv[1])
PCK = 'NeoTcgMac.movil.pck'
PIXEL = ('events/pichu', 'events/navidad', 'gym/rio', 'assets/iconos', 'assets/fonts', 'assets/models')
MUSIC = [*(SRC / 'assets/sounds/music').glob('*.mp3'), SRC / 'assets/sounds/events/quiz.mp3', SRC / 'assets/sounds/events/academy_quiz.mp3']
SECS = 45

def setp(t, k, v):
    r = re.sub(rf'(?m)^{re.escape(k)}=.*$', f'{k}={v}', t)
    return r if re.search(rf'(?m)^{re.escape(k)}=', r) else r.rstrip('\n') + f'\n{k}={v}\n'

def movil(rel, img, t):
    """.import de la imagen para el teléfono"""
    if 'importer="texture"' not in t or not rel.startswith('assets/') or any(p in rel for p in PIXEL): return t
    m = re.search(r'(?m)^compress/mode=(\d)', t)
    if rel.endswith('.svg.import') or not m or m[1] not in '01': return t
    if rel.startswith('assets/cards/'):
        return setp(setp(setp(t, 'compress/mode', 1), 'compress/lossy_quality', 0.75), 'process/size_limit', 640)
    if img.stat().st_size < 60_000: return t
    return setp(setp(t, 'compress/mode', 1), 'compress/lossy_quality', 0.75)

# 1. Copia del proyecto (la 1ª vez con sus texturas ya importadas; clon APFS: no ocupa el doble)
TMP.mkdir(exist_ok=True)
if not (TMP / '.godot').exists(): subprocess.run(['cp', '-Rc', SRC / '.godot', TMP / '.godot'], check=True)
ex = ['.git', '.godot', '_shot', '*.import', '/assets/sounds/music/*.mp3', '/assets/sounds/events/quiz.mp3', '/assets/sounds/events/academy_quiz.mp3']
subprocess.run(['rsync', '-a', '--delete', *[f'--exclude={e}' for e in ex], f'{SRC}/', f'{TMP}/'], check=True)

# 2. .import: sólo se reescriben los que cambian (y se borra su textura para que se reimporte)
changed = 0; keep = set()
for d, ds, fs in os.walk(SRC):
    ds[:] = [x for x in ds if x not in ('.git', '.godot', '_shot')]
    for f in fs:
        if not f.endswith('.import'): continue
        p = Path(d) / f; rel = str(p.relative_to(SRC)); img = p.with_suffix('')
        if not img.exists(): continue
        keep.add(rel)
        orig = p.read_text(); t = movil(rel, img, orig); dst = TMP / rel
        if dst.exists() and dst.read_text() == t: continue
        # La 1ª vez, lo que queda igual sirve tal cual viene importado
        fresh = not dst.exists() and t == orig
        dst.parent.mkdir(parents=True, exist_ok=True); dst.write_text(t)
        if fresh: continue
        changed += 1
        for q in re.findall(r'"res://(\.godot/imported/[^"]+)"', t):
            (TMP / q).unlink(missing_ok=True)
            (TMP / re.sub(r'\.[^.]+$', '.md5', q)).unlink(missing_ok=True)
for p in TMP.rglob('*.import'):
    if '.godot' not in p.parts and str(p.relative_to(TMP)) not in keep: p.unlink()

# 3. Música corta
for m in MUSIC:
    dst = TMP / m.relative_to(SRC)
    if dst.exists() and dst.stat().st_mtime >= m.stat().st_mtime: continue
    dst.parent.mkdir(parents=True, exist_ok=True)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', m]))
    n = min(dur, SECS)
    fade = ['-af', f'afade=t=out:st={n - 1.5}:d=1.5'] if dur > SECS else []
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', m, '-t', str(n), *fade, '-b:a', '112k', '-map_metadata', '-1', '-vn', dst], check=True)

# 4. Importar y exportar el .pck
print(f'  {changed} imágenes por reimportar…', flush=True)
def godot(*a): return subprocess.run([GODOT, '--headless', '--path', TMP, *a], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
godot('--import')
out = (OUT / PCK).resolve(); out.unlink(missing_ok=True)
godot('--export-pack', 'Web', out)
if not out.exists(): sys.exit('⛔ No se generó ' + PCK)
size = out.stat().st_size
normal = (OUT / 'NeoTcgMac.pck').stat().st_size
if not normal * 0.2 < size < normal * 0.8: sys.exit(f'⛔ Tamaño raro del .pck móvil: {size / 1e6:.0f} MB (normal {normal / 1e6:.0f})')

# 5. Parchar la exportación (si Godot cambia estos textos, se corta aquí sin publicar)
def patch(name, *pairs):
    p = OUT / name; t = p.read_text()
    if 'neoMovil' in t: return
    for a, b in pairs:
        if t.count(a) != 1: sys.exit(f'⛔ {name}: no encuentro «{a[:60]}»')
        t = t.replace(a, b)
    p.write_text(t)

patch('NeoTcgMac.html', ('const engine = new Engine(GODOT_CONFIG);', f'''window.neoMovil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (window.neoMovil) {{
	GODOT_CONFIG['mainPack'] = '{PCK}';
	GODOT_CONFIG['fileSizes']['{PCK}'] = {size};
}}
const engine = new Engine(GODOT_CONFIG);'''))

# Al cargar, el .pck llegaba a estar dos veces en memoria: en teléfonos se llena un solo
# búfer ya reservado y el sistema de archivos lo usa sin copiarlo.
patch('NeoTcgMac.js',
 ('			const tr = getTrackedResponse(response, tracker[file]);', '''			if (window.neoMovil && !raw && fileSize) {
				return neoFill(response, tracker[file], fileSize);
			}
			const tr = getTrackedResponse(response, tracker[file]);'''),
 ('	function loadFetch(file, tracker, fileSize, raw) {', '''	async function neoFill(response, status, fileSize) {
		const reader = response.body.getReader();
		let buf = new Uint8Array(fileSize);
		let n = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (done) { break; }
			if (n + value.length > buf.length) {
				const bigger = new Uint8Array(n + value.length + 8388608);
				bigger.set(buf.subarray(0, n));
				buf = bigger;
			}
			buf.set(value, n);
			n += value.length;
			status.loaded = n;
		}
		status.done = true;
		return n === buf.length ? buf.buffer : buf.slice(0, n).buffer;
	}

	function loadFetch(file, tracker, fileSize, raw) {'''),
 ('FS.writeFile(path,new Uint8Array(buffer))}', 'FS.writeFile(path,new Uint8Array(buffer),{canOwn:!!window.neoMovil})}'))

# Caché: cada equipo guarda sólo el .pck que usa
patch('NeoTcgMac.service.worker.js',
 ('FULL_CACHE.some((v) => v === local)', f"(local === '{PCK}' || FULL_CACHE.some((v) => v === local))  /* neoMovil */"),
 ('FULL_CACHE.map((name) => cache.match(name))', f"FULL_CACHE.map(async (name) => (await cache.match(name)) || (name === 'NeoTcgMac.pck' ? cache.match('{PCK}') : undefined))"))
# Cloudflare guarda las imágenes varias horas: con la huella en la dirección, el ícono y la
# imagen de carga cambian apenas se publica
import hashlib
for name in ('NeoTcgMac.html', 'NeoTcgMac.manifest.json'):
    p = OUT / name; t = p.read_text()
    def huella(m):
        f = OUT / m[1]
        return f'"{m[1]}?v={hashlib.md5(f.read_bytes()).hexdigest()[:8]}"' if f.exists() else m[0]
    p.write_text(re.sub(r'"(NeoTcgMac\.[\w.-]*png)"', huella, t))
print(f'  ✓ {PCK}: {size / 1e6:.0f} MB (normal: {normal / 1e6:.0f} MB)')
