"""Deterministic scientific calculation engines for KENNETH AI."""
from __future__ import annotations

import re
from fractions import Fraction
from math import gcd
from functools import reduce
from typing import Any

import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr, standard_transformations, implicit_multiplication_application,
    convert_xor,
)

TRANSFORMS = standard_transformations + (implicit_multiplication_application, convert_xor)
SAFE_GLOBALS = {
    "__builtins__": {},
    "Symbol": sp.Symbol, "Integer": sp.Integer, "Float": sp.Float,
    "Rational": sp.Rational, "Add": sp.Add, "Mul": sp.Mul, "Pow": sp.Pow,
}
SAFE_LOCALS = {
    name: getattr(sp, name) for name in (
        "sin cos tan asin acos atan sinh cosh tanh sqrt exp log Abs "
        "pi E oo factorial gamma erf floor ceiling Min Max"
    ).split()
}
SAFE_LOCALS.update({"ln": sp.log, "abs": sp.Abs})


def parse_math(text: str) -> sp.Expr:
    source = text.strip()
    if not source or len(source) > 240:
        raise ValueError("Expression vide ou trop longue (240 caractères maximum).")
    if not re.fullmatch(r"[A-Za-z0-9_+\-*/^().,\s]+", source):
        raise ValueError("Caractères non autorisés dans l'expression.")
    names = set(re.findall(r"[A-Za-z_][A-Za-z_0-9]*", source))
    allowed = set(SAFE_LOCALS) | {"x", "y", "z", "t", "a", "b", "c", "n"}
    unknown = names - allowed
    if unknown:
        raise ValueError("Symbole ou fonction non reconnu : " + ", ".join(sorted(unknown)))
    return parse_expr(source, local_dict={**SAFE_LOCALS, **{n: sp.Symbol(n) for n in allowed}},
                      global_dict=SAFE_GLOBALS, transformations=TRANSFORMS, evaluate=True)


def _format(value: Any) -> str:
    if isinstance(value, (list, tuple)):
        return "\n".join(_format(v) for v in value)
    return str(value)



def _graph_data(expression: sp.Expr, variable: sp.Symbol, lower: float = -10.0, upper: float = 10.0) -> dict[str, Any] | None:
    """Return bounded real samples for a lightweight frontend graph."""
    try:
        if not lower < upper or max(abs(lower), abs(upper)) > 1e6:
            return None
        points = []
        for index in range(121):
            x_value = lower + (upper - lower) * index / 120
            try:
                y_value = complex(sp.N(expression.subs(variable, x_value), 14))
                y = round(y_value.real, 8) if abs(y_value.imag) < 1e-9 and abs(y_value.real) < 1e8 else None
            except (TypeError, ValueError, OverflowError, ZeroDivisionError):
                y = None
            points.append({"x": round(x_value, 6), "y": y})
        finite = [p["y"] for p in points if p["y"] is not None]
        if len(finite) < 3 or max(finite) - min(finite) > 1e8:
            return None
        return {"variable": str(variable), "expression": str(expression), "x_min": lower, "x_max": upper,
                "y_min": min([0.0] + finite), "y_max": max([0.0] + finite), "points": points}
    except Exception:
        return None


def _math_solution_steps(op: str, expression: sp.Expr, variable: sp.Symbol, result: Any,
                         data: dict[str, Any]) -> list[str]:
    steps = ["Fonction de départ : f(" + str(variable) + ") = " + str(expression)]
    if op == "differentiate":
        terms = expression.as_ordered_terms()
        steps += ["On dérive chaque terme par rapport à " + str(variable) + ".",
                  "Règles : (u + v)' = u' + v' ; (xⁿ)' = n·xⁿ⁻¹."]
        steps += ["Dérivée de " + str(term) + " : " + str(sp.diff(term, variable)) for term in terms]
        steps += ["Dérivée obtenue : f'(" + str(variable) + ") = " + str(result)]
    elif op == "integrate":
        terms = expression.as_ordered_terms()
        steps += ["On cherche une primitive F telle que F' = f.",
                  "On intègre chaque terme séparément."]
        steps += ["Primitive de " + str(term) + " : " + str(sp.integrate(term, variable)) for term in terms]
        steps += ["Primitive générale : F(" + str(variable) + ") = " + str(result) + " + C"]
    elif op == "definite_integral":
        a, b = parse_math(str(data.get("lower", "0"))), parse_math(str(data.get("upper", "1")))
        primitive = sp.integrate(expression, variable)
        steps += ["Bornes : a = " + str(a) + " et b = " + str(b) + ".",
                  "Primitive : F(x) = " + str(primitive) + ".",
                  "Théorème fondamental : ∫ₐᵇ f(x) dx = F(b) − F(a).",
                  "Application : F(" + str(b) + ") − F(" + str(a) + ") = " + str(result) + ".",
                  "Il s'agit d'une aire algébrique : les parties sous l'axe des abscisses sont négatives."]
    elif op == "solve":
        steps += ["On pose f(" + str(variable) + ") = 0.",
                  "On recherche les valeurs qui annulent l'expression.",
                  "Ensemble des solutions : " + str(result)]
    elif op == "limit":
        steps += ["On étudie le comportement de la fonction au voisinage du point demandé.",
                  "On applique les règles de limites et les simplifications symboliques.",
                  "Limite obtenue : " + str(result)]
    elif op == "evaluate":
        steps += ["On remplace les variables par les valeurs fournies.",
                  "On respecte les priorités opératoires.",
                  "Valeur obtenue : " + str(result)]
    else:
        steps += ["Transformation symbolique : " + op + ".",
                  "Résultat après traitement exact : " + str(result)]
    return steps


def math_calculate(data: dict[str, Any]) -> dict[str, Any]:
    op = str(data.get("operation", "evaluate")).lower()
    expression = parse_math(str(data.get("expression", "")))
    variable_name = str(data.get("variable", "x"))
    if variable_name not in {"x", "y", "z", "t", "a", "b", "c", "n"}:
        raise ValueError("Variable non autorisée.")
    variable = sp.Symbol(variable_name)
    steps: list[str] = ["Expression interprétée : " + str(expression)]
    if op == "evaluate":
        substitutions = data.get("values", {})
        if not isinstance(substitutions, dict) or len(substitutions) > 12:
            raise ValueError("Fournis un dictionnaire de valeurs valide (12 variables maximum).")
        mapping = {}
        for key, value in substitutions.items():
            if str(key) not in {"x", "y", "z", "t", "a", "b", "c", "n"}:
                raise ValueError("Variable de substitution non autorisée.")
            mapping[sp.Symbol(str(key))] = parse_math(str(value))
        result = expression.subs(mapping)
        steps.append("Substitutions : " + (str(mapping) if mapping else "aucune"))
    elif op == "simplify":
        result = sp.simplify(expression)
        steps.append("Réduction algébrique effectuée.")
    elif op == "factor":
        result = sp.factor(expression)
        steps.append("Factorisation effectuée.")
    elif op == "expand":
        result = sp.expand(expression)
        steps.append("Développement effectué.")
    elif op == "differentiate":
        result = sp.diff(expression, variable)
        steps.append("Règles de dérivation appliquées par rapport à " + variable_name + ".")
    elif op == "integrate":
        result = sp.integrate(expression, variable)
        steps.append("Primitive recherchée par rapport à " + variable_name + ".")
    elif op == "definite_integral":
        a, b = parse_math(str(data.get("lower", "0"))), parse_math(str(data.get("upper", "1")))
        result = sp.integrate(expression, (variable, a, b))
        steps.extend(["Bornes : " + str(a) + " à " + str(b), "Intégration exacte si elle est disponible."])
    elif op == "limit":
        point = parse_math(str(data.get("point", "0")))
        direction = str(data.get("direction", "+"))
        if direction not in {"+", "-", "+-"}: raise ValueError("Direction de limite invalide.")
        result = sp.limit(expression, variable, point, dir=direction)
        steps.append("Limite lorsque " + variable_name + " tend vers " + str(point) + ".")
    elif op == "solve":
        result = sp.solve(sp.Eq(expression, 0), variable)
        steps.append("Résolution de l'équation " + str(expression) + " = 0.")
    elif op == "statistics":
        raw = data.get("numbers", [])
        if not isinstance(raw, list) or not raw or len(raw) > 10000:
            raise ValueError("Fournis entre 1 et 10 000 valeurs numériques.")
        numbers = [sp.Float(str(v)) for v in raw]
        mean = sp.Add(*numbers) / len(numbers)
        ordered = sorted(numbers, key=float)
        middle = len(ordered) // 2
        median = ordered[middle] if len(ordered) % 2 else (ordered[middle-1] + ordered[middle]) / 2
        variance = sp.Add(*[(v-mean)**2 for v in numbers]) / len(numbers)
        result = {"count": len(numbers), "sum": sp.sstr(sum(numbers)), "mean": sp.sstr(sp.N(mean, 12)),
                  "median": sp.sstr(sp.N(median, 12)), "variance": sp.sstr(sp.N(variance, 12)),
                  "standard_deviation": sp.sstr(sp.N(sp.sqrt(variance), 12)),
                  "minimum": str(min(numbers)), "maximum": str(max(numbers))}
        steps.append("Statistiques descriptives calculées sur " + str(len(numbers)) + " valeurs.")
        rendered = "\n".join(f"{key} : {value}" for key, value in result.items())
        return {"domain": "math", "operation": op, "result": rendered, "exact": rendered,
                "approximation": None, "steps": steps,
                "table": {"headers": ["Indicateur", "Valeur"], "rows": [["Nombre de valeurs", result["count"]], ["Somme", result["sum"]], ["Moyenne", result["mean"]], ["Médiane", result["median"]], ["Variance", result["variance"]], ["Écart-type", result["standard_deviation"]], ["Minimum", result["minimum"]], ["Maximum", result["maximum"]]]},
                "engine": "KENNETH AI Statistical Mathematics Engine"}
    elif op == "matrix":
        rows = data.get("matrix")
        if not isinstance(rows, list) or not rows or len(rows) > 12:
            raise ValueError("Matrice invalide (maximum 12 × 12).")
        matrix = sp.Matrix(rows)
        if matrix.rows > 12 or matrix.cols > 12: raise ValueError("Matrice trop grande.")
        action = str(data.get("matrix_action", "determinant"))
        if action == "determinant": result = matrix.det()
        elif action == "inverse": result = matrix.inv()
        elif action == "transpose": result = matrix.T
        elif action == "rank": result = matrix.rank()
        elif action == "rref": result = matrix.rref()[0]
        else: raise ValueError("Opération matricielle inconnue.")
        steps.append("Matrice : " + str(matrix.rows) + " × " + str(matrix.cols))
    else:
        raise ValueError("Opération mathématique non prise en charge.")
    if isinstance(result, sp.MatrixBase):
        rendered = str(result)
        approximation = None
    elif isinstance(result, (list, tuple)):
        rendered = ", ".join(map(str, result))
        approximation = None
    else:
        rendered = str(result)
        approximation = str(sp.N(result, 14)) if getattr(result, "is_number", False) else None
    if op not in {"matrix", "statistics"}:
        steps = _math_solution_steps(op, expression, variable, result, data)
    graph = None
    if op not in {"matrix", "statistics"}:
        graph_lower, graph_upper = -10.0, 10.0
        if op == "definite_integral":
            try:
                graph_lower = float(sp.N(parse_math(str(data.get("lower", "0")))))
                graph_upper = float(sp.N(parse_math(str(data.get("upper", "1")))))
                if graph_lower == graph_upper:
                    graph_lower, graph_upper = -10.0, 10.0
            except Exception:
                pass
        graph = _graph_data(expression, variable, graph_lower, graph_upper)
        if graph is not None and op == "definite_integral":
            graph["area_lower"] = graph_lower
            graph["area_upper"] = graph_upper
    return {"domain": "math", "operation": op, "result": rendered, "exact": rendered,
            "approximation": approximation, "steps": steps, "graph": graph,
            "explanation": "Les étapes détaillent la méthode symbolique. Le graphique représente la fonction de départ.",
            "engine": "KENNETH AI Symbolic Mathematics Engine (SymPy)"}


PHYSICS = {
    "speed": ("v = d / t", "v", "distance / time"),
    "distance": ("d = v * t", "d", "speed * time"),
    "time": ("t = d / v", "t", "distance / speed"),
    "force": ("F = m * a", "F", "mass * acceleration"),
    "weight": ("P = m * g", "P", "mass * gravitational acceleration"),
    "kinetic_energy": ("Ec = m * v^2 / 2", "Ec", "joule"),
    "potential_energy": ("Ep = m * g * h", "Ep", "joule"),
    "work": ("W = F * d", "W", "joule"),
    "power": ("P = W / t", "P", "watt"),
    "density": ("rho = m / V", "rho", "kg/m³"),
    "pressure": ("p = F / A", "p", "pascal"),
    "ohm_voltage": ("U = R * I", "U", "volt"),
    "ohm_current": ("I = U / R", "I", "ampere"),
    "ohm_resistance": ("R = U / I", "R", "ohm"),
    "electrical_power": ("P = U * I", "P", "watt"),
    "heat": ("Q = m * c * deltaT", "Q", "joule"),
    "wave_speed": ("v = f * wavelength", "v", "m/s"),
    "gravitational_force": ("F = G * m1 * m2 / r^2", "F", "newton"),
}
PHYSICS_CONSTANTS = {"g": 9.80665, "G": 6.67430e-11}

def physics_calculate(data: dict[str, Any]) -> dict[str, Any]:
    formula_key = str(data.get("formula", ""))
    if formula_key not in PHYSICS: raise ValueError("Formule de physique inconnue.")
    formula, target, unit = PHYSICS[formula_key]
    values = data.get("values", {})
    if not isinstance(values, dict) or len(values) > 12: raise ValueError("Valeurs physiques invalides.")
    symbols = {name: sp.Symbol(name) for name in ("m", "a", "v", "d", "t", "g", "h", "F", "W", "P", "rho", "V", "p", "A", "U", "R", "I", "Q", "c", "deltaT", "f", "wavelength", "m1", "m2", "r", "G")}
    equations = {
        "speed": sp.Eq(symbols["v"], symbols["d"]/symbols["t"]),
        "distance": sp.Eq(symbols["d"], symbols["v"]*symbols["t"]),
        "time": sp.Eq(symbols["t"], symbols["d"]/symbols["v"]),
        "force": sp.Eq(symbols["F"], symbols["m"]*symbols["a"]),
        "weight": sp.Eq(symbols["P"], symbols["m"]*symbols["g"]),
        "kinetic_energy": sp.Eq(sp.Symbol("Ec"), symbols["m"]*symbols["v"]**2/2),
        "potential_energy": sp.Eq(sp.Symbol("Ep"), symbols["m"]*symbols["g"]*symbols["h"]),
        "work": sp.Eq(symbols["W"], symbols["F"]*symbols["d"]),
        "power": sp.Eq(symbols["P"], symbols["W"]/symbols["t"]),
        "density": sp.Eq(symbols["rho"], symbols["m"]/symbols["V"]),
        "pressure": sp.Eq(symbols["p"], symbols["F"]/symbols["A"]),
        "ohm_voltage": sp.Eq(symbols["U"], symbols["R"]*symbols["I"]),
        "ohm_current": sp.Eq(symbols["I"], symbols["U"]/symbols["R"]),
        "ohm_resistance": sp.Eq(symbols["R"], symbols["U"]/symbols["I"]),
        "electrical_power": sp.Eq(symbols["P"], symbols["U"]*symbols["I"]),
        "heat": sp.Eq(symbols["Q"], symbols["m"]*symbols["c"]*symbols["deltaT"]),
        "wave_speed": sp.Eq(symbols["v"], symbols["f"]*symbols["wavelength"]),
        "gravitational_force": sp.Eq(symbols["F"], symbols["G"]*symbols["m1"]*symbols["m2"]/symbols["r"]**2),
    }
    equation = equations[formula_key]
    substitutions = {}
    for key, value in values.items():
        if key not in symbols and key not in PHYSICS_CONSTANTS: raise ValueError("Variable inconnue : " + str(key))
        number = float(value)
        if not sp.Float(number).is_finite: raise ValueError("Valeur non finie.")
        substitutions[symbols[key] if key in symbols else sp.Symbol(key)] = number
    for key, value in PHYSICS_CONSTANTS.items():
        substitutions.setdefault(sp.Symbol(key), value)
    missing = [s for s in equation.free_symbols if s != sp.Symbol(target) and s not in substitutions]
    if missing: raise ValueError("Valeurs manquantes : " + ", ".join(map(str, missing)))
    solved = sp.solve(equation.subs(substitutions), sp.Symbol(target))
    if not solved: raise ValueError("Impossible de déterminer la variable cible avec ces données.")
    result = sp.N(solved[0], 12)
    return {"domain": "physics", "formula": formula, "target": target,
            "result": str(result), "unit": unit,
            "steps": ["Formule : " + formula, "Valeurs fournies : " + str(values),
                      "Constantes utilisées : " + str({k:v for k,v in PHYSICS_CONSTANTS.items() if k in formula}),
                      target + " = " + str(result) + (" " + unit if unit else "")],
            "engine": "KENNETH AI Physics Formula Engine"}


ATOMIC_MASS = {
"H":1.008,"He":4.0026,"Li":6.94,"Be":9.0122,"B":10.81,"C":12.011,"N":14.007,"O":15.999,"F":18.998,"Ne":20.180,
"Na":22.990,"Mg":24.305,"Al":26.982,"Si":28.085,"P":30.974,"S":32.06,"Cl":35.45,"Ar":39.948,"K":39.098,"Ca":40.078,
"Fe":55.845,"Cu":63.546,"Zn":65.38,"Br":79.904,"Ag":107.868,"I":126.904,"Ba":137.327,"Au":196.967,"Hg":200.592,"Pb":207.2}
def parse_formula(formula: str) -> dict[str, int]:
    tokens = re.findall(r"[A-Z][a-z]?|\d+|[()]", formula)
    if "".join(tokens) != formula or not tokens: raise ValueError("Formule chimique invalide : " + formula)
    index = 0
    def group() -> dict[str,int]:
        nonlocal index
        counts: dict[str,int] = {}
        while index < len(tokens) and tokens[index] != ")":
            if tokens[index] == "(":
                index += 1; nested = group()
                if index >= len(tokens) or tokens[index] != ")": raise ValueError("Parenthèse chimique non fermée.")
                index += 1
                mult = int(tokens[index]) if index < len(tokens) and tokens[index].isdigit() else 1
                if index < len(tokens) and tokens[index].isdigit(): index += 1
                for el,n in nested.items(): counts[el] = counts.get(el,0)+n*mult
            elif tokens[index][0].isupper():
                el=tokens[index]; index+=1
                if el not in ATOMIC_MASS: raise ValueError("Masse atomique absente pour : "+el)
                mult=int(tokens[index]) if index<len(tokens) and tokens[index].isdigit() else 1
                if index<len(tokens) and tokens[index].isdigit(): index+=1
                counts[el]=counts.get(el,0)+mult
            else: raise ValueError("Indice chimique inattendu.")
        return counts
    result=group()
    if index != len(tokens): raise ValueError("Formule chimique mal formée.")
    return result

def chemistry_calculate(data: dict[str, Any]) -> dict[str, Any]:
    op=str(data.get("operation","balance"))
    if op=="molar_mass":
        formula=str(data.get("formula",""))
        atoms=parse_formula(formula)
        mass=sum(ATOMIC_MASS[e]*n for e,n in atoms.items())
        return {"domain":"chemistry","result":f"{mass:.6f} g/mol","steps":["Formule : "+formula,"Composition atomique : "+str(atoms),"Masse molaire = somme des masses atomiques × indices."],"engine":"KENNETH AI Chemistry Engine"}
    if op=="ph":
        concentration=float(data.get("concentration",0))
        if concentration<=0: raise ValueError("La concentration en ions H+ doit être positive.")
        value=-sp.log(sp.Float(concentration),10)
        return {"domain":"chemistry","result":str(sp.N(value,12)),"steps":["Formule : pH = -log10([H+])","Concentration : "+str(concentration)+" mol/L","pH = "+str(sp.N(value,12))],"engine":"KENNETH AI Chemistry Engine"}
    if op=="concentration":
        amount=float(data.get("amount",0)); volume=float(data.get("volume",0))
        if amount<0 or volume<=0: raise ValueError("La quantité doit être positive ou nulle et le volume strictement positif.")
        value=amount/volume
        return {"domain":"chemistry","result":f"{value:.12g} mol/L","steps":["Formule : C = n / V","Quantité de matière : "+str(amount)+" mol","Volume : "+str(volume)+" L","Concentration : "+f"{value:.12g}"+" mol/L"],"engine":"KENNETH AI Chemistry Engine"}
    if op=="amount":
        mass=float(data.get("mass",0)); molar=float(data.get("molar_mass",0))
        if mass<0 or molar<=0: raise ValueError("Masse positive ou nulle et masse molaire strictement positive requises.")
        value=mass/molar
        return {"domain":"chemistry","result":f"{value:.12g} mol","steps":["Formule : n = m / M","Masse : "+str(mass)+" g","Masse molaire : "+str(molar)+" g/mol","Quantité : "+f"{value:.12g}"+" mol"],"engine":"KENNETH AI Chemistry Engine"}
    if op=="dilution":
        c1=float(data.get("c1",0)); v1=float(data.get("v1",0)); c2=float(data.get("c2",0)); v2=float(data.get("v2",0))
        known=sum(x>0 for x in (c1,v1,c2,v2))
        if known!=3: raise ValueError("Renseigne exactement trois valeurs positives parmi C1, V1, C2 et V2.")
        vals={"c1":c1,"v1":v1,"c2":c2,"v2":v2}
        missing=next(k for k,v in vals.items() if v<=0)
        vals[missing]=vals["c1"]*vals["v1"]/vals["v2"] if missing=="c2" else vals["c1"]*vals["v1"]/vals["c2"] if missing=="v2" else vals["c2"]*vals["v2"]/vals["v1"] if missing=="c1" else vals["c2"]*vals["v2"]/vals["c1"]
        return {"domain":"chemistry","result":f"{missing.upper()} = {vals[missing]:.12g}","steps":["Relation de dilution : C1 × V1 = C2 × V2","Valeurs utilisées : "+str(vals),"Valeur inconnue : "+missing.upper()+" = "+f"{vals[missing]:.12g}"],"engine":"KENNETH AI Chemistry Engine"}
    if op=="balance":
        equation=str(data.get("equation",""))
        if equation.count("->")!=1: raise ValueError("Écris l'équation avec ->, par exemple H2 + O2 -> H2O.")
        left,right=equation.split("->")
        reactants=[x.strip() for x in left.split("+") if x.strip()]
        products=[x.strip() for x in right.split("+") if x.strip()]
        if not reactants or not products or len(reactants)+len(products)>12: raise ValueError("Équation chimique invalide ou trop longue.")
        compounds=reactants+products
        compositions=[parse_formula(x) for x in compounds]
        elements=sorted(set().union(*(c.keys() for c in compositions)))
        matrix=[]
        for element in elements:
            matrix.append([c.get(element,0)*(1 if i<len(reactants) else -1) for i,c in enumerate(compositions)])
        null=sp.Matrix(matrix).nullspace()
        if not null: raise ValueError("Aucun équilibrage entier simple trouvé pour cette réaction.")
        vector=null[0]
        denoms=[int(v.q) for v in vector]
        lcm=sp.ilcm(*denoms)
        coeff=[int(v*lcm) for v in vector]
        common=reduce(gcd,[abs(v) for v in coeff if v])
        coeff=[v//common for v in coeff]
        if all(v<0 for v in coeff): coeff=[-v for v in coeff]
        if any(v<=0 for v in coeff): raise ValueError("Cette réaction nécessite une vérification manuelle.")
        formatted=" + ".join((str(coeff[i])+" " if coeff[i]!=1 else "")+reactants[i] for i in range(len(reactants)))+" -> "+" + ".join((str(coeff[len(reactants)+i])+" " if coeff[len(reactants)+i]!=1 else "")+products[i] for i in range(len(products)))
        return {"domain":"chemistry","result":formatted,"steps":["Réaction initiale : "+equation,"Atomes recensés : "+", ".join(elements),"Coefficients entiers minimaux : "+", ".join(map(str,coeff)),"Équation équilibrée : "+formatted],"engine":"KENNETH AI Stoichiometry Engine"}
    raise ValueError("Opération de chimie non prise en charge.")


def calculate_science(data: dict[str, Any]) -> dict[str, Any]:
    domain=str(data.get("domain","math")).lower()
    if domain=="math": return math_calculate(data)
    if domain=="physics": return physics_calculate(data)
    if domain=="chemistry": return chemistry_calculate(data)
    raise ValueError("Domaine inconnu. Choisis math, physics ou chemistry.")
