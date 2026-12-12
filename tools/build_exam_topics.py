"""Build the seven-unit Differential Equations study index from the exam archive."""

import json
import re
from pathlib import Path

ROOT = Path("assets/exams/ma26600")
UNITS = [
    ("First-Order Equations", "models initial-values slope-fields separable integrating-factor substitution-exact"),
    ("Applications & Numerical Methods", "population stability velocity mixing euler"),
    ("Higher-Order Equations & Vibrations", "second-order linear-solutions characteristic-roots vibrations nonhomogeneous resonance"),
    ("First-Order Systems & Elimination", "first-order-systems forced-systems"),
    ("Matrices, Eigenvalues & Phase Portraits", "eigenvalues repeated-eigenvalues phase-portraits matrix-exponential"),
    ("Laplace Transforms & Initial Value Problems", "laplace laplace-ivp laplace-shifts laplace-properties"),
    ("Step Inputs, Periodic Forcing & Impulses", "step-inputs impulses"),
]

# The archive's extracted concepts sometimes describe a distractor rather
# than the method in the prompt. These assignments follow the actual task.
REVIEWED = {
    "models": "fe-f2008-p04",
    "initial-values": "e1-s2022-p01",
    "slope-fields": "fe-f2017-p01 fe-s2018-p04",
    "integrating-factor": "fe-f2015-p01 fe-f2017-p02 fe-f2018-p06 e1-f2022-p03 fe-f2022-p03 fe-s2010-p03 fe-s2018-p06 fe-s2023-p02 e1-s2024-p01",
    "separable": "e1-s2022-p03 e1-s2023-p02 fe-f2024-p06",
    "substitution-exact": "fe-f2009-p05 fe-f2010-p04 fe-f2017-p06 fe-f2018-p03 fe-f2018-p04 fe-f2019-p06",
    "mixing": "fe-f2023-p09",
    "stability": "e1-f2024-p05 fe-f2023-p04",
    "population": "e1-f2023-p09",
    "velocity": "fe-f2008-p14 e1-f2024-p10 e1-s2024-p09",
    "euler": "fe-f2015-p07 fe-f2018-p05 fe-f2019-p07 e1-f2022-p04 e1-s2022-p04",
    "second-order": "fe-f2008-p06 fe-f2015-p08 fe-f2017-p08 fe-s2017-p08 fe-s2018-p03",
    "linear-solutions": "fe-f2018-p09",
    "characteristic-roots": "e1-s2022-p08",
    "nonhomogeneous": "fe-f2008-p08 fe-f2009-p09 e2-f2023-p10 fe-f2023-p07 e2-s2022-p08 fe-f2024-p07 fe-s2010-p07 fe-s2010-p10 fe-s2023-p11",
    "vibrations": "fe-f2015-p13 fe-f2017-p10 fe-f2018-p10 e2-f2022-p03 e2-f2023-p05 fe-f2023-p08 e2-s2022-p09 e2-s2023-p02 e1-s2024-p06 fe-s2018-p11",
    "resonance": "fe-f2019-p09 fe-f2024-p05 e2-f2024-p10 fe-s2017-p13 e2-s2024-p03",
    "first-order-systems": "fe-f2015-p17 e2-f2022-p04 fe-f2022-p12 e2-f2023-p02 e2-f2023-p06 fe-f2023-p13 e2-f2024-p02 e2-s2022-p04 fe-s2023-p08 e2-s2024-p02 e2-s2024-p10",
    "forced-systems": "fe-f2009-p23 fe-s2009-p21 fe-s2010-p20",
    "eigenvalues": "fe-f2019-p14 e2-f2023-p07 fe-s2018-p19 e2-s2024-p07 fe-s2024-p13",
    "repeated-eigenvalues": "fe-f2015-p20 e2-s2022-p10 fe-f2024-p11",
    "phase-portraits": "e2-s2023-p03 fe-f2024-p15",
    "laplace-ivp": "fe-f2019-p16 fe-f2022-p16 fe-f2023-p16 fe-f2024-p17",
    "laplace-properties": "fe-f2010-p17 fe-f2018-p15 fe-f2019-p18 fe-f2022-p18 fe-f2023-p20 fe-s2018-p16 fe-s2023-p18 fe-s2024-p20",
    "step-inputs": "fe-f2009-p12 fe-f2009-p16 fe-f2010-p15 fe-f2017-p14 fe-f2019-p17 fe-f2022-p19 fe-f2023-p19 fe-f2024-p16 fe-s2009-p14 fe-s2010-p15 fe-s2017-p15 fe-s2018-p17 fe-s2023-p17 fe-s2023-p20 fe-s2024-p19",
    "impulses": "fe-f2015-p16 fe-f2023-p18",
}

# Scanned papers are absent from problems.json. The lists follow the original
# question order, checked against the transcribed prompts and source scans.
SCANNED = {
    "26600fe-s2015": (
        "integrating-factor slope-fields substitution-exact mixing separable initial-values stability substitution-exact "
        "characteristic-roots nonhomogeneous nonhomogeneous nonhomogeneous vibrations characteristic-roots "
        "step-inputs impulses laplace-properties phase-portraits eigenvalues forced-systems"
    ),
    "26600fe-s2019": (
        "initial-values integrating-factor separable substitution-exact characteristic-roots linear-solutions "
        "nonhomogeneous characteristic-roots nonhomogeneous step-inputs impulses laplace-properties "
        "step-inputs impulses step-inputs phase-portraits eigenvalues forced-systems eigenvalues eigenvalues"
    ),
}

LABELS = {
    "mixing": "Mixing & Tank Models",
    "laplace-ivp": "Solving Initial Value Problems with Laplace Transforms",
}


def load(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8-sig"))


def main():
    overrides = {f"26600{problem}": topic
                 for topic, problems in REVIEWED.items() for problem in problems.split()}
    problems = {p["id"]: p for p in load("problems.json")}
    assert overrides.keys() <= problems.keys()
    labels = {c["id"].removeprefix("ode-"): c["label"] for c in load("concepts.json")}
    labels.update(LABELS)
    units = [{"n": n, "title": title, "topics": [
        {"id": topic, "title": labels[topic], "questions": []} for topic in topics.split()
    ]} for n, (title, topics) in enumerate(UNITS, 1)]
    topics = {t["id"]: t for unit in units for t in unit["topics"]}
    seen = set()
    for exam in load("reader.json"):
        scanned = SCANNED.get(exam["id"])
        if scanned:
            assert len(scanned.split()) == len(exam["questions"])
        for question in exam["questions"]:
            n = question["n"]
            key = f'{exam["id"]}-p{n:02}'
            assert key not in seen
            seen.add(key)
            if scanned:
                topic = scanned.split()[n - 1]
            else:
                original = problems[key]
                topic = overrides.get(key, original["primaryConceptId"].removeprefix("ode-"))
                if topic == "integrating-factor" and re.search(r"\b(?:tank|brine)\b", original["promptText"], re.I):
                    topic = "mixing"
            topics[topic]["questions"].append([exam["id"], n])
    assert problems.keys() <= seen and len(seen) == len(problems) + sum(len(s.split()) for s in SCANNED.values())
    (ROOT / "study-topics.json").write_text(json.dumps(units, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for unit in units:
        print(unit["n"], unit["title"], sum(len(t["questions"]) for t in unit["topics"]))


if __name__ == "__main__":
    main()
