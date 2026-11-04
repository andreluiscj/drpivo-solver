import json, random
random.seed(2026)
probs=[]
def r1(a,b): return round(random.uniform(a,b),1)
# 1) parecidos com a radioterapia: 2 variáveis, 3 restrições, decimais, sinais mistos
for k in range(2500):
    m=random.choice([2,3,3,4])
    probs.append(dict(fam='radio',type=random.choice(['min','min','max']),c=[r1(0.1,1) for _ in range(2)],
        A=[[r1(0,1) for _ in range(2)] for _ in range(m)],ops=[random.choice(['<=','=','>=']) for _ in range(m)],b=[r1(1,10) for _ in range(m)]))
# 2) gerais: 2-5 variáveis, coeficientes inteiros com negativos, LD negativo
for k in range(2500):
    n=random.randint(2,5); m=random.randint(1,6)
    probs.append(dict(fam='geral',type=random.choice(['min','max']),c=[random.randint(-4,9) for _ in range(n)],
        A=[[random.randint(-3,9) for _ in range(n)] for _ in range(m)],ops=[random.choice(['<=','<=','=','>=']) for _ in range(m)],b=[random.randint(-6,30) for _ in range(m)]))
# 3) degenerados / múltiplas: c proporcional a uma restrição, restrições repetidas, LD zero
for k in range(1000):
    n=random.randint(2,3); m=random.randint(2,4)
    A=[[random.randint(0,6) for _ in range(n)] for _ in range(m)]
    b=[random.choice([0,random.randint(4,20)]) for _ in range(m)]
    ops=[random.choice(['<=','<=','>=']) for _ in range(m)]
    if random.random()<0.5: A.append(A[0][:]); b.append(b[0]); ops.append(ops[0])
    c=[v*random.choice([1,2]) for v in A[random.randrange(m)]] if random.random()<0.6 else [random.randint(1,6) for _ in range(n)]
    probs.append(dict(fam='degenerado',type=random.choice(['min','max']),c=c,A=A,ops=ops,b=b))
json.dump(probs,open('probs.json','w'))
print(len(probs))
