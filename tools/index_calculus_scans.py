"""Add exercise anchors and answer controls to the older calculus scans."""
import argparse
import json
import re
from pathlib import Path
from statistics import median

import pymupdf as pdf
from PIL import Image

from build_exam_reader import ARCHIVES, box, lines_on
from restore_calculus_pages import RESTORATIONS, restore_exam


HEADING = re.compile(r"^(?:\(\d{1,2}\)\s*)?(?:(?:Problem|Question)\s+)?(\d{1,2})[.,):](?!\d)", re.I)
CHOICE = re.compile(r"^\(?([A-Ea-e])[.)](?![A-Za-z])")
INSTRUCTIONS = re.compile(
    r"^(?:write your name|the test has|there are \d+|write your answers|"
    r"you must show|credit for each|no books|after you have finished|"
    r"on the (?:top|bottom)|using a #|fill in|do not open|"
    r"you are not allowed|do any necessary work|turn in)", re.I
)
COUNT = re.compile(r"(?:questions\s+1\s*[-–]\s*|(?:contains|there are)\s+)(\d+)\b", re.I)

# Printed headings that were checked against the scans after OCR missed or misread them.
# Coordinates are in the displayed PDF, with page numbers starting at 1.
CHECKED_HEADINGS = {
    "16500e1-f2000": {13: (4, 494), 18: None},
    "16500e3-f2002": {6: (4, 65)},
    "16500fe-f2002": {5: (3, 74), 6: (3, 222), 22: (8, 285)},
    "16500fe-f2004": {4: (2, 628), 21: (7, 360)},
    "16500fe-f2005": {1: (2, 76)},
    "16500e1-f2006": {6: (2, 418)},
    "16500fe-f2007": {1: (2, 74), 16: (6, 62), 18: (6, 426), 19: (6, 601)},
    "16500e3-f2008": {2: (1, 596)},
    "16500e3-f2009": {4: (2, 650)},
    "16500fe-f2009": {16: (7, 50), 22: (9, 58)},
    "16500fe-f2010": {3: (2, 548)},
    "16500fe-f2014": {23: (14, 376)},
    "16600e2-f2015": {1: (1, 132), 2: (1, 446), 9: (5, 93), 11: (6, 96)},
    "16600e2-s2002": {5: (2, 451)},
    "16600fe-s2003": {8: (4, 558)},
    "16600e3-s2005": {3: (3, 82), 7: (4, 422)},
    "16600fe-s2005": {8: (5, 80), 11: (6, 68)},
    "16600e1-s2007": {2: (1, 615)},
    "16600e3-s2007": {6: (4, 408)},
    "16600fe-s2007": {6: (3, 284), 20: (9, 419)},
    "16600e1-s2008": {13: (4, 415), 16: None},
    "16600e2-s2008": {4: (2, 225)},
    "16600e2-s2009": {3: (2, 63)},
    "16600e3-s2009": {4: (3, 409)},
    "16600e2-s2010": {5: (2, 542)},
    "16600e3-s2010": {3: (2, 75)},
    "16600fe-s2015": {23: (14, 370)},
}


def read_page(page, tessdata):
    text = page.get_textpage_ocr(tessdata=tessdata, dpi=160, full=True)
    return [(list(rect), line) for rect, line, _ in lines_on(page, text)]


def headings(document, pages, first_page, count):
    candidates = []
    for index in range(first_page, len(pages)):
        width = document[index].rect.width
        for rect, line in pages[index]:
            match = HEADING.match(line)
            if not match or rect.x0 > width * .29 or INSTRUCTIONS.match(line[match.end():].strip()):
                continue
            number = int(match[1])
            if 1 <= number <= (count or 40) and rect.y0 < document[index].rect.height * .96:
                candidates.append((index, number, rect.y0))
    paths = []
    for position, (page, number, top) in enumerate(candidates):
        previous = max(
            (path for path in paths[:position] if path[-1][1] < number),
            key=len, default=[]
        )
        paths.append([*previous, (page, number, top)])
    return max(paths, key=len, default=[])


def question_anchors(document, pages, exam):
    cover = " ".join(line for _, line in pages[0])
    multiple_choice = bool(exam["answerKey"]) or exam["type"] == "Final" or "scantron" in cover.lower()
    count = None
    first_page = 0
    if multiple_choice:
        count = 25 if exam["type"] == "Final" else max(map(int, exam["answerKey"]), default=0)
        if not count and (match := COUNT.search(cover)):
            count = int(match[1])
        first_page = 1 if "exam policies" not in " ".join(t for _, t in pages[1]).lower() else 2
        if exam["id"] == "16600e2-f2015":
            first_page = 0  # This archived booklet begins directly on question 1.
    found = headings(document, pages, first_page, count)
    # These scans print one or two questions per page in a recurring layout.
    slots = next((size for size in (1, 2) if count and len(found) < count and
                  (count + size - 1) // size == len(pages) - first_page and len(found) >= count * .60
                  and all(page == first_page + (number - 1) // size for page, number, _ in found)
                  and len({(number - 1) % size for _, number, _ in found}) == size), None)
    if slots:
        verified = {(page, number): y for page, number, y in found}
        tops = [median(y for page, number, y in found
                       if page == first_page + (number - 1) // slots and (number - 1) % slots == slot)
                for slot in range(slots)]
        found = []
        for number in range(1, count + 1):
            page = first_page + (number - 1) // slots
            expected_top = tops[(number - 1) % slots]
            top = verified.get((page, number))
            if top is None:
                nearby = [r.y0 for r, line in pages[page]
                          if r.x0 < document[page].rect.width * .18 and len(line) > 3
                          and abs(r.y0 - expected_top) <= 47 and not CHOICE.match(line)]
                top = min(nearby, key=lambda y: abs(y - expected_top), default=expected_top - 18)
            found.append((page, number, top))
    checked = CHECKED_HEADINGS.get(exam["id"], {})
    found = [(page, number, top) for page, number, top in found if number not in checked]
    for number, position in checked.items():
        if position is not None:
            page, top = position
            found.append((page - 1, number, top))
    return sorted(found), multiple_choice, count


def choice_boxes(lines, region):
    hits = {}
    for rect, line in lines:
        match = CHOICE.match(line)
        if not match or not region.contains(rect.tl):
            continue
        label = match[1].upper()
        # Lower-case markers usually belong to subparts. The finals use capitals.
        if match[1] != label and not line.startswith(label.lower() + "."):
            continue
        width = min(rect.width, rect.height * 1.25)
        marker = pdf.Rect(rect.x0, rect.y0, rect.x0 + width, rect.y1)
        hits.setdefault(label, []).append(marker)
    if not all(len(hits.get(label, ())) == 1 for label in "ABCDE"):
        return {}
    markers = {label: hits[label][0] for label in "ABCDE"}
    # Accept a complete run in reading order. Ambiguous scans get a clickable answer row.
    return markers if all(a.y0 <= b.y0 + 5 and (b.y0 > a.y0 + 5 or a.x0 < b.x0)
                          for a, b in zip(markers.values(), list(markers.values())[1:])) else {}


def question_bounds(document, found):
    """Cut each page at gaps in the printed content near the question labels."""
    row_counts = {}
    bounds = []
    for index, (page_index, number, top) in enumerate(found):
        page = document[page_index]
        if page_index not in row_counts:
            pix = page.get_pixmap(colorspace=pdf.csGRAY, alpha=False)
            image = Image.frombytes("L", (pix.width, pix.height), pix.samples)
            image = image.crop((int(pix.width * .04), 0, int(pix.width * .94), pix.height))
            rows = image.point(lambda value: 1 if value < 150 else 0).tobytes()
            row_counts[page_index] = [
                sum(rows[start:start + image.width]) for start in range(0, len(rows), image.width)
            ]
        counts = row_counts[page_index]
        start = max(0, int(top) - 9)
        for candidate in range(int(top) - 5, max(-1, int(top) - 31), -1):
            if candidate >= 0 and all(count <= 2 for count in counts[candidate:candidate + 4]):
                start = candidate
                break
        if index and bounds[-1][0] == page_index:
            bounds[-1][2].y1 = start
        bounds.append((page_index, number, pdf.Rect(0, start, page.rect.width, page.rect.height)))
    return bounds


def index_exam(exam, raw_pages, *, write):
    with pdf.open(exam.get("originalPdf", exam["pdf"])) as document:
        pages = [sorted(((pdf.Rect(rect) * page.rotation_matrix, text) for rect, text in lines),
                        key=lambda item: (item[0].y0, item[0].x0))
                 for page, lines in zip(document, raw_pages, strict=True)]
        found, multiple_choice, count = question_anchors(document, pages, exam)
        questions = []
        for page_index, number, region in question_bounds(document, found):
            if region.height < 20:
                continue
            prompt = [{"crop": box(region), "alt": f"Original scan of question {number}"}]
            choices = []
            if multiple_choice:
                marks = choice_boxes(pages[page_index], region)
                for label in "ABCDE":
                    choice = {"label": label, "blocks": []}
                    if label in marks:
                        choice["marker"] = box(marks[label])
                    choices.append(choice)
            question = {
                "n": number, "page": page_index + 1, "region": box(region),
                "prompt": prompt, "choices": choices
            }
            if multiple_choice:
                question["source"] = True
                if any("marker" not in choice for choice in choices):
                    question["pdfAnswerRow"] = True
            else:
                question["openResponse"] = {"answer": [], "solution": []}
            questions.append(question)
        if exam["id"] in RESTORATIONS:
            position = RESTORATIONS[exam["id"]][0]
            for question in questions:
                if question["page"] >= position:
                    question["originalPage"] = question["page"]
                    question["page"] += 1
            restore_exam(exam, questions, write=write)
        if questions:
            exam["questions"] = questions
            exam.pop("answerSheet", None)
        numbers = {question["n"] for question in questions}
        missing = sorted(set(range(1, (count or max(numbers, default=0)) + 1)) - numbers)
        if missing:
            exam["unavailableQuestions"] = missing
        else:
            exam.pop("unavailableQuestions", None)
        return len(questions), missing


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tessdata")
    parser.add_argument("--ocr-cache", type=Path)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    for course in ("ma16500", "ma16600"):
        path = ARCHIVES / course / "reader.json"
        exams = json.loads(path.read_text(encoding="utf-8"))
        for exam in exams:
            if exam["questions"] and not exam.get("calculusScanIndexed"):
                continue
            cache = args.ocr_cache / (exam["id"] + ".json") if args.ocr_cache else None
            if cache and cache.exists():
                pages = json.loads(cache.read_text(encoding="utf-8"))
            else:
                with pdf.open(exam.get("originalPdf", exam["pdf"])) as document:
                    pages = [read_page(page, args.tessdata) for page in document]
            indexed, missing = index_exam(exam, pages, write=args.write)
            if indexed:
                exam["calculusScanIndexed"] = True
                exam["scanIndexed"] = True
            print(exam["id"], indexed, "missing", missing)
        if args.write:
            path.write_text(json.dumps(exams, ensure_ascii=False, separators=(",", ":")) + "\n",
                            encoding="utf-8")


if __name__ == "__main__":
    main()
