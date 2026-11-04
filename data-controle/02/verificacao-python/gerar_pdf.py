"""Gera o PDF "Back-end e cálculos" do Dr. Pivô.

Lê resultados-php.json (back-end PHP) e resultados-python.json (bibliotecas Python),
desenha a região viável de cada modelo com matplotlib e monta o documento com ReportLab.
"""
from __future__ import annotations

import datetime
import json
import sys
from importlib import metadata
from pathlib import Path
from xml.sax.saxutils import escape

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate,
                                Spacer, Table, TableStyle)

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
FIG = AQUI / "figuras"
FIG.mkdir(exist_ok=True)
SAIDA = RAIZ / "data-controle" / "Dr Pivo - Back-end e calculos.pdf"

AZUL_ESCURO, AZUL, LARANJA = "#0f2a66", "#2f7fd6", "#e08e00"
CINZA, CLARO = "#52607c", "#f4f7fc"

# ------------------------------------------------------------------ fontes e estilos
TTF = Path(matplotlib.get_data_path()) / "fonts" / "ttf"
for nome, arq in [("DV", "DejaVuSans.ttf"), ("DV-B", "DejaVuSans-Bold.ttf"), ("DV-I", "DejaVuSans-Oblique.ttf"),
                  ("DV-BI", "DejaVuSans-BoldOblique.ttf"), ("DVM", "DejaVuSansMono.ttf"), ("DVM-B", "DejaVuSansMono-Bold.ttf")]:
    pdfmetrics.registerFont(TTFont(nome, str(TTF / arq)))
pdfmetrics.registerFontFamily("DV", normal="DV", bold="DV-B", italic="DV-I", boldItalic="DV-BI")
pdfmetrics.registerFontFamily("DVM", normal="DVM", bold="DVM-B", italic="DVM", boldItalic="DVM-B")

corpo = ParagraphStyle("corpo", fontName="DV", fontSize=9.5, leading=14.5, textColor=colors.HexColor("#14213d"), alignment=TA_LEFT, spaceAfter=6)
peq = ParagraphStyle("peq", parent=corpo, fontSize=8, leading=11, spaceAfter=0)
cel = ParagraphStyle("cel", parent=corpo, fontSize=8, leading=10.5, spaceAfter=0)
celb = ParagraphStyle("celb", parent=cel, fontName="DV-B", textColor=colors.white)
cod = ParagraphStyle("cod", parent=corpo, fontName="DVM", fontSize=8.2, leading=11.5, backColor=colors.HexColor(CLARO),
                     borderPadding=(5, 6, 5, 6), spaceBefore=4, spaceAfter=10, leftIndent=6, rightIndent=6)
h1 = ParagraphStyle("h1", parent=corpo, fontName="DV-B", fontSize=17, leading=21, textColor=colors.HexColor(AZUL_ESCURO), spaceBefore=4, spaceAfter=10)
h2 = ParagraphStyle("h2", parent=corpo, fontName="DV-B", fontSize=12, leading=16, textColor=colors.HexColor(AZUL_ESCURO), spaceBefore=10, spaceAfter=5)
h3 = ParagraphStyle("h3", parent=corpo, fontName="DV-B", fontSize=10, leading=14, textColor=colors.HexColor(CINZA), spaceBefore=6, spaceAfter=3)
nota = ParagraphStyle("nota", parent=corpo, fontSize=8.3, leading=12, textColor=colors.HexColor(CINZA))
destaque = ParagraphStyle("destaque", parent=corpo, backColor=colors.HexColor("#fff4de"), borderColor=colors.HexColor(LARANJA),
                          borderWidth=0, borderPadding=(6, 8, 6, 8), spaceBefore=4, spaceAfter=10)


def P(t, s=corpo):
    return Paragraph(t, s)


def C(t, bold=False):
    return Paragraph(escape(str(t)), celb if bold else cel)


def fmt(v, d=4):
    if v is None:
        return "—"
    if isinstance(v, str):
        return v
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return f"{round(v, d):.{d}f}".rstrip("0").rstrip(".").replace(".", ",")


def ponto(x):
    return "(" + "; ".join(fmt(t) for t in x) + ")" if x is not None else "—"


SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")
nomevar = lambda j: "x" + str(j + 1).translate(SUB)


def linear(coefs, nomes=None):
    nomes = nomes or [nomevar(j) for j in range(len(coefs))]
    partes = []
    for c, n in zip(coefs, nomes):
        if abs(c) < 1e-12:
            continue
        s = "−" if c < 0 else "+"
        mod = abs(c)
        corpo_ = n if abs(mod - 1) < 1e-12 else f"{fmt(mod)}{n}"
        partes.append((s, corpo_))
    if not partes:
        return "0"
    txt = ("−" if partes[0][0] == "−" else "") + partes[0][1]
    for s, c in partes[1:]:
        txt += f" {s} {c}"
    return txt


def descricao(m):
    linhas = [f"{'Maximizar' if m['tipo'] == 'max' else 'Minimizar'} Z = {linear(m['c'])}", "sujeito a:"]
    sim = {"<=": "≤", ">=": "≥", "=": "="}
    for i, (a, o, b) in enumerate(zip(m["A"], m["ops"], m["b"]), 1):
        linhas.append(f"   R{i}: {linear(a)} {sim[o]} {fmt(b)}")
    linhas.append("   " + ", ".join(nomevar(j) for j in range(len(m["c"]))) + " ≥ 0")
    return "<br/>".join(escape(l).replace(" ", "&nbsp;") for l in linhas)


def tabela(dados, larguras, cabecalho=True, zebra=True, alinhar=None):
    t = Table(dados, colWidths=larguras, repeatRows=1 if cabecalho else 0)
    est = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#d6deec")),
           ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
           ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4)]
    if cabecalho:
        est += [("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(AZUL_ESCURO))]
    if zebra:
        for i in range(1 if cabecalho else 0, len(dados)):
            if i % 2 == 0:
                est.append(("BACKGROUND", (0, i), (-1, i), colors.HexColor(CLARO)))
    t.setStyle(TableStyle(est))
    return t


def linhas_tabela(cab, linhas):
    return [[C(c, True) for c in cab]] + [[c if hasattr(c, "wrap") else C(c) for c in l] for l in linhas]


# ------------------------------------------------------------------ figuras
def fig_arquitetura():
    fig, ax = plt.subplots(figsize=(9.2, 4.6))
    ax.set_xlim(0, 100), ax.set_ylim(0, 50), ax.axis("off")

    def caixa(x, y, w, h, txt, cor="#ffffff", borda=AZUL_ESCURO, fs=7.6, bold=False):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.3,rounding_size=1.2", fc=cor, ec=borda, lw=1.1))
        ax.text(x + w / 2, y + h / 2, txt, ha="center", va="center", fontsize=fs, color=AZUL_ESCURO, fontweight="bold" if bold else "normal")

    def seta(x1, y1, x2, y2):
        ax.annotate("", xy=(x2, y2), xytext=(x1, y1), arrowprops=dict(arrowstyle="->", color=LARANJA, lw=1.5))

    caixa(1, 38, 14, 8, "Navegador\n(formulário)", CLARO)
    caixa(20, 38, 17, 8, "public/index.php\nApplication + Router", "#ffffff")
    caixa(42, 38, 18, 8, "ResolverController\nModeloController", "#ffffff")
    caixa(65, 38, 15, 8, "ModelForm\n(texto digitado)", "#ffffff")
    caixa(84, 38, 15, 8, "ModelValidator\nNumberParser", "#ffffff")
    for a, b in [(15, 20), (37, 42), (60, 65), (80, 84)]:
        seta(a + 0.3, 42, b - 0.3, 42)

    caixa(84, 22, 15, 8, "Problem\n(imutável)", "#e4efff")
    seta(91.5, 38, 91.5, 30.3)
    caixa(40, 20, 40, 12, "ProblemAnalyzer\n(orquestra os cálculos)", "#e4efff", bold=True, fs=8.4)
    seta(84, 26, 80.3, 26)

    caixa(1, 4, 17, 9, "Simplex\nTableauBuilder\nRatioTest · BigM", "#ffffff", fs=7)
    caixa(21, 4, 17, 9, "BranchAndBound\n(PL inteira)", "#ffffff", fs=7)
    caixa(41, 4, 17, 9, "Rounding\n(piso e teto)", "#ffffff", fs=7)
    caixa(61, 4, 17, 9, "Dual\n(modelo dual)", "#ffffff", fs=7)
    caixa(81, 4, 18, 9, "Geometry +\nSimplexPath\n(gráfico)", "#ffffff", fs=7)
    for cx, ox in ((9.5, 45), (29.5, 52), (49.5, 60), (69.5, 68), (90, 76)):
        ax.annotate("", xy=(cx, 13.4), xytext=(ox, 20), arrowprops=dict(arrowstyle="->", color=LARANJA, lw=1.2))

    caixa(1, 21, 33, 10, "Analysis\n(primal, inteira, arredondamento, dual, caminho)", "#fff4de", borda=LARANJA, fs=7.4)
    seta(40, 26, 34.3, 26)
    ax.text(0.5, 17.2, "resultado devolvido pela camada Core, sem HTML", fontsize=6.8, color=CINZA)
    fig.tight_layout(pad=0.2)
    arq = FIG / "arquitetura.png"
    fig.savefig(arq, dpi=190)
    plt.close(fig)
    return arq


def fig_modelo(chave, d):
    m, php = d["modelo"], d["php"]
    A, b, ops = np.array(m["A"]), np.array(m["b"]), m["ops"]
    verts = d["geometria"]["vertices"]
    xs_ref = [v[0] for v in verts] + ([php["x"][0]] if php["x"] else [])
    ys_ref = [v[1] for v in verts] + ([php["x"][1]] if php["x"] else [])
    if len(verts) < 2:  # sem região para enquadrar: usa onde as retas cortam os eixos
        xs_ref += [bi / a[0] for a, bi in zip(A, b) if a[0] > 1e-9 and bi > 0]
        ys_ref += [bi / a[1] for a, bi in zip(A, b) if a[1] > 1e-9 and bi > 0]
    X = (max(xs_ref + [1]) * (1.7 if d["geometria"]["ilimitada"] else 1.3)) + 0.5
    Y = (max(ys_ref + [1]) * (1.7 if d["geometria"]["ilimitada"] else 1.3)) + 0.5
    fig, ax = plt.subplots(figsize=(6.0, 4.3))
    g1, g2 = np.meshgrid(np.linspace(0, X, 700), np.linspace(0, Y, 700))

    def mascara(indices):
        ok = np.ones_like(g1, dtype=bool)
        for i in indices:
            v = A[i][0] * g1 + A[i][1] * g2
            ok &= (v <= b[i] + 1e-9) if ops[i] == "<=" else (v >= b[i] - 1e-9)
        return ok

    ineq = [i for i, o in enumerate(ops) if o != "="]
    tem_igualdade = len(ineq) != len(ops)
    if ineq:
        ax.contourf(g1, g2, mascara(ineq).astype(float), levels=[0.5, 1.5], colors=[AZUL], alpha=0.18 if tem_igualdade else 0.28)
    cores = ["#1f6fb2", "#b8386b", "#2f8a3c", "#8a5a12", "#5b4db0"]
    for i, (a, o, bi) in enumerate(zip(A, ops, b)):
        cor = cores[i % len(cores)]
        sim = {"<=": "≤", ">=": "≥", "=": "="}[o]
        rot = f"R{i + 1}: {linear(list(a))} {sim} {fmt(bi)}"
        if abs(a[1]) < 1e-12:
            ax.axvline(bi / a[0], color=cor, lw=1.8, label=rot)
        elif abs(a[0]) < 1e-12:
            ax.axhline(bi / a[1], color=cor, lw=1.8, label=rot)
        else:
            xx = np.array([0, X])
            ax.plot(xx, (bi - a[0] * xx) / a[1], color=cor, lw=1.8, label=rot)
    if tem_igualdade and len(verts) >= 2:
        vv = np.array(verts)
        ax.plot(vv[:, 0], vv[:, 1], color=AZUL_ESCURO, lw=4.5, solid_capstyle="round", label="região viável (segmento)", zorder=4)
    if php["x"]:
        z = php["z"]
        c = m["c"]
        xx = np.array([0, X])
        if abs(c[1]) > 1e-12:
            ax.plot(xx, (z - c[0] * xx) / c[1], "--", color=LARANJA, lw=1.8, label=f"curva ótima Z = {fmt(z)}", zorder=3)
        ax.plot(*php["x"], "D", color=LARANJA, ms=9, mec="white", zorder=6, label=f"ótimo {ponto(php['x'])}")
        if php["inteiro_x"] and np.linalg.norm(np.array(php["inteiro_x"]) - np.array(php["x"])) > 1e-6:
            ax.plot(*php["inteiro_x"], "o", mfc="none", mec="#5b3f9a", mew=2.2, ms=13, zorder=6, label=f"ótimo inteiro {ponto(php['inteiro_x'])}")
        gx, gy = np.meshgrid(np.arange(0, int(X) + 1), np.arange(0, int(Y) + 1))
        okg = np.ones_like(gx, dtype=bool)
        for a, o, bi in zip(A, ops, b):
            v = a[0] * gx + a[1] * gy
            okg &= (v <= bi + 1e-9) if o == "<=" else (v >= bi - 1e-9) if o == ">=" else (np.abs(v - bi) < 1e-9)
        ax.plot(gx[okg], gy[okg], ".", color="#5b3f9a", ms=3.2, alpha=0.7, zorder=5)
    for v in verts:
        ax.plot(*v, "o", color="white", mec=AZUL_ESCURO, mew=1.6, ms=6, zorder=7)
    if not verts and not any(o == "=" for o in ops):
        ax.text(X / 2, Y * 0.92, "Região viável vazia", ha="center", fontsize=11, color="#b3261e", fontweight="bold")
    if d["geometria"]["ilimitada"]:
        ax.text(X * 0.98, Y * 0.04, "região ilimitada →", ha="right", fontsize=8.5, color=AZUL_ESCURO)
    ax.set_xlim(0, X), ax.set_ylim(0, Y)
    ax.set_xlabel("x₁"), ax.set_ylabel("x₂")
    ax.grid(alpha=0.25)
    ax.legend(fontsize=6.4, loc="upper right", framealpha=0.92)
    ax.set_title(d["nome"], fontsize=9.5, color=AZUL_ESCURO)
    fig.tight_layout()
    arq = FIG / f"modelo-{chave}.png"
    fig.savefig(arq, dpi=190)
    plt.close(fig)
    return arq


# ------------------------------------------------------------------ conteúdo
def texto_modelo(chave, d):
    php = d["php"]
    z = fmt(php["z"])
    t = {
        "radioterapia": (
            "As três restrições têm tipos diferentes, então o <b>TableauBuilder</b> cria uma folga s₁ para R1 (≤), um excesso e₃ e uma artificial a₃ para R3 (≥) "
            "e só uma artificial a₂ para a igualdade R2. A base inicial é {s₁, a₂, a₃}. Como o objetivo é de minimização, o Simplex maximiza −Z. "
            "A linha Z começa com −12M, porque as duas artificiais valem 6 cada. "
            "<b>Quadro 0:</b> x₁ entra (coeficiente mais negativo, dominado por M) e s₁ sai, razão mínima 2,7 / 0,3 = 9. "
            "<b>Quadro 1:</b> x₂ entra e a₃ sai. <b>Quadro 2:</b> e₃ entra e a₂ sai; com as duas artificiais fora da base, o termo em M desaparece. "
            f"<b>Quadro 3:</b> nenhum coeficiente negativo, ótimo em (7,5; 4,5) com Z* = {z}. "
            "Como R2 é uma igualdade, a região viável é só o segmento entre (6; 6) e (7,5; 4,5); no gráfico, a área clara mostra o que R1 e R3 permitem sem R2. "
            "O ótimo contínuo é fracionário, então o Branch and Bound ramifica e encontra o ótimo inteiro (7; 5) com Z = 5,3. "
            "O arredondamento mais próximo, (8; 5), viola R2."),
        "wyndor": (
            "Todas as restrições são ≤ com lado direito positivo: a base inicial são as folgas {s₁, s₂, s₃}, sem artificiais e sem M. "
            "<b>Quadro 0:</b> x₂ entra (coeficiente −5, o mais negativo) e s₂ sai pela razão mínima 12 / 2 = 6. "
            "<b>Quadro 1:</b> x₁ entra (−3) e s₃ sai, razão 6 / 3 = 2. "
            f"<b>Quadro 2:</b> ótimo em (2; 6) com Z* = {z}, em duas iterações. A solução já é inteira, então o Branch and Bound termina no nó raiz. "
            "No dual, o preço-sombra de R1 é 0 (a restrição tem folga) e R2 e R3 são as restrições ativas no ótimo."),
        "multiplas": (
            "Uma iteração: x₂ entra e s₁ sai pela razão mínima 5 / 2 = 2,5, levando ao ótimo (0; 2,5) com Z* = 10. "
            "No quadro final, a variável não básica x₁ tem coeficiente 0 na linha Z. O módulo <b>Alternatives</b> usa isso: ao fazê-la entrar na base, Z não muda e o Simplex chega ao vértice (3; 1), também com Z = 10. "
            "A curva de nível é paralela a R1, então todo o segmento entre os dois vértices é ótimo (infinitas soluções). "
            "Entre os pontos inteiros desse segmento, o Branch and Bound devolve (1; 2) com Z = 10; (3; 1) também empata."),
        "inteira": (
            "<b>Quadro 0:</b> x₂ entra e s₂ sai pela razão 45 / 9 = 5. <b>Quadro 1:</b> x₁ entra e s₁ sai (razão 1 / (4/9) = 2,25). "
            f"<b>Quadro 2:</b> ótimo contínuo em (2,25; 3,75) com Z* = {z}. Nenhuma coordenada é inteira. "
            "O Branch and Bound resolve 9 nós (cada um é um Simplex com um limite a mais, x ≤ ⌊v⌋ ou x ≥ ⌊v⌋ + 1) e encontra o ótimo inteiro (0; 5) com Z = 40. "
            "O arredondamento mais próximo, (2; 4), é inviável (5·2 + 9·4 = 46 > 45), e o melhor piso/teto viável, (3; 3), dá Z = 39. Arredondar não basta."),
        "dieta": (
            "As duas restrições são ≥: cada uma recebe um excesso e uma artificial (e₁, a₁, e₂, a₂). A base inicial é {a₁, a₂} e a linha Z começa com −17M (8 + 9). "
            "<b>Quadro 0:</b> x₁ entra e a₂ sai, razão 9 / 3 = 3. <b>Quadro 1:</b> x₂ entra e a₁ sai, razão 5 / (5/3) = 3. "
            f"<b>Quadro 2:</b> ótimo (2; 3) com Z* = {z}; o quadro mostra −13 porque o Simplex maximiza −Z. "
            "A região viável é ilimitada, mas o mínimo existe porque os custos (2 e 3) são positivos. O dual é de maximização com restrições ≤, e W* = Z*."),
        "inviavel": (
            "R1 pede x₁ + x₂ ≤ 2 e R2 pede x₁ + x₂ ≥ 5: não há ponto que cumpra as duas. A base inicial é {s₁, a₂}. "
            "O Simplex faz x₁ entrar e s₁ sair; no quadro final não há coeficiente negativo na linha Z, mas a artificial a₂ continua na base com valor 3 &gt; 0. "
            "Esse é o critério em <b>Simplex::run</b> para declarar o modelo <b>inviável</b>. O gráfico não tem região viável, e o dual resulta ilimitado, como a teoria prevê."),
        "ilimitado": (
            "R1: x₁ − x₂ ≤ 2. <b>Quadro 0:</b> x₁ entra e s₁ sai, razão 2 / 1. "
            "<b>Quadro 1:</b> x₂ entra (coeficiente −2 na linha Z), mas na coluna de x₂ o único elemento é −1 (≤ 0): o <b>RatioTest</b> não encontra nenhuma linha com razão. "
            "Sem linha pivô, Z cresce sem limite: status <b>ilimitado</b>. A região viável é ilimitada na direção de melhoria de Z, e o dual é inviável."),
    }
    return t[chave]


def quadros_tabela(d):
    php = d["php"]
    if not php["quadros"]:
        return None
    sinal_min = d["modelo"]["tipo"] == "min"
    cab = ["Quadro", "Base (valores)", "Z de trabalho" + (" (−Z)" if sinal_min else ""), "Entra", "Sai", "Pivô", "Razões"]
    linhas = []
    for k, q in enumerate(php["quadros"]):
        base = ", ".join(f"{n} = {fmt(v)}" for n, v in zip(q["base"], q["ld"]))
        zt = fmt(q["z"])
        if abs(q["z_m"]) > 1e-9:
            zt = f"{fmt(q['z'])} {'−' if q['z_m'] < 0 else '+'} {fmt(abs(q['z_m']))}M" if abs(q["z"]) > 1e-9 else f"{'−' if q['z_m'] < 0 else ''}{fmt(abs(q['z_m']))}M"
        ra = ", ".join("—" if r is None else fmt(r) for r in q["razoes"]) if q["razoes"] else "—"
        linhas.append([str(k), base, zt, q["entra"] or "ótimo" if k == len(php["quadros"]) - 1 and q["entra"] is None else (q["entra"] or "—"),
                       q["sai"] or "—", fmt(q["pivo"]), ra])
    return tabela(linhas_tabela(cab, linhas), [1.6 * cm, 4.4 * cm, 3.0 * cm, 1.5 * cm, 1.5 * cm, 1.6 * cm, 3.2 * cm])


def nos_tabela(d):
    nos = d["php"]["nos"]
    if len(nos) <= 1:
        return None
    nome = {"Branched": "ramificado", "Integer": "inteiro (candidato)", "PrunedByBound": "podado por limite",
            "Infeasible": "inviável", "Unbounded": "ilimitado", "GcdCut": "corte por MDC"}
    linhas = [[str(n["id"]), "—" if n["pai"] is None else str(n["pai"]), n["corte"] or "raiz", fmt(n["z"]) if n["desfecho"] not in ("Infeasible",) else "—",
               ponto(n["x"]) if n["x"] and n["desfecho"] not in ("Infeasible",) else "—", nome.get(n["desfecho"], n["desfecho"])] for n in nos]
    return tabela(linhas_tabela(["Nó", "Pai", "Limite acrescentado", "Z da relaxação", "x da relaxação", "Desfecho"], linhas),
                  [1.1 * cm, 1.1 * cm, 3.4 * cm, 3.0 * cm, 3.8 * cm, 4.2 * cm])


def conferencia_tabela(d):
    php = d["php"]
    cab = ["Biblioteca ou módulo", "Problema", "Status", "Z*", "x*"]
    linhas = [["Back-end PHP (Dr. Pivô)", "PL contínuo", php["status"], fmt(php["z"]), ponto(php["x"])]]
    for nome, r in d["lp"].items():
        extra = f" = {r['z_fracao']}" if r.get("z_fracao") else ""
        linhas.append([nome, "PL contínuo", r["status"], fmt(r["z"]) + extra, ponto(r["x"])])
    if php["inteiro_z"] is not None:
        linhas.append(["Back-end PHP (Branch and Bound)", "PL inteiro", "optimal", fmt(php["inteiro_z"]), ponto(php["inteiro_x"])])
        for nome, r in d["inteiro"].items():
            linhas.append([nome, "PL inteiro", r["status"], fmt(r["z"]), ponto(r["x"])])
        if d["forca_bruta"]:
            fb = d["forca_bruta"]
            linhas.append(["NumPy, força bruta (grade 0..30)", "PL inteiro", "optimal", fmt(fb["melhor_z"]), ponto(fb["melhor_x"])])
    dd = d["dual"]
    linhas.append(["Back-end PHP (dual)", "Dual", php["dual_status"], fmt(php["dual_z"]), "y = " + ponto(php["precos_sombra"]) if php["precos_sombra"] else "—"])
    linhas.append(["SciPy, dual montado à mão", "Dual", dd["status"], fmt(dd["z"]), "y = " + ponto(dd["x"]) if dd["x"] else "—"])
    g = d["geometria"]
    geo = f"{len(g['vertices'])} vértices" + (f", área {fmt(g['area'])}" if g["area"] is not None else "") + (", região ilimitada" if g["ilimitada"] else "")
    linhas.append(["NumPy + Shapely", "Geometria", "—", "—", geo])
    return tabela(linhas_tabela(cab, linhas), [4.8 * cm, 2.3 * cm, 2.0 * cm, 3.4 * cm, 4.5 * cm])


def capitulo_modelo(num, chave, d):
    m, php = d["modelo"], d["php"]
    ok = sum(c["ok"] for c in d["conferencias"])
    tot = len(d["conferencias"])
    el = [PageBreak(), P(f"6.{num} {escape(d['nome'])}", h1)]
    nota_modelo = json.loads((RAIZ / "examples" / next((RAIZ / "examples").glob(f"*-{chave}.json")).name).read_text(encoding="utf-8"))["note"]
    el += [P(escape(nota_modelo), nota), P("Formulação", h3), P(descricao(m), cod)]
    el += [P("Como o back-end calcula", h3), P(texto_modelo(chave, d))]
    form = []
    cols = php["colunas"]
    form.append(f"Variáveis do quadro: {', '.join(cols)}.")
    if any(c.startswith("a") for c in cols):
        form.append("As colunas que começam com a são artificiais (penalizadas com M no Big M).")
    el.append(P(" ".join(form), nota))
    q = quadros_tabela(d)
    if q:
        el += [P("Quadros do Simplex (como o PHP os produziu)", h3), q]
        if m["tipo"] == "min":
            el.append(P("O Simplex do Dr. Pivô maximiza −Z nos problemas de minimização; por isso a linha Z do quadro mostra −Z e o valor final de Z* é o oposto dele.", nota))
    n = nos_tabela(d)
    if n:
        el += [P("Branch and Bound (nós gerados)", h3), n]
    if d["modelo"]["tipo"] and len(m["c"]) == 2:
        el += [KeepTogether([P("Região viável e ótimo", h3), Image(str(fig_modelo(chave, d)), width=13.2 * cm, height=13.2 * cm * 4.3 / 6.0)])]
    el += [P("Conferência com as bibliotecas Python", h3), conferencia_tabela(d),
           P(f"<b>{ok} de {tot}</b> conferências automáticas passaram para este modelo (status, Z*, x*, Z inteiro, dualidade forte, preços-sombra e vértices).", nota)]
    return el


def rodape(canvas, doc):
    canvas.saveState()
    canvas.setFont("DV", 7.5)
    canvas.setFillColor(colors.HexColor(CINZA))
    canvas.drawString(2 * cm, 1.2 * cm, "Dr. Pivô — Back-end e cálculos")
    canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f"página {doc.page}")
    canvas.setStrokeColor(colors.HexColor("#d6deec"))
    canvas.line(2 * cm, 1.6 * cm, A4[0] - 2 * cm, 1.6 * cm)
    canvas.restoreState()


def contar_linhas(pasta, recursivo=False):
    arqs = (RAIZ / pasta).rglob("*.php") if recursivo else (RAIZ / pasta).glob("*.php")
    arqs = list(arqs)
    return len(arqs), sum(len(a.read_text(encoding="utf-8").splitlines()) for a in arqs)


def versao(pacote):
    try:
        return metadata.version(pacote)
    except Exception:
        return "?"


def main():
    php = json.loads((AQUI / "resultados-php.json").read_text(encoding="utf-8"))
    py = json.loads((AQUI / "resultados-python.json").read_text(encoding="utf-8"))
    total = sum(len(v["conferencias"]) for v in py.values())
    certos = sum(c["ok"] for v in py.values() for c in v["conferencias"])
    hoje = datetime.date.today().strftime("%d/%m/%Y")
    L = []

    # ---- capa
    L += [Spacer(1, 4.5 * cm), P("Dr. Pivô", ParagraphStyle("t", parent=h1, fontSize=38, leading=44)),
          P("Back-end e cálculos", ParagraphStyle("st", parent=h1, fontSize=22, leading=28, textColor=colors.HexColor(LARANJA))),
          Spacer(1, 0.6 * cm),
          P("Como o sistema está organizado e como cada um dos sete modelos de exemplo é resolvido, com verificação independente em Python.", ParagraphStyle("c", parent=corpo, fontSize=11.5, leading=17)),
          Spacer(1, 7 * cm),
          P("Pesquisa Operacional, UNIMONTES", corpo),
          P("André Luis Caldeira Jorge dos Santos e Leonardo Rodrigues Andrade Freitas", corpo),
          P(f"Data Controle 2, {hoje}", nota), PageBreak()]

    # ---- 1 visão geral
    L += [P("1. Visão geral", h1),
          P("O Dr. Pivô resolve problemas de programação linear (PL) pelo método Simplex na forma tabular, com Big M para restrições ≥ e =. "
            "Além da solução contínua, ele calcula a solução inteira por Branch and Bound, o modelo dual com os preços-sombra, o arredondamento por piso e teto "
            "e o gráfico da região viável para problemas com duas variáveis."),
          P("O back-end é escrito em <b>PHP 8.3+ puro</b>, sem framework: o único requisito de execução, além do PHP, é a extensão mbstring. "
            "PHPUnit, PHPStan e PHP-CS-Fixer são usados só no desenvolvimento. Todo o cálculo está na camada <b>Core</b>, que não conhece HTTP nem HTML; "
            "isso permite testá-la sozinha e foi o que permitiu compará-la, aqui, com bibliotecas Python."),
          P("Os 7 modelos de exemplo ficam em <font name='DVM'>examples/*.json</font> e cobrem os casos que um Simplex precisa tratar: só ≤, só ≥, igualdade, soluções múltiplas, solução inteira diferente do arredondamento, problema inviável e problema ilimitado.")]

    # ---- 2 fluxo
    L += [P("2. Caminho de uma requisição", h1),
          P("Do clique em <i>Resolver</i> até a página de resultados, o dado passa pelas camadas abaixo. O texto digitado só vira número em <b>ModelValidator</b>; "
            "a partir daí o modelo é um objeto <b>Problem</b> imutável, e o <b>ProblemAnalyzer</b> pede cada cálculo ao módulo responsável."),
          Image(str(fig_arquitetura()), width=17 * cm, height=17 * cm * 4.6 / 9.2)]

    # ---- 3 organização
    n_core, l_core = contar_linhas("src/Core")
    n_mod, l_mod = contar_linhas("src/Core/Model")
    n_http, l_http = contar_linhas("src/Http")
    n_in, l_in = contar_linhas("src/Input")
    n_view, l_view = contar_linhas("src/View")
    n_tpl, l_tpl = contar_linhas("templates", True)
    linhas = [
        ["public/index.php", "1 arquivo", "Único ponto de entrada. Cria a Application e envia a resposta."],
        ["src/Http", f"{n_http} arquivos, {l_http} linhas", "Application, Router, Request, Response, ResolverController, ModeloController, PageBuilder, Csrf, History (últimos cálculos da sessão), ExampleRepository. Só orquestra: não calcula."],
        ["src/Input", f"{n_in} arquivos, {l_in} linhas", "ModelForm guarda o texto digitado; NumberParser lê 2,7, 2.7 e −1/3; ModelValidator aplica limites e devolve erros por campo."],
        ["src/Core", f"{n_core} arquivos, {l_core} linhas", "Motor matemático: TableauBuilder, Simplex, RatioTest, BigM, Alternatives, BranchAndBound, Rounding, Dual, Geometry, SimplexPath, Num e ProblemAnalyzer."],
        ["src/Core/Model", f"{n_mod} arquivos, {l_mod} linhas", "Objetos de valor imutáveis: Problem, Operator, ObjectiveType, Status, Column, WorkingTableau, Tableau, SimplexResult, IntegerResult, DualModel, Region, Analysis."],
        ["src/View", f"{n_view} arquivos, {l_view} linhas", "Renderer, Page, SvgChart (gráfico em SVG), Report e Narration (relatório em texto), ModelText e NumberFormat (decimal ou fração)."],
        ["templates", f"{n_tpl} arquivos, {l_tpl} linhas", "layout, editor, uma página por aba de resultado e o menu lateral."],
        ["examples", "7 arquivos JSON", "Os modelos de exemplo, com nota, aba inicial e o que observar."],
    ]
    L += [P("3. Organização do back-end", h1),
          P("A regra de dependência é de fora para dentro: <b>Http</b> usa <b>Input</b> e <b>Core</b>; <b>View</b> usa <b>Core</b>; <b>Core</b> não usa ninguém. "
            "Cada arquivo tem um papel só; na camada Core, a maior classe (BranchAndBound) tem 239 linhas."),
          tabela(linhas_tabela(["Pasta", "Tamanho", "Responsabilidade"], linhas), [3.3 * cm, 3.4 * cm, 10.3 * cm]),
          Spacer(1, 6),
          P("Segurança básica: todo formulário POST leva um token CSRF guardado na sessão; o arquivo JSON enviado é limitado a 64 KB, lido com profundidade máxima 8 e validado como modelo antes de ser usado; "
            "toda saída HTML passa por <font name='DVM'>htmlspecialchars</font>. A sessão também guarda os últimos 10 cálculos, mostrados no menu lateral.", nota)]

    # ---- 4 algoritmos
    L += [P("4. Como cada cálculo é feito", h1),
          P("4.1 Entrada e validação", h2),
          P("O formulário envia texto. <b>NumberParser</b> aceita vírgula ou ponto decimal, frações como 1/3 e o sinal de menos tipográfico. "
            "<b>ModelValidator</b> recusa valores vazios, não numéricos ou maiores que 10⁹ em módulo, e devolve a mensagem por campo (<font name='DVM'>c.0</font>, <font name='DVM'>a.1.2</font>, <font name='DVM'>b.0</font>). "
            "O modelo aceita de 2 a 6 variáveis e de 1 a 8 restrições."),
          P("4.2 Forma padrão e Big M (TableauBuilder)", h2),
          P("Para cada restrição, o TableauBuilder aplica a regra:"),
          tabela(linhas_tabela(["Restrição", "O que é acrescentado", "Variável básica inicial"], [
              ["Lado direito negativo", "A linha é multiplicada por −1 e o sinal inverte (≤ vira ≥)", "depende do novo sinal"],
              ["≤", "Folga sᵢ com +1", "sᵢ"],
              ["≥", "Excesso eᵢ com −1 e artificial aᵢ com +1", "aᵢ"],
              ["=", "Artificial aᵢ com +1", "aᵢ"]]), [4.2 * cm, 8.3 * cm, 4.5 * cm]),
          Spacer(1, 6),
          P("O objetivo sempre vira maximização: <i>Min Z</i> vira <i>Max (−Z)</i>. A linha Z guarda <b>duas partes</b>: a constante e o coeficiente de M. "
            "O M não é um número grande como 10⁶; ele é tratado simbolicamente, e a comparação (<b>BigM::isLess</b>) olha primeiro o coeficiente de M e só depois a constante. "
            "Isso evita erros de arredondamento causados por somar números de ordens de grandeza muito diferentes. "
            "No quadro inicial, o M é eliminado da linha Z das artificiais que começam na base."),
          P("4.3 Simplex tabular (Simplex::run)", h2),
          P("Em cada iteração:"),
          P("1. <b>Variável que entra:</b> a coluna com o coeficiente mais negativo na linha Z (ordem lexicográfica M, depois constante). Artificiais nunca voltam à base.<br/>"
            "2. <b>Teste da razão mínima (RatioTest):</b> divide o lado direito pelo elemento da coluna, só onde o elemento é positivo; a menor razão define a variável que sai. Empate: sai a de menor índice.<br/>"
            "3. <b>Pivoteamento (WorkingTableau::pivot):</b> divide a linha pivô pelo pivô e zera a coluna nas demais linhas, inclusive a linha Z.<br/>"
            "4. <b>Parada:</b> sem coeficiente negativo, o quadro é ótimo."),
          P("Quatro desfechos são decididos aqui: <b>ótimo</b>; <b>ilimitado</b>, quando a coluna que entra não tem razão (nenhum elemento positivo); "
            "<b>inviável</b>, quando o quadro é ótimo mas uma artificial continua na base com valor positivo; e um caso especial: se o Big M pareceria ilimitado com uma artificial positiva, "
            "o Simplex roda uma <b>fase 1</b> (objetivo zero) para decidir se na verdade é inviável. "
            "Para evitar ciclagem, depois de 60 pivôs vale a <b>regra de Bland</b> (entra a primeira coluna negativa), e há um limite de 500 iterações. "
            "A classe <b>Num</b> usa tolerância 10⁻⁹ e limpa ruído de ponto flutuante (por exemplo, 9,000000000000002 vira 9)."),
          P("4.4 Soluções ótimas múltiplas (Alternatives)", h2),
          P("No quadro ótimo, uma variável não básica com coeficiente zero na linha Z pode entrar na base sem mudar Z e leva a outro vértice ótimo. "
            "O módulo faz esse pivô para cada variável assim, coleta os pontos novos e avisa quando há uma direção ilimitada de ótimos (raio). Todo o segmento entre os vértices é ótimo."),
          P("4.5 Solução inteira (BranchAndBound)", h2),
          P("A cada nó, resolve-se a relaxação contínua com <b>Simplex::solveLite</b> (sem guardar os quadros, para ser rápido). Se a solução tem coordenadas fracionárias, escolhe-se a <b>mais fracionária</b>, "
            "v, e criam-se dois nós filhos: x ≤ ⌊v⌋ e x ≥ ⌊v⌋ + 1. Um nó é <b>podado</b> se for inviável, se o limite da relaxação não supera a melhor solução inteira já conhecida, ou se for inteiro (vira candidato). "
            "Há ainda um <b>corte por MDC</b> para igualdades com coeficientes inteiros: se o MDC dos coeficientes não divide o lado direito, não existe solução inteira. "
            "A busca para em 3000 nós ou 2 segundos, e a tela avisa quando o resultado é parcial."),
          P("4.6 Arredondamento (Rounding)", h2),
          P("Mostra por que arredondar a solução contínua não basta: testa o ponto mais próximo e todas as combinações de piso e teto, e indica quais são viáveis e qual é a melhor. "
            "Em três exemplos (radioterapia, soluções múltiplas e inteira) o ponto mais próximo é inviável; em dois deles (múltiplas e inteira) o melhor piso/teto viável fica abaixo do ótimo inteiro."),
          P("4.7 Dual e preços-sombra (Dual)", h2),
          P("O dual é construído por regras e resolvido pelo mesmo Simplex. Na forma canônica, um problema de maximização tem restrições ≤ e um de minimização tem restrições ≥. "
            "Uma restrição já canônica gera uma variável dual y ≥ 0; uma não canônica é multiplicada por −1; e uma <b>igualdade vira duas linhas</b> (y′ e y″), cuja diferença é o preço-sombra, que pode ter qualquer sinal. "
            "A matriz é transposta: os coeficientes da função objetivo viram o lado direito do dual, e o lado direito do primal vira o objetivo. "
            "Os preços-sombra voltam para o primal por <b>DualModel::shadowPrices</b>. Como verificação, o sistema compara W* com Z* (dualidade forte)."),
          P("4.8 Geometria e gráfico (Geometry, SimplexPath, SvgChart)", h2),
          P("Para duas variáveis, <b>Geometry::region</b> intersecta todos os pares de retas (restrições e eixos), mantém só as interseções viáveis (os <b>vértices</b>) e calcula o contorno com envoltória convexa, "
            "recortado pela caixa do gráfico. Se o contorno encosta na borda da caixa, a região é <b>ilimitada</b>. Se a região tem só dois vértices (uma igualdade), ela é um segmento, e o gráfico mostra também a área "
            "que as desigualdades permitem. <b>SimplexPath</b> converte cada quadro do Simplex em um ponto (x₁, x₂), para desenhar o caminho do método sobre o gráfico, e <b>SvgChart</b> monta o SVG em camadas que o navegador liga e desliga.")]

    # ---- 5 verificação python
    bibs = [
        ["SciPy", versao("scipy"), "linprog (HiGHS) para PL e preços-sombra; milp para PL inteira; dual montado à mão e resolvido com linprog"],
        ["PuLP + CBC", versao("pulp"), "PL contínua e inteira (Branch and Cut do CBC)"],
        ["OR-Tools", versao("ortools"), "GLOP (PL, sem pré-processamento) e SCIP (PL inteira)"],
        ["CVXPY + HiGHS", versao("cvxpy"), "PL contínua e inteira por uma terceira interface de modelagem"],
        ["SymPy", versao("sympy"), "lpmax e lpmin em aritmética racional exata: o resultado sai como fração, sem erro de ponto flutuante"],
        ["NumPy", versao("numpy"), "Vértices por interseção de pares de retas; valor de Z em cada vértice; busca em força bruta na grade inteira 0..30"],
        ["Shapely", versao("shapely"), "Envoltória convexa e área da região viável"],
        ["Matplotlib", versao("matplotlib"), "Figuras deste documento"],
        ["ReportLab", versao("reportlab"), "Geração do PDF"],
    ]
    L += [PageBreak(), P("5. Verificação independente com bibliotecas Python", h1),
          P("Para não confiar só no próprio código, cada modelo foi resolvido de novo com bibliotecas Python que não compartilham nenhuma linha com o back-end, "
            "e os resultados foram comparados automaticamente com os do PHP. O script <font name='DVM'>verificar.py</font> faz as comparações e, se alguma divergir, termina com erro."),
          tabela(linhas_tabela(["Biblioteca", "Versão", "O que confere"], bibs), [3.0 * cm, 2.0 * cm, 12.0 * cm]),
          Spacer(1, 8),
          P("<b>Resultado: " + f"{certos} de {total} conferências passaram</b> nos 7 modelos. Cada conferência compara um item do PHP com uma biblioteca: o status (ótimo, inviável ou ilimitado), Z*, x* (quando a solução é única), "
            "o Z inteiro, a viabilidade dos pontos que o PHP devolve, a dualidade forte, os preços-sombra, o melhor vértice e a ausência de pontos inteiros melhores.", destaque)]
    tab = [["Modelo"] + ["PHP", "scipy", "PuLP", "OR-Tools", "CVXPY", "SymPy (exato)"]]
    for chave, d in py.items():
        lp = d["lp"]
        pz = lambda r: fmt(r["z"]) if r["status"] == "optimal" else r["status"]
        tab.append([d["nome"], pz(d["php"] | {"status": d["php"]["status"]}) if d["php"]["status"] != "optimal" else fmt(d["php"]["z"]),
                    pz(lp["scipy.linprog (HiGHS)"]), pz(lp["PuLP (CBC)"]), pz(lp["OR-Tools (GLOP)"]), pz(lp["CVXPY (HiGHS)"]),
                    (lp["SymPy (exato)"].get("z_fracao") or pz(lp["SymPy (exato)"]))])
    L += [P("Valor ótimo Z* de cada modelo, por biblioteca (PL contínuo)", h3),
          tabela(linhas_tabela(tab[0], tab[1:]), [5.2 * cm, 1.9 * cm, 1.9 * cm, 1.9 * cm, 2.0 * cm, 1.9 * cm, 2.2 * cm]),
          Spacer(1, 6)]
    tab = [["Modelo", "PHP", "scipy.milp", "PuLP", "OR-Tools", "CVXPY", "Força bruta"]]
    for chave, d in py.items():
        if d["php"]["inteiro_z"] is None:
            tab.append([d["nome"], "—", "—", "—", "—", "—", "—"])
            continue
        i = d["inteiro"]
        tab.append([d["nome"], fmt(d["php"]["inteiro_z"]), fmt(i["scipy.milp (HiGHS)"]["z"]), fmt(i["PuLP (CBC)"]["z"]),
                    fmt(i["OR-Tools (SCIP)"]["z"]), fmt(i["CVXPY (HiGHS)"]["z"]), fmt(d["forca_bruta"]["melhor_z"])])
    L += [P("Valor ótimo inteiro de cada modelo, por biblioteca (PL inteira)", h3),
          tabela(linhas_tabela(tab[0], tab[1:]), [5.1 * cm, 1.9 * cm, 2.2 * cm, 1.9 * cm, 2.0 * cm, 1.9 * cm, 2.0 * cm]),
          Spacer(1, 8),
          P("<b>Uma nota de honestidade.</b> Na primeira execução, duas conferências divergiram. As duas eram erros do script de verificação, não do back-end, e foram corrigidas: "
            "(1) no SymPy, escrever <font name='DVM'>expr == 0</font> compara estruturas e devolve Falso, o que tornava a igualdade da radioterapia impossível; o correto é <font name='DVM'>Eq(expr, 0)</font>; "
            "(2) o GLOP do OR-Tools, com o pré-processamento ligado, responde \"inviável\" para o problema ilimitado, porque não distingue inviável de ilimitado; foi preciso desligá-lo.", nota),
          P("Para refazer: <font name='DVM'>php gerar_resultados_php.php</font>, depois <font name='DVM'>python verificar.py</font> e <font name='DVM'>python gerar_pdf.py</font>, na pasta data-controle/02/verificacao-python.", nota)]

    # ---- 6 modelos
    L += [PageBreak(), P("6. Os sete modelos", h1),
          P("Cada capítulo mostra o modelo, o raciocínio do back-end passo a passo (com os quadros reais do Simplex), o gráfico e a conferência com as bibliotecas. "
            "Os valores dos quadros vêm do próprio PHP, sem edição.")]
    L += [P("A tabela resume o que cada modelo exercita:", corpo)]
    resumo = []
    foco = {"radioterapia": "Big M com ≤, = e ≥ juntos; região viável que é só um segmento; inteiro diferente do contínuo",
            "wyndor": "Caso clássico só com ≤: sem artificiais; ótimo já inteiro",
            "multiplas": "Soluções ótimas múltiplas (coeficiente zero na linha Z)",
            "inteira": "Branch and Bound; arredondamento inviável e subótimo",
            "dieta": "Minimização com ≥ (Big M); região ilimitada, mas com mínimo",
            "inviavel": "Detecção de inviabilidade (artificial positiva na base)",
            "ilimitado": "Detecção de ilimitado (teste da razão sem linha)"}
    for chave, d in py.items():
        p_ = php[chave]
        st = {"optimal": "ótimo", "infeasible": "inviável", "unbounded": "ilimitado"}[p_["status"]]
        resumo.append([d["nome"], st, fmt(p_["z"]), fmt(p_["inteiro_z"]), str(max(len(p_["quadros"]) - 1, 0)), foco[chave]])
    L += [tabela(linhas_tabela(["Modelo", "Status", "Z*", "Z inteiro", "Pivôs", "O que exercita"], resumo),
                 [4.4 * cm, 1.7 * cm, 1.4 * cm, 1.7 * cm, 1.2 * cm, 6.6 * cm])]
    for i, (chave, d) in enumerate(py.items(), 1):
        d = dict(d)
        d["php"] = php[chave]
        L += capitulo_modelo(i, chave, d)

    # ---- 7 conclusão
    L += [PageBreak(), P("7. Conclusão e limites", h1),
          P(f"Os {total} testes cruzados entre o back-end PHP e as bibliotecas Python concordam nos sete modelos: mesmos status, mesmos valores ótimos, mesmas soluções inteiras e mesmo dual. "
            "O ponto de maior risco numérico, o Big M, funciona porque M é tratado de forma simbólica."),
          P("Limites que valem registrar:", h3),
          P("• O gráfico só existe para modelos com 2 variáveis; o Simplex, o Branch and Bound e o dual aceitam de 2 a 6.<br/>"
            "• O Branch and Bound tem limite de 3000 nós ou 2 segundos; nesses casos a tela avisa que a solução inteira pode ser parcial. Nos 7 exemplos nenhum dos limites foi atingido (o maior usou 9 nós).<br/>"
            "• A comparação com o Python usa tolerância relativa de 10⁻⁶. Em modelos com soluções ótimas múltiplas, só Z* é comparado, porque cada biblioteca pode devolver um vértice diferente do mesmo segmento.<br/>"
            "• Os preços-sombra do dual só foram comparados nos modelos em que o dual tem solução única."),
          P("O PDF foi gerado por <font name='DVM'>gerar_pdf.py</font> a partir dos resultados reais; se o back-end mudar, basta rodar os três comandos da seção 5 para atualizá-lo.", nota)]

    doc = SimpleDocTemplate(str(SAIDA), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2.2 * cm,
                            title="Dr. Pivô — Back-end e cálculos", author="André Luis Caldeira Jorge dos Santos; Leonardo Rodrigues Andrade Freitas")
    doc.build(L, onFirstPage=lambda c, d: None, onLaterPages=rodape)
    print("PDF:", SAIDA, SAIDA.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
