"""Group the calculus archives' structured questions by syllabus topic."""

import json
import re
import unicodedata
from pathlib import Path

ARCHIVE = Path("assets/exams")

# Each line is a topic ID, a display title, and cues for the method in the prompt.
COURSES = {
    "ma16100": [
        ("Functions & Limits", [
            ("functions", "Functions, Graphs & Trigonometry", r"domain|range|trigonometr|period|amplitude|obtained from|symmetr|exponential|radioactive|half.life|one.to.one|graphs of f and g|solve (?:for|the equation)|\blog|\barc(?:sin|cos|tan)|\bsin|\bcos|\btanh"),
            ("limits", "Limits, Continuity & Asymptotes", r"\blim\b|limit|continu(?:ous|ity)|discontinu|asymptot|h[oô]pital"),
        ]),
        ("Derivatives", [
            ("definition", "Derivative Definition & Tangent Lines", r"definition of (?:the )?derivative|difference quotient|line tangent|tangent line|slope.{0,30}tangent"),
            ("implicit", "Implicit & Inverse Differentiation", r"implicit|derivative of (?:the )?inverse|f\s*[-−]\s*1\)?\s*[′']"),
            ("derivatives", "Differentiation Rules", r"derivative|differenti|[′']|\\prime|\bdy\s*(?:/\s*)?dx"),
        ]),
        ("Applications of Derivatives", [
            ("motion-rates", "Motion & Related Rates", r"related rates?|rate at which|how fast|\b(?:velocity|acceleration|speed)\b|balloon"),
            ("optimization", "Optimization", r"least (?:cost|material)|minimum (?:cost|material)|maximi[sz]|minimi[sz]|fenc(?:e|ing)|largest (?:volume|area)|greatest (?:volume|area)"),
            ("extrema", "Extrema & Curve Sketching", r"extrem|local (?:max|min)|absolute (?:max|min)|(?:minimum|maximum) value|shape of the graph|critical (?:number|point|value)|concav|inflection|(?:interval|where).{0,50}(?:increasing|decreasing)"),
            ("approximation", "Linear Approximation & Mean Value Theorem", r"mean value theorem|rolle.?s theorem|lineari[sz]ation|linear (?:approximation|estimate)|newton.?s method"),
        ]),
        ("Integration", [
            ("riemann", "Riemann Sums & Accumulation", r"riemann|midpoint rule|sigma notation|partition|fundamental theorem|accumulation function"),
            ("integrals", "Antiderivatives, Definite Integrals & Substitution", r"integral|antiderivative|integrat(?:e|ion)|area under|average value|\\int|\b(?:dx|dt)\s*="),
        ]),
    ],
    "ma16200": [
        ("Integration Techniques", [
            ("integration-techniques", "Substitution, Integration by Parts & Trig Integrals", r"integral|antiderivative|integrat(?:e|ion)|substitution|\\int|\bd[txu]\b"),
            ("partial-fractions", "Partial Fractions", r"partial fraction|\bdecomposition\b|(?:find|value of).{0,20}a\s*\+\s*b\s*\+\s*c"),
            ("improper-integrals", "Improper Integrals", r"improper integral|\\int_\{[^}]+\}\^\{?\\infty|integral.{0,30}∞|\bz\s*(-?∞).{0,50}\bd[txu]\b"),
        ]),
        ("Applications of Integration", [
            ("area-volume", "Area Between Curves & Volumes of Revolution", r"volume|revolv|rotat(?:e[ds]?|ion|ing) (?:about|around)|(?:area|region).{0,30}(?:between|enclosed|bounded)|(?:disk|washer|shell) method|cross.sections"),
            ("length-surface", "Arc Length & Surface Area", r"arc length|length of (?:the |this )?(?:curve|string|path|graph)|surface area|area of the surface"),
            ("work-mass", "Work, Fluid Force, Mass & Centroids", r"hydrostatic|fluid force|fluid pressure|aquarium|pump(?:ed|ing)?|work (?:is|to|required|needed|done)|spring|centroid|center of mass|total mass|density"),
        ]),
        ("Sequences & Series", [
            ("sequences", "Sequences & Limits", r"\bsequence|recurrence|limit of.{0,16}\ba_?n|monotonic"),
            ("series-tests", "Convergence Tests", r"series|ratio test|root test|integral test|alternating|comparison test|absolute convergence|conditional convergence|\\sum|∑"),
            ("series-sums", "Geometric & Telescoping Series", r"geometric series|telescop|repeated decimal|(?:find|evaluate|compute) the sum of (?:the |this )?series"),
        ]),
        ("Power Series & Taylor Approximations", [
            ("power-series", "Power Series, Radius & Interval of Convergence", r"power series|radius of convergence|interval of convergence"),
            ("taylor", "Taylor & Maclaurin Series, Polynomials & Error", r"taylor|maclaurin|lagrange remainder|error bound"),
        ]),
        ("Curves, Coordinates & Vectors", [
            ("parametric-polar", "Parametric Equations & Polar Coordinates", r"\bpolar\b|parametri[cz]|cartesian coordinates|\(r\s*,\s*θ\)|lemniscate|cardioid"),
            ("vectors", "Vectors, Lines & Planes", r"\bvectors?\b|dot product|cross product|angle at (?:the )?vertex|three vertices|triangle with vertices|scalar projection|equation of (?:a |the )?plane"),
        ]),
    ],
    "ma26100": [
        ("Vectors & Geometry", [
            ("vectors", "Vectors, Dot Products & Cross Products", r"\bvector|dot product|cross product|orthogonal|projection|parallel|angle between"),
            ("lines-planes", "Lines, Planes & Quadric Surfaces", r"\bplane\b|\blines?\b|quadric|hyperboloid|ellipsoid|paraboloid|(?:identify|represents) the (?:graph|surface)|skew"),
            ("space-curves", "Space Curves, Motion & Curvature", r"arc length|length of (?:the )?curve|curvature|space curve|binormal|unit tangent|velocity|acceleration|particle (?:moves|moving)"),
        ]),
        ("Partial Derivatives & Optimization", [
            ("limits", "Multivariable Limits & Level Curves", r"\blim\b|limit|level curves?|level surfaces?|continu(?:ous|ity)|domain"),
            ("partials", "Partial Derivatives, Chain Rule & Tangent Planes", r"partial derivative|chain rule|tangent plane|linear approximation|linearization|method of differentials|implicit differenti|∂|\\partial|dz\s*/?\s*dx"),
            ("gradient", "Gradients & Directional Derivatives", r"gradient|directional derivative|steepest|rate of (?:greatest|maximum|fastest)|rate of change.{0,90}(?:in |the )direction"),
            ("optimization", "Critical Points, Extrema & Lagrange Multipliers", r"lagrange|extrem|critical (?:point|value)|saddle point|subject to|local (?:min|max)|absolute (?:min|max)|maximum and minimum|smallest value|largest value"),
        ]),
        ("Multiple Integrals", [
            ("coordinates", "Polar, Cylindrical & Spherical Coordinates", r"spherical coordinates|cylindrical coordinates|polar coordinates|rectangular coordinates|\bdρ|\bdr\s*dθ|rdrdθ|(?:sphere|ball).{0,40}(?:cone|cylinder)"),
            ("double-triple", "Double & Triple Integrals, Bounds & Order", r"double integral|triple integral|order of integration|volume.{0,31}(?:under|enclosed|bounded|region|solid)|center of mass|thin plate|iterated integral|\\iint|\\iiint|(?:dx|dy|dz)\s*(?:dx|dy|dz)\b|[\d\s)]d[av]\b"),
            ("jacobian", "Change of Variables & Jacobians", r"jacobian|change of variables"),
        ]),
        ("Vector Calculus", [
            ("line-integrals", "Line Integrals, Work & Conservative Fields", r"line integral|conservative|potential function|path independent|work done|∇f|\\cdot\s*d"),
            ("divergence-curl", "Divergence & Curl", r"\bcurl\b|\bdivergence\b|div\s*\(?f|∇\s*[·×]"),
            ("green", "Green’s Theorem & Planar Circulation", r"green.s theorem|circulation|flux.{0,45}across the curve"),
            ("surfaces-flux", "Surface Integrals, Area & Flux", r"surface integral|surface area|area of the surface|flux|oriented upwards|oriented downwards|outward normal|\bds\b.{0,40}(?:surface|plane|cone)"),
            ("stokes-divergence", "Stokes’ & Divergence Theorems", r"stokes|divergence theorem|gauss.?s theorem|(?:curl|∇\s*×).{0,50}(?:surface|ds|normal)"),
        ]),
    ],
}

COURSES["ma16500"] = COURSES["ma16100"]
COURSES["ma16600"] = COURSES["ma16200"]

# Specific cues take precedence over broader ones such as "integral".
ORDER = {
    "ma16100": "riemann approximation optimization motion-rates extrema implicit definition integrals limits derivatives functions",
    "ma16200": "taylor power-series improper-integrals partial-fractions length-surface work-mass parametric-polar area-volume vectors series-sums series-tests sequences integration-techniques",
    "ma16500": "riemann approximation optimization motion-rates extrema implicit definition integrals limits derivatives functions",
    "ma16600": "taylor power-series improper-integrals partial-fractions length-surface work-mass parametric-polar area-volume vectors series-sums series-tests sequences integration-techniques",
    "ma26100": "stokes-divergence green jacobian surfaces-flux line-integrals divergence-curl optimization gradient coordinates double-triple space-curves partials limits lines-planes vectors",
}


def normalize(parts):
    return unicodedata.normalize("NFKC", " ".join(p for p in parts if isinstance(p, str))).lower()


def classify(rules, prompt, source):
    for text in (prompt, source[:450]):
        for topic, pattern in rules:
            if pattern.search(text):
                return topic
    return "mixed"


def build(course):
    folder = ARCHIVE / course
    sources = json.loads((folder / "problems.json").read_text(encoding="utf-8"))
    originals = {row["id"]: row.get("promptText") for row in sources}
    units = []
    patterns = {}
    for number, (title, topics) in enumerate(COURSES[course], 1):
        units.append({"n": number, "title": title, "topics": [
            {"id": topic, "title": label, "questions": []} for topic, label, _ in topics
        ]})
        patterns.update((topic, re.compile(pattern)) for topic, _, pattern in topics)
    units.append({"n": len(units) + 1, "title": "Mixed Practice", "topics": [
        {"id": "mixed", "title": "Mixed & Unclassified Questions", "questions": []}
    ]})
    buckets = {topic["id"]: topic["questions"] for unit in units for topic in unit["topics"]}
    rules = [(topic, patterns[topic]) for topic in ORDER[course].split()]
    assert set(patterns) == set(ORDER[course].split())
    exams = json.loads((folder / "reader.json").read_text(encoding="utf-8"))
    for exam in exams:
        for question in exam["questions"]:
            n = question["n"]
            key = f"{exam['id']}-p{n:02}"
            topic = classify(rules, normalize(question.get("prompt", [])), normalize([originals.get(key) or ""]))
            buckets[topic].append([exam["id"], n])
    for unit in units:
        unit["topics"] = [topic for topic in unit["topics"] if topic["questions"]]
        print(course, unit["title"], [(topic["id"], len(topic["questions"])) for topic in unit["topics"]])
    (folder / "study-topics.json").write_text(
        json.dumps([unit for unit in units if unit["topics"]], ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--courses", nargs="+", default=list(COURSES))
    args = parser.parse_args()
    for course in args.courses:
        build(course)
