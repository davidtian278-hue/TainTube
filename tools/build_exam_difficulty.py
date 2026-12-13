"""Generate estimated difficulty ratings for the past-exam reader."""

import json
import re
from pathlib import Path

ARCHIVE = Path("assets/exams")


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def estimate(question, problem):
    prompt = " ".join(part for part in question.get("prompt", []) if isinstance(part, str))
    source_prompt = (problem.get("promptText") or "").strip()
    if not prompt and not source_prompt:
        return None

    text = (prompt + " " + source_prompt).lower()
    topic = question.get("studyTopic") or problem.get("primaryConceptId", "")
    reasoning = re.search(
        r"\b(always|statements?|true|false|prove|explain|justify|classify|stability|qualitative|consistent|"
        r"one-to-one|onto|linearly independent|basis|critical points?|direction field|slope field)\b",
        text,
    )
    calculation = re.search(
        r"\b(compute|calculate|solve|evaluate|approximate|simplify|row reduce|find the value|"
        r"find (the |an? )?(determinant|inverse|eigenvalues?|matrix exponential))\b", text
    )
    formula = re.search(
        r"\b(formula|theorem|wronskian|integrating factor|undetermined coefficients|variation of parameters|"
        r"laplace transform|resonance|gram.schmidt|cramer|euler.s method)\b",
        text,
    )
    multi_step = topic.endswith((
        "-laplace-ivp", "-laplace-shifts", "-forced-systems", "-nonhomogeneous", "-gram-schmidt",
        "-least-squares", "-diagonalization", "-linear-ode-systems", "-matrix-exponential",
        "-substitution-exact", "-integrating-factor",
    ))
    many_entries = topic.endswith(("-row-reduction", "-matrix-operations", "-matrix-inverse", "-determinants"))
    reading_graph = (problem.get("hasGraphic") or re.search(r"\b(graph|plot|slope field|phase portrait)\b", text))
    has_parts = sum(1 for line in question.get("prompt", []) if isinstance(line, str)
                    and re.search(r"\([abc]\)|\(\d+ points?\)\s*\(\d+\)", line, re.I)) >= 2
    written = bool(question.get("openResponse"))
    numbers = re.findall(r"(?<![\w^])[-+]?\d+(?:\.\d+)?(?![\w])", source_prompt or prompt)
    numeric_work = len(numbers) >= 4 and bool(calculation or many_entries) and not reading_graph

    conceptual = 2 + bool(reasoning or reading_graph) + multi_step + bool(written and has_parts)
    memorization = 1 + bool(formula or multi_step) + bool(formula and not re.search(r"\b(given|hint)\b", text))
    memorization += bool(topic.startswith("ode-laplace") or topic.endswith("-impulses"))
    arithmetic = 1 + bool(calculation or many_entries or written) + many_entries + multi_step
    arithmetic += bool(written and has_parts) + numeric_work
    return [min(5, conceptual), min(5, memorization), min(5, arithmetic)]


def main():
    ratings = {}
    for course in ("ma26500", "ma26600"):
        folder = ARCHIVE / course
        problems = {(p["examId"], p["problemNumber"]): p for p in read(folder / "problems.json")}
        for exam in read(folder / "reader.json"):
            by_question = {}
            for question in exam["questions"]:
                number = question["n"]
                problem = problems.get((exam["id"], number), {})
                rating = estimate(question, problem)
                if rating:
                    by_question[number] = rating
            if by_question:
                ratings[exam["id"]] = by_question
    lines = [f'  {json.dumps(exam)}:{json.dumps(questions, separators=(",", ":"))}'
             for exam, questions in sorted(ratings.items())]
    (ARCHIVE / "difficulty.json").write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8")


if __name__ == "__main__":
    main()
