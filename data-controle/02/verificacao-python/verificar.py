"""Verificação independente do back-end do Dr. Pivô.

Resolve cada exemplo com bibliotecas Python e compara com o que o PHP calculou
(resultados-php.json, gerado por gerar_resultados_php.php).

Bibliotecas usadas e o que cada uma confere:
  scipy (linprog/HiGHS e milp)  PL contínuo, PL inteiro e preços-sombra
  PuLP (CBC)                    PL contínuo e inteiro
  OR-Tools (GLOP e SCIP)        PL contínuo e inteiro
  CVXPY (HiGHS)                 PL contínuo e inteiro
  SymPy (lpmax/lpmin)           PL contínuo em aritmética exata (frações)
  NumPy + Shapely               vértices da região viável, área e valor de Z em cada vértice
  NumPy (força bruta)           nenhum ponto inteiro da grade supera o ótimo inteiro
"""
from __future__ import annotations

import itertools
import json
import math
import sys
from fractions import Fraction
from pathlib import Path

import numpy as np
from scipy.optimize import linprog, milp, LinearConstraint, Bounds

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
TOL = 1e-6


# ---------------------------------------------------------------- modelo
def carregar_modelos():
    modelos = {}
    for arq in sorted((RAIZ / "examples").glob("*.json")):
        d = json.loads(arq.read_text(encoding="utf-8"))
        chave = arq.stem.split("-", 1)[1]
        modelos[chave] = {
            "nome": d["name"],
            "tipo": d["type"],
            "c": [float(v) for v in d["c"]],
            "A": [[float(v) for v in linha] for linha in d["A"]],
            "ops": list(d["ops"]),
            "b": [float(v) for v in d["b"]],
        }
    return modelos


def res(status, z=None, x=None, **extra):
    r = {"status": status, "z": None if z is None else float(z),
         "x": None if x is None else [float(v) for v in x]}
    r.update(extra)
    return r


# ---------------------------------------------------------------- scipy
def scipy_lp(m):
    sinal = -1.0 if m["tipo"] == "max" else 1.0
    c = sinal * np.array(m["c"])
    A, b, ops = np.array(m["A"]), np.array(m["b"]), m["ops"]
    ub = [i for i, o in enumerate(ops) if o != "="]
    eq = [i for i, o in enumerate(ops) if o == "="]
    A_ub = np.array([A[i] * (1 if ops[i] == "<=" else -1) for i in ub]) if ub else None
    b_ub = np.array([b[i] * (1 if ops[i] == "<=" else -1) for i in ub]) if ub else None
    r = linprog(c, A_ub=A_ub, b_ub=b_ub, A_eq=A[eq] if eq else None,
                b_eq=b[eq] if eq else None, bounds=(0, None), method="highs")
    nome = {0: "optimal", 2: "infeasible", 3: "unbounded"}.get(r.status, "erro")
    if nome != "optimal":
        return res(nome)
    return res(nome, sinal * r.fun, r.x)


def scipy_milp(m):
    sinal = -1.0 if m["tipo"] == "max" else 1.0
    n = len(m["c"])
    lb, ub = [], []
    for o, rhs in zip(m["ops"], m["b"]):
        lb.append(rhs if o in (">=", "=") else -np.inf)
        ub.append(rhs if o in ("<=", "=") else np.inf)
    r = milp(sinal * np.array(m["c"]), constraints=LinearConstraint(np.array(m["A"]), lb, ub),
             integrality=np.ones(n), bounds=Bounds(0, np.inf))
    nome = {0: "optimal", 2: "infeasible", 3: "unbounded"}.get(r.status, "erro")
    if nome != "optimal":
        return res(nome)
    return res(nome, sinal * r.fun, np.round(r.x))


def scipy_dual(m):
    """Monta o dual explicitamente e resolve: devolve W* e os preços-sombra y."""
    A, b, c, ops = np.array(m["A"]), np.array(m["b"]), np.array(m["c"]), m["ops"]
    maximizar = m["tipo"] == "max"
    limites = []
    for o in ops:
        if o == "=":
            limites.append((None, None))
        elif (o == "<=") == maximizar:   # max com <=, ou min com >=
            limites.append((0, None))
        else:
            limites.append((None, 0))
    # Dual de max:  min b'y, A'y >= c.   Dual de min:  max b'y, A'y <= c.
    if maximizar:
        r = linprog(b, A_ub=-A.T, b_ub=-c, bounds=limites, method="highs")
        w = None if r.status != 0 else r.fun
    else:
        r = linprog(-b, A_ub=A.T, b_ub=c, bounds=limites, method="highs")
        w = None if r.status != 0 else -r.fun
    nome = {0: "optimal", 2: "infeasible", 3: "unbounded"}.get(r.status, "erro")
    return res(nome, w, None if r.status != 0 else r.x)


# ---------------------------------------------------------------- PuLP
def pulp_solve(m, inteiro):
    import pulp
    prob = pulp.LpProblem("m", pulp.LpMaximize if m["tipo"] == "max" else pulp.LpMinimize)
    xs = [pulp.LpVariable(f"x{j + 1}", lowBound=0, cat="Integer" if inteiro else "Continuous")
          for j in range(len(m["c"]))]
    prob += pulp.lpDot(m["c"], xs)
    for linha, o, rhs in zip(m["A"], m["ops"], m["b"]):
        e = pulp.lpDot(linha, xs)
        prob += (e <= rhs) if o == "<=" else (e >= rhs) if o == ">=" else (e == rhs)
    prob.solve(pulp.PULP_CBC_CMD(msg=0))
    nome = {"Optimal": "optimal", "Infeasible": "infeasible", "Unbounded": "unbounded"}.get(
        pulp.LpStatus[prob.status], "indefinido")
    if nome != "optimal":
        return res(nome)
    return res(nome, pulp.value(prob.objective), [v.value() for v in xs])


# ---------------------------------------------------------------- OR-Tools
def ortools_solve(m, inteiro):
    from ortools.linear_solver import pywraplp
    s = pywraplp.Solver.CreateSolver("SCIP" if inteiro else "GLOP")
    inf = s.infinity()
    xs = [s.IntVar(0, inf, f"x{j}") if inteiro else s.NumVar(0, inf, f"x{j}") for j in range(len(m["c"]))]
    for linha, o, rhs in zip(m["A"], m["ops"], m["b"]):
        e = sum(a * x for a, x in zip(linha, xs))
        s.Add(e <= rhs if o == "<=" else e >= rhs if o == ">=" else e == rhs)
    obj = sum(a * x for a, x in zip(m["c"], xs))
    s.Maximize(obj) if m["tipo"] == "max" else s.Minimize(obj)
    # Sem pré-processamento o GLOP diferencia ilimitado de inviável.
    params = pywraplp.MPSolverParameters()
    params.SetIntegerParam(params.PRESOLVE, params.PRESOLVE_OFF)
    st = s.Solve(params)
    nome = {pywraplp.Solver.OPTIMAL: "optimal", pywraplp.Solver.INFEASIBLE: "infeasible",
            pywraplp.Solver.UNBOUNDED: "unbounded"}.get(st, "indefinido")
    if nome != "optimal":
        return res(nome)
    return res(nome, s.Objective().Value(), [x.solution_value() for x in xs])


# ---------------------------------------------------------------- CVXPY
def cvxpy_solve(m, inteiro):
    import cvxpy as cp
    n = len(m["c"])
    x = cp.Variable(n, integer=inteiro)
    cons = [x >= 0]
    for linha, o, rhs in zip(m["A"], m["ops"], m["b"]):
        e = np.array(linha) @ x
        cons.append(e <= rhs if o == "<=" else e >= rhs if o == ">=" else e == rhs)
    f = np.array(m["c"]) @ x
    prob = cp.Problem(cp.Maximize(f) if m["tipo"] == "max" else cp.Minimize(f), cons)
    prob.solve(solver=cp.HIGHS)
    nome = {"optimal": "optimal", "infeasible": "infeasible", "unbounded": "unbounded"}.get(prob.status, "indefinido")
    if nome != "optimal":
        return res(nome)
    return res(nome, prob.value, x.value)


# ---------------------------------------------------------------- SymPy (exato)
def sympy_exato(m):
    from sympy import Eq, Rational, symbols
    from sympy.solvers.simplex import lpmax, lpmin, InfeasibleLPError, UnboundedLPError
    n = len(m["c"])
    xs = symbols(f"x1:{n + 1}")
    q = lambda v: Rational(str(v))
    f = sum(q(a) * x for a, x in zip(m["c"], xs))
    cons = [x >= 0 for x in xs]
    for linha, o, rhs in zip(m["A"], m["ops"], m["b"]):
        e = sum(q(a) * x for a, x in zip(linha, xs))
        cons.append(e <= q(rhs) if o == "<=" else e >= q(rhs) if o == ">=" else Eq(e, q(rhs)))
    try:
        valor, ponto = (lpmax if m["tipo"] == "max" else lpmin)(f, cons)
    except InfeasibleLPError:
        return res("infeasible")
    except UnboundedLPError:
        return res("unbounded")
    xv = [ponto[x] for x in xs]
    return res("optimal", float(valor), [float(v) for v in xv],
               z_fracao=str(valor), x_fracao=[str(v) for v in xv])


# ---------------------------------------------------------------- geometria
def geometria(m):
    """Vértices por interseção de pares de retas (NumPy) e área do polígono (Shapely)."""
    A, b, ops = np.array(m["A"]), np.array(m["b"]), m["ops"]
    n = A.shape[1]
    # hiperplanos: restrições + eixos x_j = 0
    H = [(A[i], b[i]) for i in range(len(b))] + [(np.eye(n)[j], 0.0) for j in range(n)]

    def viavel(p):
        if np.any(p < -1e-9):
            return False
        for linha, o, rhs in zip(A, ops, b):
            v = linha @ p
            if (o == "<=" and v > rhs + 1e-9) or (o == ">=" and v < rhs - 1e-9) or (o == "=" and abs(v - rhs) > 1e-9):
                return False
        return True

    vertices = []
    for combo in itertools.combinations(range(len(H)), n):
        M = np.array([H[k][0] for k in combo])
        if abs(np.linalg.det(M)) < 1e-12:
            continue
        p = np.linalg.solve(M, np.array([H[k][1] for k in combo]))
        if viavel(p) and not any(np.allclose(p, q, atol=1e-9) for q in vertices):
            vertices.append(p)
    # região ilimitada? maximiza a soma das variáveis: se ilimitado, a região é ilimitada
    teste = linprog(-np.ones(n), A_ub=np.array([a * (1 if o == "<=" else -1) for a, o in zip(A, ops) if o != "="]) if any(o != "=" for o in ops) else None,
                    b_ub=np.array([v * (1 if o == "<=" else -1) for v, o in zip(b, ops) if o != "="]) if any(o != "=" for o in ops) else None,
                    A_eq=A[[i for i, o in enumerate(ops) if o == "="]] if "=" in ops else None,
                    b_eq=b[[i for i, o in enumerate(ops) if o == "="]] if "=" in ops else None,
                    bounds=(0, None), method="highs")
    ilimitada = teste.status == 3
    area = None
    if n == 2 and len(vertices) >= 3 and not ilimitada:
        from shapely.geometry import MultiPoint
        area = float(MultiPoint([tuple(v) for v in vertices]).convex_hull.area)
    zs = [float(np.dot(m["c"], v)) for v in vertices]
    return {"vertices": [[float(t) for t in v] for v in vertices], "z_nos_vertices": zs,
            "area": area, "ilimitada": bool(ilimitada)}


def forca_bruta(m, limite=30):
    """Nenhum ponto inteiro de 0..limite^2 viável é melhor que o ótimo inteiro (só n = 2)."""
    if len(m["c"]) != 2:
        return None
    g = np.arange(limite + 1)
    X1, X2 = np.meshgrid(g, g)
    ok = np.ones_like(X1, dtype=bool)
    for (a1, a2), o, rhs in zip(m["A"], m["ops"], m["b"]):
        v = a1 * X1 + a2 * X2
        ok &= (v <= rhs + 1e-9) if o == "<=" else (v >= rhs - 1e-9) if o == ">=" else (np.abs(v - rhs) < 1e-9)
    if not ok.any():
        return {"viaveis": 0, "melhor_z": None, "melhor_x": None}
    Z = m["c"][0] * X1 + m["c"][1] * X2
    Zv = np.where(ok, Z, -np.inf if m["tipo"] == "max" else np.inf)
    k = np.argmax(Zv) if m["tipo"] == "max" else np.argmin(Zv)
    return {"viaveis": int(ok.sum()), "melhor_z": float(Zv.flat[k]),
            "melhor_x": [int(X1.flat[k]), int(X2.flat[k])]}


# ---------------------------------------------------------------- comparação
def perto(a, b, tol=TOL):
    return a is not None and b is not None and abs(a - b) <= tol * max(1.0, abs(a), abs(b))


def viavel_no_modelo(m, x):
    for linha, o, rhs in zip(m["A"], m["ops"], m["b"]):
        v = float(np.dot(linha, x))
        if (o == "<=" and v > rhs + 1e-6) or (o == ">=" and v < rhs - 1e-6) or (o == "=" and abs(v - rhs) > 1e-6):
            return False
    return all(t >= -1e-9 for t in x)


def main():
    php = json.loads((AQUI / "resultados-php.json").read_text(encoding="utf-8"))
    modelos = carregar_modelos()
    saida, falhas, total = {}, 0, 0

    for chave, m in modelos.items():
        p = php[chave]
        lp = {
            "scipy.linprog (HiGHS)": scipy_lp(m),
            "PuLP (CBC)": pulp_solve(m, False),
            "OR-Tools (GLOP)": ortools_solve(m, False),
            "CVXPY (HiGHS)": cvxpy_solve(m, False),
            "SymPy (exato)": sympy_exato(m),
        }
        ints = {
            "scipy.milp (HiGHS)": scipy_milp(m),
            "PuLP (CBC)": pulp_solve(m, True),
            "OR-Tools (SCIP)": ortools_solve(m, True),
            "CVXPY (HiGHS)": cvxpy_solve(m, True),
        }
        dual = scipy_dual(m)
        geo = geometria(m)
        bruta = forca_bruta(m)

        checks = []

        def add(item, ok, php_v, py_v):
            checks.append({"item": item, "ok": bool(ok), "php": php_v, "python": py_v})

        unico = p["alternativas"] == 0
        for nome, r in lp.items():
            add(f"LP status ({nome})", r["status"] == p["status"], p["status"], r["status"])
            if p["status"] == "optimal" and r["status"] == "optimal":
                add(f"LP Z* ({nome})", perto(r["z"], p["z"]), p["z"], r["z"])
                if unico:
                    add(f"LP x* ({nome})", all(perto(a, b) for a, b in zip(r["x"], p["x"])), p["x"], r["x"])
        if p["status"] == "optimal":
            add("PHP: x* é viável e dá o Z* informado",
                viavel_no_modelo(m, p["x"]) and perto(float(np.dot(m["c"], p["x"])), p["z"]), p["x"], p["z"])
            for nome, r in ints.items():
                add(f"PLI status ({nome})", r["status"] == "optimal", "optimal", r["status"])
                add(f"PLI Z inteiro ({nome})", perto(r["z"], p["inteiro_z"]), p["inteiro_z"], r["z"])
            add("PHP: x inteiro é viável e dá o Z inteiro",
                viavel_no_modelo(m, p["inteiro_x"]) and all(float(t).is_integer() for t in p["inteiro_x"])
                and perto(float(np.dot(m["c"], p["inteiro_x"])), p["inteiro_z"]), p["inteiro_x"], p["inteiro_z"])
            if bruta:
                add("Força bruta (grade 0..30) = Z inteiro", perto(bruta["melhor_z"], p["inteiro_z"]), p["inteiro_z"], bruta["melhor_z"])
            add("Dual: W* = Z* (dualidade forte)", dual["status"] == "optimal" and perto(dual["z"], p["z"]) and perto(p["dual_z"], p["z"]), p["dual_z"], dual["z"])
            add("Preços-sombra do PHP = dual explícito do SciPy",
                dual["x"] is not None and all(perto(a, b) for a, b in zip(dual["x"], p["precos_sombra"])),
                p["precos_sombra"], dual["x"])
            if not geo["ilimitada"] and geo["z_nos_vertices"]:
                melhor = max(geo["z_nos_vertices"]) if m["tipo"] == "max" else min(geo["z_nos_vertices"])
                add("Melhor vértice (NumPy) = Z*", perto(melhor, p["z"]), p["z"], melhor)
        else:
            add("Dual: status coerente com o primal", dual["status"] in ("infeasible", "unbounded"), p["status"], dual["status"])
            if p["status"] == "infeasible":
                add("Região viável vazia (NumPy)", len(geo["vertices"]) == 0, 0, len(geo["vertices"]))
            if bruta:
                add("Força bruta: sem pontos inteiros viáveis" if p["status"] == "infeasible" else "Força bruta: ilimitado cresce com o limite",
                    (bruta["viaveis"] == 0) if p["status"] == "infeasible" else bruta["viaveis"] > 0, p["status"], bruta["viaveis"])

        total += len(checks)
        falhas += sum(1 for c in checks if not c["ok"])
        saida[chave] = {"nome": m["nome"], "modelo": m, "php": p, "lp": lp, "inteiro": ints,
                        "dual": dual, "geometria": geo, "forca_bruta": bruta, "conferencias": checks}
        print(f"{chave:13s} {sum(c['ok'] for c in checks):3d}/{len(checks):3d} conferências ok")
        for c in checks:
            if not c["ok"]:
                print("   DIVERGE:", c)

    (AQUI / "resultados-python.json").write_text(json.dumps(saida, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nTotal: {total - falhas}/{total} conferências ok")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
