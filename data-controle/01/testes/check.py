import json, numpy as np, itertools, collections
from scipy.optimize import linprog, milp, LinearConstraint, Bounds
import sys
P=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'probs.json')); R=json.load(open(sys.argv[2] if len(sys.argv)>2 else 'res.json'))
def split(p):
    A=np.array(p['A'],float); b=np.array(p['b'],float); ops=p['ops']
    Aub=[];bub=[];Aeq=[];beq=[]
    for a,bi,o in zip(A,b,ops):
        if o=='<=': Aub.append(a);bub.append(bi)
        elif o=='>=': Aub.append(-a);bub.append(-bi)
        else: Aeq.append(a);beq.append(bi)
    f=lambda M: np.array(M) if M else None
    return f(Aub),f(bub),f(Aeq),f(beq)
def feas(p,x,tol=1e-6):
    x=np.array(x,float)
    if (x<-tol).any(): return False
    for a,bi,o in zip(p['A'],p['b'],p['ops']):
        l=np.dot(a,x); t=tol*max(1,abs(bi))
        if o=='<=' and l>bi+t: return False
        if o=='>=' and l<bi-t: return False
        if o=='=' and abs(l-bi)>t: return False
    return True
obj=lambda p,x: float(np.dot(p['c'],x))
st={0:'optimal',2:'infeasible',3:'unbounded'}
fails=collections.defaultdict(list); stats=collections.Counter(); fam=collections.Counter()
for p,r in zip(P,R):
    i=r['idx']; fam[(p['fam'],r.get('status'))]+=1
    if 'err' in r: fails['erro'].append(i); continue
    sg=1 if p['type']=='min' else -1
    Aub,bub,Aeq,beq=split(p)
    L=linprog(sg*np.array(p['c'],float),A_ub=Aub,b_ub=bub,A_eq=Aeq,b_eq=beq,method='highs')
    ref=st.get(L.status,'other'); stats['total']+=1
    if ref!=r['status']: fails['status'].append((i,ref,r['status'])); continue
    stats['status_ok']+=1
    if ref!='optimal': continue
    zr=sg*L.fun; z=r['z']
    if abs(z-zr)>1e-6*max(1,abs(zr)): fails['z'].append((i,zr,z)); continue
    if not feas(p,r['x']) or abs(obj(p,r['x'])-z)>1e-6*max(1,abs(z)): fails['x'].append(i); continue
    stats['z_ok']+=1
    # soluções alternativas
    for a in r['alts']:
        if not feas(p,a['x']) or abs(obj(p,a['x'])-zr)>1e-6*max(1,abs(zr)): fails['alt_invalida'].append(i)
    # face ótima tem mais de um ponto?
    n=len(p['c']); Aeq2=np.vstack([Aeq,np.array(p['c'])]) if Aeq is not None else np.array([p['c']],float)
    beq2=np.append(beq,zr) if beq is not None else np.array([zr])
    multi=False
    for j in range(n):
        for s in (1,-1):
            e=np.zeros(n); e[j]=s
            L2=linprog(e,A_ub=Aub,b_ub=bub,A_eq=Aeq2,b_eq=beq2,method='highs')
            if L2.status==3: multi=True
            elif L2.status==0 and abs(L2.x[j]-r['x'][j])>1e-6: multi=True
            elif L2.status==2: pass
        if multi: break
    det=bool(r['alts']) or r['ray']
    stats['multi_ref']+=multi; stats['multi_det']+=det
    if multi and not det: fails['multipla_nao_detectada'].append(i)
    if det and not multi: fails['multipla_falsa'].append(i)
    # dual
    if r['dual']['status']!='optimal' or abs(r['dual']['z']-zr)>1e-6*max(1,abs(zr)): fails['dual'].append((i,zr,r['dual']))
    else:
        pi=np.array(r['price']); A=np.array(p['A'],float); c=np.array(p['c'],float)
        ok=abs(pi@np.array(p['b'])-zr)<1e-6*max(1,abs(zr))
        red=c-A.T@pi
        ok&= (red>=-1e-6).all() if p['type']=='min' else (red<=1e-6).all()
        for v,o in zip(pi,p['ops']):
            pos = (o=='>=') if p['type']=='min' else (o=='<=')
            if o!='=' and ((pos and v<-1e-6) or (not pos and v>1e-6)): ok=False
        if not ok: fails['preco_sombra'].append(i)
        else: stats['dual_ok']+=1
    # inteira
    integ=np.ones(n); cons=[]
    if Aub is not None: cons.append(LinearConstraint(Aub,-np.inf,bub))
    if Aeq is not None: cons.append(LinearConstraint(Aeq,beq,beq))
    M=milp(sg*np.array(p['c'],float),constraints=cons,integrality=integ,bounds=Bounds(0,np.inf),options={'time_limit':10})
    if M.status==0:
        zi=sg*M.fun
        if r['bb'] is None and r['bbTrunc']: stats['int_interrompida']+=1
        elif r['bb'] is None: fails['inteira_nao_achou'].append((i,zi,r['bbTrunc']))
        elif r['bbTrunc'] and abs(r['bb']['z']-zi)>1e-6*max(1,abs(zi)): stats['int_interrompida_subotima']+=1
        elif abs(r['bb']['z']-zi)>1e-6*max(1,abs(zi)) or not feas(p,r['bb']['x']) or any(abs(v-round(v))>1e-9 for v in r['bb']['x']): fails['inteira_errada'].append((i,zi,r['bb'],r['bbTrunc']))
        else: stats['int_ok']+=1
    elif M.status==2 or (M.status==1 and 'infeasible' in M.message.lower()):
        if r['bb'] is not None: fails['inteira_falsa'].append(i)
        else: stats['int_ok']+=1
    else: stats['int_ref_'+str(M.status)]+=1
    stats['bb_trunc']+=bool(r['bbTrunc'])
    # arredondamento (independente)
    x=r['x']; near=[int(np.floor(v+0.5)) for v in x]
    if near!=r['round']['nearest'] or feas(p,near)!=r['round']['nf']: fails['arred_mais_proximo'].append(i)
    best=None
    for combo in itertools.product(*[sorted({int(np.floor(v+1e-9)),int(np.ceil(v-1e-9))}) for v in x]):
        if feas(p,combo):
            zc=obj(p,combo)
            if best is None or (zc<best-1e-9 if p['type']=='min' else zc>best+1e-9): best=zc
    rb=r['round']['best']
    if (best is None)!=(rb is None) or (best is not None and abs(best-rb['z'])>1e-6): fails['arred_melhor'].append(i)
    else: stats['round_ok']+=1
print('ESTATISTICAS',dict(stats))
print('FAMILIAS',dict(fam))
for k,v in fails.items(): print('FALHA',k,len(v),v[:6])
json.dump({k:v for k,v in fails.items()},open('fails.json','w'),default=str)
