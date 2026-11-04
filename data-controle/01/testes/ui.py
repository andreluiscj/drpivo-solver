from playwright.sync_api import sync_playwright
U='file:///' + __import__('os').path.abspath('../dist/dr-pivo.html').replace('\\','/') + ''
cases=[
 # (descrição, tipo, nvars, ncons, c, A, ops, b, texto esperado no resumo)
 ('Radioterapia digitada com vírgula','min',2,3,['0,4','0,5'],[['0,3','0,1'],['0,5','0,5'],['0,6','0,4']],['<=','=','>='],['2,7','6','6'],['Z* = 5,25','x₁ = 7,5'.replace('₁','1')]),
 ('Frações 1/3','max',2,2,['1/3','1/2'],[['1','1'],['1','3']],['<=','<='],['4','6'],['Z* = 1,5']),
 ('LD negativo (≥ vira ≤)','min',2,2,['1','1'],[['-1','-1'],['1','0']],['<=','<='],['-4','3'],['Z* = 4']),
 ('Inviável que era classificado como ilimitado','max',2,2,['3','2'],[['0','3'],['7','4']],['=','>='],['-2','0'],['Inviável']),
 ('3 variáveis TOYCO','max',3,3,['3','2','5'],[['1','2','1'],['3','0','2'],['1','4','0']],['<=','<=','<='],['430','460','420'],['Z* = 1350']),
 ('Entrada inválida (resultado antigo some)','max',2,1,['abc','1'],[['1','1']],['<='],['4'],['Valor inválido','Corrija o valor']),
 ('Sem inteira: teste do MDC','max',2,2,['5','-3'],[['7','6'],['6','-2']],['>=','='],['22','21'],['Sem solução inteira']),
]
res=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto(U); pg.wait_for_timeout(400)
    for desc,typ,n,m,c,A,ops,bb,exp in cases:
        pg.select_option('#nVars',str(n)); pg.select_option('#nCons',str(m))
        pg.click('#tMax' if typ=='max' else '#tMin')
        for j,v in enumerate(c): pg.fill(f'#c{j}',v)
        for i in range(m):
            for j in range(n): pg.fill(f'#a{i}_{j}',A[i][j])
            pg.select_option(f'#op{i}',ops[i]); pg.fill(f'#b{i}',bb[i])
        pg.click('#solve'); pg.wait_for_timeout(250)
        pg.click('#tabs button[data-tab=resumo]'); pg.wait_for_timeout(100)
        txt=pg.inner_text('#out')+pg.inner_text('#err')
        ok=all(e in txt for e in exp)
        for t in ['quadros','grafico','inteira','dual']:
            pg.click(f'#tabs button[data-tab={t}]'); pg.wait_for_timeout(60)
        res.append((desc,ok,txt[:160].replace('\n',' | ')))
    print('ERROS JS',errs)
    for r in res: print('OK ' if r[1] else 'FALHA',r[0],'::',r[2])
    b.close()
