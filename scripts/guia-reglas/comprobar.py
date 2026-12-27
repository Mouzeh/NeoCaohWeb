import json,re,sys,glob
src=json.load(open('src.json')); top=json.load(open('titulos.json'))
R={};cur=None
for f in sorted(glob.glob('r*.txt')):
    for l in open(f):
        l=l.rstrip('\n')
        if not l.strip(): continue
        m=re.match(r'#(\d+)\s*$',l)
        if m: cur=int(m[1]); assert cur not in R,cur; R[cur]=[]; continue
        m=re.match(r'- (.+?) \{([\d,]+)\}$',l)
        if not m: print('MAL FORMATO',f,cur,l[:80]); continue
        R[cur].append((m[1],[int(x) for x in m[2].split(',')]))
miss=0
for k in sorted(R):
    n=len(src[k]); u={i for _,c in R[k] for i in c}
    if u!=set(range(1,n+1)): miss+=1; print('FALTA' ,k,top[k].split('\n')[0][:50],'sin cubrir',sorted(set(range(1,n+1))-u),'sobran',sorted(u-set(range(1,n+1))))
print('temas',len(R),'hasta',max(R),'faltan temas',[k for k in range(max(R)) if k not in R],'reglas',sum(map(len,R.values())))
