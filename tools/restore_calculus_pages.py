"""Rebuild missing MA 166 pages from the printed content in the solution scans."""
from io import BytesIO
from os import environ
from pathlib import Path
from re import fullmatch

import pymupdf as pdf
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

ARCHIVE = Path("assets/exams/ma16600")
# Verified against page 10 of the corresponding archived solution copies.
RESTORATIONS = {
    "16600fe-s2003": (
        10,
        (
            (24, "The polar form of the complex number (1 + i)/(1 − i) with argument",
             "between 0 and 2π is",
             ("√2(cos(π/2) + i sin(π/2))", "cos(π/4) + i sin(π/4)",
              "cos(π/2) + i sin(π/2)", "cos(π) + i sin(π)",
              "(1/√2)(cos(π/4) + i sin(π/4))")),
            (25, "e^(1 − iπ/4) =", "",
             ("(1/√2)(1 + i)", "(e/√2)(1 + i)", "e", "(e/√2)(1 − i)", "e + i")),
        ),
    ),
    "16600fe-s2007": (
        10,
        (
            (22, "The length of the ellipse parametrized by x = 2 cos(t), y = sin(t),",
             "for 0 ≤ t ≤ 2π is given by",
             ("∫[0, 2π] √(3 sin²(t) + 1) dt", "∫[0, 2π] √(3 cos²(t) + 1) dt",
              "∫[0, 2π] (√3 cos(t) + 1) dt", "∫[0, 2π] (√3 sin(t) + 1) dt",
              "2 ∫[0, π/2] √(3 sin²(t) + 1) dt")),
            (23, "The lower half (y ≤ 0) of the circle (x − 1)² + y² = 1",
             "is described in polar coordinates by",
             ("r = 2 sin(θ), for 0 ≤ θ ≤ π/2", "r = 2 cos(θ), for −π/2 ≤ θ ≤ 0",
              "r = 2 cos(θ), for −π ≤ θ ≤ 0", "r = cos(θ), for −π/2 ≤ θ ≤ 0",
              "r = sin(θ), for 0 ≤ θ ≤ π")),
        ),
    ),
}


def write_choice(page, font, baseline, choice):
    integral = fullmatch(r"(.*?)∫\[(.*?), (.*?)\] (.*)", choice)
    if not integral:
        page.drawString(108, baseline, choice)
        return 108 + pdfmetrics.stringWidth(choice, font, 12)
    coefficient, lower, upper, body = integral.groups()
    page.drawString(108, baseline, coefficient)
    start = 108 + pdfmetrics.stringWidth(coefficient, font, 12)
    page.setFont(font, 19)
    page.drawString(start, baseline - 4, "∫")
    page.setFont(font, 7)
    page.drawString(start + 10, baseline - 6, lower)
    page.drawString(start + 12, baseline + 9, upper)
    start += 16 + max(pdfmetrics.stringWidth(limit, font, 7) for limit in (lower, upper))
    page.setFont(font, 12)
    page.drawString(start, baseline, body)
    return start + pdfmetrics.stringWidth(body, font, 12)


def restore_exam(exam, questions, *, write):
    original = exam.get("originalPdf", exam["pdf"])
    position, items = RESTORATIONS[exam["id"]]
    output = ARCHIVE / "restored" / (exam["id"] + ".pdf")
    paper = BytesIO()
    font = "RestoredExam"
    if font not in pdfmetrics.getRegisteredFontNames():
        windows_font = Path(environ.get("WINDIR", "C:/Windows")) / "Fonts/cambria.ttc"
        font_path = windows_font if windows_font.exists() else "DejaVuSerif.ttf"
        pdfmetrics.registerFont(TTFont(font, str(font_path)))
    page = Canvas(paper, pagesize=(612, 792), invariant=True)
    page.setFont(font, 11)
    page.drawString(62, 744, f"MA 166 Final Exam · Spring {exam['id'][-4:]}")
    page.drawString(62, 724, "Reconstructed from the archived solution copy")
    for row, (number, first, second, choices) in enumerate(items):
        heading_y = 104 + 340 * row
        page.setFont(font, 12)
        if number == 25 and not second:
            page.drawString(62, 792 - heading_y, "25.  e")
            page.setFont(font, 8)
            page.drawString(88, 797 - heading_y, "1 − iπ/4")
            page.setFont(font, 12)
            page.drawString(116, 792 - heading_y, "=")
        else:
            page.drawString(62, 792 - heading_y, f"{number}. {first}")
        if second:
            page.drawString(83, 792 - heading_y - 20, second)
        opts = []
        for index, (label, choice) in enumerate(zip("ABCDE", choices, strict=True)):
            baseline = heading_y + 63 + 29 * index
            page.drawString(82, 792 - baseline, label + ".")
            right = write_choice(page, font, 792 - baseline, choice)
            opts.append({
                "label": label, "blocks": [{"crop": [106, baseline - 15, right + 4, baseline + 10]}],
                "marker": [80, baseline - 13, 99, baseline + 4],
                "target": [79, baseline - 14, right + 4, baseline + 9],
            })
        top = heading_y - 20
        questions.append({
            "n": number, "page": position, "restored": True,
            "region": [0, top, 612, top + 332],
            "prompt": [{"crop": [60, top, 550, heading_y + 30], "alt": first + " " + second}],
            "choices": opts,
        })
    page.showPage()
    page.save()
    with pdf.open(original) as document, pdf.open(stream=paper.getvalue(), filetype="pdf") as supplement:
        document.insert_pdf(supplement, start_at=position - 1)
        exam["pages"] = [[page.rect.width, page.rect.height] for page in document]
        if write:
            output.parent.mkdir(exist_ok=True)
            document.save(output, garbage=3, deflate=True)
    exam["originalPdf"] = original
    exam["pdf"] = output.as_posix()
    exam["restoredPage"] = position
    questions.sort(key=lambda question: question["n"])
