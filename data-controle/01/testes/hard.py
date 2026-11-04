import json
H=[
 ('Beale: ciclagem clássica sem regra anti-ciclagem','max',[0.75,-150,0.02,-6],[[0.25,-60,-0.04,9],[0.5,-90,-0.02,3],[0,0,1,0]],['<=','<=','<='],[0,0,1]),
 ('Kuhn: ciclagem (degenerado)','max',[2,3,-1,-12],[[-2,-9,1,9],[1/3,1,-1/3,-2]],['<=','<='],[0,0]),
 ('Degenerado: vértice com 3 retas','max',[1,1],[[1,0],[0,1],[1,1]],['<=','<=','<='],[2,2,4]),
 ('Restrição redundante repetida','min',[2,3],[[1,1],[1,1],[2,2]],['>=','>=','>='],[4,4,8]),
 ('Igualdades redundantes (artificial fica na base com 0)','min',[1,2],[[1,1],[2,2]],['=','='],[3,6]),
 ('Ótimo na origem (Min, só ≥ 0)','min',[1,1],[[1,2],[3,1]],['<=','<='],[8,9]),
 ('Coeficientes muito grandes','max',[1000000,2000000],[[1000,3000],[2000,1000]],['<=','<='],[6000000,4000000]),
 ('Coeficientes muito pequenos','min',[0.0004,0.0005],[[0.0003,0.0001],[0.0005,0.0005],[0.0006,0.0004]],['<=','=','>='],[0.0027,0.006,0.006]),
 ('Ilimitado com ≥ (Min de -x)','min',[-1,0],[[1,-1]],['>='],[1]),
 ('Inviável só com =','min',[1,1],[[1,1],[1,1]],['=','='],[2,3]),
 ('Uma única restrição de igualdade','min',[3,2],[[1,1]],['='],[5]),
 ('Função objetivo nula','max',[0,0],[[1,1]],['<='],[4]),
 ('Múltiplas com Min e ≥','min',[2,2],[[1,1],[1,0]],['>=','<='],[4,3]),
 ('Inteira sem solução (3x1+3x2=4)','max',[1,1],[[3,3]],['='],[4]),
 ('Radioterapia variante (professor pode mudar números)','min',[0.4,0.5],[[0.3,0.1],[0.5,0.5],[0.6,0.4]],['<=','=','>='],[2.7,6,6.5]),
 ('Radioterapia: R2 como ≥','min',[0.4,0.5],[[0.3,0.1],[0.5,0.5],[0.6,0.4]],['<=','>=','>='],[2.7,6,6]),
]
json.dump([dict(fam='dificil',nome=n,type=t,c=c,A=A,ops=o,b=b) for n,t,c,A,o,b in H],open('hard.json','w'))
