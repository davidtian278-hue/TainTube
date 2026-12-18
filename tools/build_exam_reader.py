"""Build a reader index from a local Purdue exam archive.

Run from the repository root with PyMuPDF and Pillow installed. Pass the directory
containing eng.traineddata to index the two scanned finals with OCR anchors.
"""
import argparse
import json
import re
import unicodedata
from itertools import groupby
from math import ceil, floor
from pathlib import Path

import pymupdf as pdf
from PIL import Image
from exam_graphs import describe_graphs
from exam_latex import format_inline_row, page_math, typeset
from exam_printed_choices import CHOICE_ROWS, repair_printed_choices
from exam_responses import OPEN_RESPONSES
from exam_scan_16200fe_f2007 import EXAM_ID as CALCULUS_II_SCAN, KEY as CALCULUS_II_KEY, scan_questions
from exam_source_repairs import apply_source_repair
from exam_transcriptions import TRANSCRIPTIONS, choice_text, display, format_question_math, math

ARCHIVES = Path("assets/exams")
QUESTION = re.compile(r"^(?:Problem\s+)?(\d{1,2})[.:)]\s*")
ANSWER_LABELS = "ABCDEFGHIJ"
UPPER_CHOICE = re.compile(r"^(?:⃝\s*([A-J])|\(([A-J])\)|([A-J])[.)])(?=\s|$|[^a-zA-Z])\s*")
CHOICE = re.compile(r"^(?:⃝\s*([A-Ja-f])|\(([A-Ja-f])\)|([A-Ja-f])[.)])(?=\s|$|[^a-zA-Z])\s*")
SCAN_CHOICE = re.compile(r"^[({]?([A-Ea-e])[.)}](?:\s*|$)")
NUMBER_LIST_PROSE = re.compile(
    r"[-−]?\d+(?:\.\d+)?(?:,\s*[-−]?\d+(?:\.\d+)?)*\s+"
    r"(?:is|are|has|have|was|were|can|cannot|will|would|must)\b[A-Za-z0-9 ,.'’()−-]*[.!?]?"
)
INVALID = re.compile(r"[\x00-\x1f\ue000-\uf8ff\ufffd]")
LIGATURES = str.maketrans({"ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl", "ﬃ": "ffi", "ﬄ": "ffl"})
# Scan coordinates measured from the original pages where OCR missed a label.
SCAN_MARKERS = {
    "26600fe-s2015": {
        1: (421, {"A": 143}), 3: (352, {"A": 118, "E": 197}),
        5: (280, {"B": 90}), 10: (350, {"B": 481}), 12: (314, {"D": 567}), 14: (314, {"E": 595}),
        15: (421, {"B": 139}), 19: (136, {"A": 125, "C": 193, "D": 228, "E": 264}),
        20: (136, {"A": 136, "C": 207, "E": 279}),
    },
    "26600fe-s2019": {
        2: (110, {"A": 387, "B": 406, "C": 426, "E": 476}), 5: (109, {"C": 144}), 6: (111, {"A": 433}),
        12: (110, {"A": 428, "B": 456, "C": 484, "D": 512, "E": 540}), 17: (109, {"E": 243}),
        18: (109, {"A": 428, "B": 461, "C": 489, "E": 546}),
    },
}
# Fix the question split and the unpunctuated choice labels in the source index.
SOURCE_REGIONS = {
    "26500fe-s2019-p02": (2, (0, 443.87, 595.28, 606)),
    "26500fe-s2019-p03": (3, (0, 55, 595.28, 298)),
}
SOURCE_MARKERS = {
    # The line "A. Then, ..." refers to the matrix in the prompt.
    "26500fe-s2007-p12": {"A": (101.68, 295.83, 113.69, 307.79)},
    "26500fe-f2012-p19": {"D": (104.7, 282.6, 115.1, 294.6)},
    "26500fe-s2015-p19": {"B": (281.3, 159.9, 292.9, 172.0)},
    # Choice D is misprinted as "C." in the original Fall 2012 Exam 1 PDF.
    "16500e1-f2012-p03": {"D": (96.5, 198.8, 108.5, 210.9)},
}
GRAPH_PROMPTS = {
    "26600fe-f2023-p04": ["Which of the following figures sketches typical solution curves of the differential equation",
                         display(r"\frac{dy}{dx}=2y^2(y-1)?")],
    "26600e1-f2024-p01": [r"Identify the slope field of the differential equation \(y'=-xy\)."],
    "26600e1-s2024-p03": [r"Identify the direction field for the autonomous equation \(\frac{dy}{dt}=(y-1)(y-2)(y-3)\)."],
    "26600e2-f2024-p04": ["Identify the direction field of the following system of differential equations",
                         display(r"\begin{bmatrix}x_1'(t)\\x_2'(t)\end{bmatrix}=\begin{bmatrix}-2&2\\-2&-2\end{bmatrix}\begin{bmatrix}x_1(t)\\x_2(t)\end{bmatrix}.")],
    "26600e2-s2024-p03": [
        r"A damped mass-spring system is set in motion and undergoes an external force of the form \(F(t)=\cos(\omega t)\). Which of the following plots represents the qualitative behavior of the displacement \(x(t)\) of the mass after a long time has passed?"
    ],
}
# Some vector plots share a grid on one PDF page instead of using image objects.
VECTOR_GRAPHS = {
    "26600fe-f2023-p04": [[72, 371, 215, 508], [234, 371, 376, 508], [396, 371, 539, 508],
                         [72, 512, 215, 648], [234, 512, 376, 648]],
    "26600e1-f2024-p01": [[76, 98, 274, 300], [328, 98, 527, 300],
                         [76, 301, 274, 504], [328, 301, 527, 504], [76, 505, 274, 707]],
    "26600e1-s2024-p03": [[105, 122, 280, 298], [314, 122, 489, 298],
                         [105, 328, 280, 504], [314, 328, 489, 504], [105, 533, 280, 709]],
}


def load(archive, name):
    return json.loads((archive / name).read_text(encoding="utf-8-sig"))


def box(bounds):
    return [round(value, 2) for value in bounds]


def union(rectangles):
    result = pdf.Rect()
    for rect in rectangles:
        result |= rect
    return result


def expand(rect, x=3, y=2):
    return pdf.Rect(rect.x0 - x, rect.y0 - y, rect.x1 + x, rect.y1 + y)


def lines_on(page, ocr=None):
    kwargs = {"textpage": ocr} if ocr is not None else {"flags": pdf.TEXTFLAGS_TEXT}
    lines = []
    for block in page.get_text("dict", **kwargs)["blocks"]:
        for line in block.get("lines", []):
            contents = "".join(span["text"] for span in line["spans"]).strip()
            rect = pdf.Rect(line["bbox"])
            if contents and not (rect.y0 > page.rect.height * .88 and contents.isdigit()):
                lines.append((rect, contents, line["spans"]))
    return sorted(lines, key=lambda line: (line[0].y0, line[0].x0))


def inside(rect, region):
    return region.contains((rect.tl + rect.br) / 2)


def _has_cmex(span):
    return "CMEX" in span["font"].upper() or (
        span["text"].strip() == "Z" and (span["bbox"][3] - span["bbox"][1]) >= span["size"] * 1.9
    )


def simple_line(line):
    rect, text, spans = line
    if INVALID.search(text) or any(_has_cmex(s) for s in spans):
        return False
    # A row with small, vertically shifted glyphs needs the original equation.
    return max(s["origin"][1] for s in spans) - min(s["origin"][1] for s in spans) < 1.25


def figure_boxes(page):
    images = [pdf.Rect(info["bbox"]) for info in page.get_image_info()
              if info["width"] > 32 and info["height"] > 32]
    paths = [r for r in page.cluster_drawings(x_tolerance=3, y_tolerance=3)
             if r.width >= 35 and r.height >= 17]
    boxes = []
    for candidate in paths:
        overlaps = [r for r in boxes if r.intersects(expand(candidate, 3, 1.5))]
        boxes = [r for r in boxes if r not in overlaps] + [union(overlaps + [candidate])]
    return images + boxes


def _normalize_span_text(text):
    return unicodedata.normalize("NFC", text.translate(LIGATURES))


def _strip_prefix_spans(spans, strip_pattern, glyphs=None, row_rect=None):
    pieces = []
    is_gap_space = []
    for idx_s, s in enumerate(spans):
        if idx_s > 0 and s["bbox"][0] - spans[idx_s - 1]["bbox"][2] > 1.4:
            pieces.append(" ")
            is_gap_space.append(True)
        norm = _normalize_span_text(s["text"])
        pieces.append(norm)
        is_gap_space.extend([False] * len(norm))
    raw = "".join(pieces)
    stripped_leading = len(raw) - len(raw.lstrip())
    match = strip_pattern.match(raw[stripped_leading:])
    if not match:
        return spans, None
    drop_raw = stripped_leading + len(match.group(0))
    drop_chars = sum(1 for k in range(drop_raw) if not is_gap_space[k])
    remaining = []
    consumed = 0
    strip_x1 = None
    for span in spans:
        norm = _normalize_span_text(span["text"])
        if consumed + len(norm) <= drop_chars:
            if norm.strip():
                strip_x1 = span["bbox"][2]
            consumed += len(norm)
            continue
        if consumed < drop_chars:
            cut = drop_chars - consumed
            consumed = drop_chars
            prefix_part = norm[:cut]
            rest = norm[cut:]
            if len(norm) > 0 and prefix_part.strip():
                ratio = len(prefix_part.rstrip()) / len(norm)
                strip_x1 = span["bbox"][0] + (span["bbox"][2] - span["bbox"][0]) * ratio
            if rest:
                s_copy = dict(span)
                s_copy["text"] = rest
                if len(norm) > 0:
                    x0, y0, x1, y1 = span["bbox"]
                    s_copy["bbox"] = (x0 + (x1 - x0) * (cut / len(norm)), y0, x1, y1)
                remaining.append(s_copy)
        else:
            s_copy = dict(span)
            s_copy["text"] = norm
            remaining.append(s_copy)
    # Snap strip_x1 past the actual prefix glyphs if source_math glyphs are available.
    if glyphs and row_rect and strip_x1 is not None:
        prefix_nonspace = len(match.group(0).strip())
        if prefix_nonspace:
            row_glyphs = sorted(
                (g for g in glyphs if row_rect.y0 - 2 <= g.middle <= row_rect.y1 + 2
                 and row_rect.x0 - 2 <= g.x0 <= strip_x1 + 8),
                key=lambda g: g.x0,
            )
            if len(row_glyphs) >= prefix_nonspace:
                strip_x1 = max(strip_x1, row_glyphs[prefix_nonspace - 1].x1)
    return remaining, strip_x1


def _row_is_pure_math_display(spans, row_rect, region):
    if row_rect.x0 <= region.x0 + 65:
        return False
    max_size = max((s["size"] for s in spans), default=0)
    plain_upright = " ".join(
        _normalize_span_text(s["text"]) for s in spans
        if s["size"] >= max_size * .88 and "CMMI" not in s["font"].upper() and "CMSY" not in s["font"].upper() and not _has_cmex(s)
    ).strip()
    words = [w for w in re.findall(r"[A-Za-z]{2,}", plain_upright) if w not in {"sin", "cos", "tan", "cot", "sec", "csc",
             "sinh", "cosh", "tanh", "log", "ln", "exp", "lim", "arctan", "arcsin", "arccos", "det"}]
    return len(words) == 0


def reading_blocks(lines, figures, region, strip=None, source_math=None):
    entries = [(rect, line, spans) for rect, line, spans in lines if inside(rect, region)]
    art = [expand(rect, 5, 5) & region for rect in figures if inside(rect, region)]
    entries = [entry for entry in entries if not any(inside(entry[0], figure) for figure in art)]

    # Group horizontally adjacent spans on the same baseline so split lines reconstruct together.
    rows = []
    for rect, contents, spans in sorted(entries, key=lambda item: ((item[0].y0 + item[0].y1) / 2, item[0].x0)):
        center_y = (rect.y0 + rect.y1) / 2
        if rows and abs(center_y - rows[-1]["cy"]) < 6 and rect.x0 - rows[-1]["rect"].x1 < 35:
            rows[-1]["rect"] |= rect
            rows[-1]["spans"].extend(spans)
            rows[-1]["cy"] = (rows[-1]["rect"].y0 + rows[-1]["rect"].y1) / 2
        else:
            rows.append({"rect": pdf.Rect(rect), "spans": list(spans), "cy": center_y})

    glyphs = source_math[0] if source_math else None
    bars = source_math[1] if source_math else []
    visual_runs = []
    text_runs = []
    stripped_once = False
    for index, row in enumerate(rows):
        row_rect = row["rect"]
        row_spans = sorted(row["spans"], key=lambda s: s["bbox"][0])
        if strip and not stripped_once:
            row_spans, strip_x1 = _strip_prefix_spans(row_spans, strip, glyphs, row_rect)
            if strip_x1 is not None:
                stripped_once = True
                row_rect = pdf.Rect(max(row_rect.x0, strip_x1 + .5), row_rect.y0, row_rect.x1, row_rect.y1)
        else:
            strip_x1 = None
            row_spans = [{**s, "text": _normalize_span_text(s["text"])} for s in row_spans]

        clean = "".join(s["text"] for s in row_spans).strip()
        if not clean or row_rect.x0 >= row_rect.x1:
            continue

        has_bar = any(
            row_rect.x0 - 3 <= bar[0] and bar[1] <= row_rect.x1 + 3
            and row_rect.y0 - 5 <= bar[2] <= row_rect.y1 + 5
            for bar in bars
        )
        has_invalid = bool(INVALID.search(clean) or any(_has_cmex(s) for s in row_spans) or "√" in clean)
        if has_bar or has_invalid or _row_is_pure_math_display(row_spans, row_rect, region):
            expanded = expand(row_rect, 3, 4) & region
            if strip_x1 is not None:
                expanded.x0 = max(expanded.x0, strip_x1 + .5)
            visual_runs.append(expanded)
        elif simple_line((row_rect, clean, row_spans)):
            # Use inline formatter only if there are genuine math fonts/symbols; otherwise keep clean text.
            text_runs.append((row_rect, format_inline_row(row_spans) if source_math else clean))
        else:
            text_runs.append((row_rect, format_inline_row(row_spans)))
    # Join equation fragments and neighboring rows of the same display.
    combined = []
    for rect in sorted(visual_runs, key=lambda rect: rect.y0):
        if combined and rect.y0 < combined[-1].y1 + 4:
            combined[-1] |= rect
        else:
            combined.append(rect)
    # Include the whole line if a nearby formula crop already covers its center.
    # Keeping only the overlapping portion would drop the rest of the sentence.
    uncovered = []
    for rect, content in text_runs:
        match = next((index for index, crop in enumerate(combined) if inside(rect, crop)), None)
        if match is None:
            uncovered.append((rect, content))
        else:
            combined[match] |= rect
    from functools import cmp_to_key

    def _order_block(a, b):
        ra, rb = a[0], b[0]
        cya, cyb = (ra.y0 + ra.y1) / 2, (rb.y0 + rb.y1) / 2
        if abs(cya - cyb) <= 8:
            return -1 if ra.x0 < rb.x0 else (1 if ra.x0 > rb.x0 else 0)
        return -1 if cya < cyb else 1

    blocks = []
    for rect, content in sorted(uncovered + [(r, {"crop": box(r)}) for r in art + combined],
                                key=cmp_to_key(_order_block)):
        if isinstance(content, str) and blocks and isinstance(blocks[-1], str):
            if re.search(r"[a-z]{2}-$", blocks[-1]) and re.match(r"[a-z]{2}", content):
                blocks[-1] = blocks[-1][:-1] + content
            else:
                blocks[-1] += " " + content
        else:
            blocks.append(content)
    return blocks


def scan_areas(exam, document, page_lines):
    questions = []
    for number in range(1, 21):
        page_index = (number - 1) // 2 + 1
        if exam["id"].endswith("s2015") and number == 20:
            page_index = 11
        page = document[page_index]
        hits = [r for r, t, _ in page_lines[page_index] if r.x0 < 112
                and (re.match(rf"^{number}[.,)](?:\s|$)", t)
                     or (number == 14 and re.match(r"^1d[.]", t)))]
        top = min((r.y0 for r in hits), default=page.rect.height * (.075 if number % 2 else .53))
        questions.append({"problemNumber": number, "page": page_index + 1, "top": top})
    for index, question in enumerate(questions):
        page = document[question["page"] - 1]
        following = questions[index + 1] if index + 1 < len(questions) else {}
        end = following["top"] - 5 if following.get("page") == question["page"] else page.rect.height - 52
        question["region"] = pdf.Rect(page.rect.width * .045, question["top"] - 6, page.rect.width * .94, end)
    return questions


def scan_crop(page, region):
    raster = page.get_pixmap(colorspace=pdf.csGRAY, clip=region, alpha=False)
    if not raster.width or not raster.height:
        return box(region)
    pixels = Image.frombytes("L", (raster.width, raster.height), raster.samples)
    ink = pixels.point(lambda value: 255 if value < 165 else 0)
    bounds = ink.getbbox()
    if not bounds:
        return box(region)
    trimmed = expand(pdf.Rect(bounds) + (raster.x, raster.y, raster.x, raster.y), 5, 4)
    return box(trimmed & region)


def source_question(problem, document, page_lines):
    correction = SOURCE_REGIONS.get(problem["id"])
    if correction:
        page_number, bounds = correction
        problem = {**problem, "page": page_number}
        region = pdf.Rect(bounds)
    else:
        page = document[problem["page"] - 1]
        x0, y0, x1, y1 = problem["cropBox"]
        region = pdf.Rect(x0, page.rect.height - y1, x1, page.rect.height - y0)
    page_index = problem["page"] - 1
    hits = [r for r, t, _ in page_lines[page_index] if r.x0 < 155
            and (match := QUESTION.match(t)) and int(match[1]) == problem["problemNumber"]
            and region.y0 - 12 <= r.y0 < region.y1]
    top = min((r.y0 for r in hits), default=region.y0 + 5)
    return {**problem, "top": top, "region": region}


def _scan_choice_markers(lines, region, labels, pattern):
    markers = {}
    for rect, text, spans in lines:
        if not inside(rect, region) or rect.x0 < 36:
            continue
        match = pattern.match(text)
        if not match:
            continue
        label = next(group for group in match.groups() if group).upper()
        if label not in labels or label in markers:
            continue
        first = spans[0]
        if "CMMI" in first["font"]:
            continue
        mark = pdf.Rect(first["bbox"])
        if first["text"].strip() in {"⃝", "(", "√"} and len(spans) > 1:
            second = spans[1]
            mark |= pdf.Rect(second["bbox"])
            if len((first["text"] + second["text"]).strip()) > len(match[0].strip()):
                mark.x1 = second["bbox"][0] + second["size"] * 1.4
        elif len(first["text"].strip()) > len(match[0].strip()):
            mark.x1 = mark.x0 + first["size"] * (1.65 if text.startswith("(") else 1.4)
        markers[label] = mark
    return markers


def choice_markers(lines, region, labels, scanned):
    if scanned:
        return _scan_choice_markers(lines, region, labels, SCAN_CHOICE)
    markers = _scan_choice_markers(lines, region, labels, UPPER_CHOICE)
    return markers if len(markers) >= 2 else _scan_choice_markers(lines, region, labels, CHOICE)


def choice_regions(markers, region, figures, lines=None):
    bands = []
    for label, rect in sorted(markers.items(), key=lambda entry: (entry[1].y0, entry[1].x0)):
        if bands and abs(rect.y0 - bands[-1][0][1].y0) < 8:
            bands[-1].append((label, rect))
        else:
            bands.append([(label, rect)])
    shared_figures = []
    for figure in figures:
        if not inside(figure, region):
            continue
        hit_bands = [b for b in bands if figure.y0 < max(r.y1 for _, r in b) + 2 and figure.y1 > min(r.y0 for _, r in b) - 2]
        if (len(hit_bands) >= 2
                and all(len(b) == 1 and figure.x0 > b[0][1].x1 for b in hit_bands)
                and max(b[0][1].x0 for b in hit_bands) - min(b[0][1].x0 for b in hit_bands) <= 40):
            shared_figures.append(figure)
    areas = {}
    prev_bottom = None
    for index, band in enumerate(bands):
        band.sort(key=lambda entry: entry[1].x0)
        raw_top = min(r.y0 for _, r in band)
        curr_y1 = max(r.y1 for _, r in band)
        if index:
            prev_y1 = max(r.y1 for _, r in bands[index - 1])
            default_top = prev_y1 + (raw_top - prev_y1) * .22 if raw_top > prev_y1 else (prev_y1 + raw_top) / 2
            top = prev_bottom if prev_bottom is not None else default_top
        else:
            top = raw_top - 9
            if lines:
                band_x0 = min(r.x0 for _, r in band)
                # Expand top upward for tall integrals/fractions on the first choice band
                # without crossing back into prompt text above.
                above_prompt_y1 = max(
                    (r.y1 for r, _, _ in lines
                     if region.y0 <= r.y0 and r.y1 < raw_top - 12 and r.x0 < band_x0 + 40),
                    default=region.y0,
                )
                tall_upper = [
                    r.y0 for r, _, spans in lines
                    if r.x0 >= band_x0 - 3 and r.y0 < top and r.y1 >= raw_top - 5
                    and r.y0 >= above_prompt_y1 + 6
                    and (_has_cmex_list := any(_has_cmex(s) for s in spans)
                         or max((s["size"] for s in spans), default=0) < 9.5)
                ]
                if tall_upper:
                    top = min(top, min(tall_upper) - 2.0)
        bottom = region.y1
        if index + 1 < len(bands):
            next_y0 = min(r.y0 for _, r in bands[index + 1])
            bottom = curr_y1 + (next_y0 - curr_y1) * .22 if next_y0 > curr_y1 else (curr_y1 + next_y0) / 2
            if lines and next_y0 > curr_y1 + 6:
                band_last_y1 = curr_y1
                for col, (_, mark) in enumerate(band):
                    col_left = max(region.x0, mark.x0 - 3)
                    col_right = band[col + 1][1].x0 - 5 if col + 1 < len(band) else region.x1
                    for sf in shared_figures:
                        if sf.y0 < next_y0 and sf.y1 > raw_top and sf.x0 > mark.x1:
                            col_right = min(col_right, sf.x0 - 6)
                    col_lines = sorted(
                        ((r, spans) for r, _, spans in lines
                         if col_left - 2 <= r.x0 < col_right and r.y0 >= raw_top - 2 and r.y1 < next_y0 - 1
                         and not any(inside(r, sf) for sf in shared_figures)),
                        key=lambda item: (item[0].y0, item[0].x0),
                    )
                    last_y1 = max([curr_y1] + [r.y1 for r, _ in col_lines if r.y0 <= curr_y1 + 1.5])
                    for r, spans in col_lines:
                        if r.y0 <= curr_y1 - 2:
                            continue
                        gap_prev = r.y0 - last_y1
                        gap_next = next_y0 - r.y1
                        tall_next = (
                            (any(_has_cmex(s) for s in spans)
                             or max((s["size"] for s in spans), default=0) < 9.5)
                            and gap_next <= 5.5
                        )
                        if not tall_next and gap_prev <= 6.5 and gap_prev <= gap_next + 2.5:
                            last_y1 = max(last_y1, r.y1)
                    band_last_y1 = max(band_last_y1, last_y1)
                if band_last_y1 > curr_y1 + 1:
                    bottom = max(bottom, min(next_y0 - 1.5, band_last_y1 + 2.0))
        prev_bottom = bottom
        for column, (label, mark) in enumerate(band):
            right = band[column + 1][1].x0 - 5 if column + 1 < len(band) else region.x1
            for sf in shared_figures:
                if sf.y0 < bottom and sf.y1 > top and sf.x0 > mark.x1:
                    right = min(right, sf.x0 - 6)
            areas[label] = pdf.Rect(max(region.x0, mark.x0 - 3), max(region.y0, top), max(mark.x1 + 1, right), bottom)
    # Assign each choice-specific figure exclusively to its single best-matching choice.
    fig_owner = {}
    band_bounds = {}
    for index, band in enumerate(bands):
        b_top = min(areas[lbl].y0 for lbl, _ in band)
        b_bot = max(areas[lbl].y1 for lbl, _ in band)
        for lbl, mark in band:
            band_bounds[lbl] = (b_top, b_bot, mark)
    for fig in figures:
        if fig in shared_figures or not inside(fig, region):
            continue
        fig_cx = (fig.x0 + fig.x1) / 2
        best = None
        for lbl, (b_top, b_bot, mark) in band_bounds.items():
            # Figure must either lie to the right of the marker or wrap beneath/around its center.
            if fig.x1 <= mark.x0 - 15:
                continue
            overlaps_mark_y = fig.y0 <= mark.y1 + 4 and fig.y1 >= mark.y0 - 4
            below_mark_in_band = fig.y0 >= mark.y0 - 6 and fig.y0 <= b_bot + 12 and fig.y1 <= b_bot + 25
            if not (overlaps_mark_y or below_mark_in_band):
                continue
            v_pen = 0.0 if overlaps_mark_y else max(0.0, fig.y0 - mark.y1) * 0.5
            h_pen = 0.0 if fig.x0 <= mark.x1 + 10 <= fig.x1 + 10 else max(0.0, fig.x0 - mark.x1)
            mark_cx = (mark.x0 + mark.x1) / 2
            score = (0 if overlaps_mark_y else 1, v_pen + h_pen, abs(fig_cx - mark_cx))
            if best is None or score < best[0]:
                best = (score, lbl)
        if best is not None:
            fig_owner.setdefault(best[1], []).append(fig)
    for lbl, figs in fig_owner.items():
        areas[lbl] = union([areas[lbl], *(expand(f, 5, 5) for f in figs)]) & region
    return areas, shared_figures


def build_question(exam_id, problem, page, lines, figures, scanned, source_math):
    region = problem["region"]
    number = problem["problemNumber"]
    choices = {c["label"]: c["text"] for c in problem.get("choices", [])}
    labels = []
    markers = {}
    if scanned or problem.get("questionType") == "multiple-choice":
        detected = choice_markers(lines, region, ANSWER_LABELS, scanned)
        labels = list("ABCDE")
        # Require a consecutive run so a Roman numeral I in the prompt
        # cannot create extra answer choices on its own.
        for label in ANSWER_LABELS[5:]:
            if label not in detected and label not in choices:
                break
            labels.append(label)
        markers = {label: marker for label, marker in detected.items() if label in labels}
    manual_markers = SOURCE_MARKERS.get(problem.get("id"), {})
    markers.update({label: pdf.Rect(bounds) for label, bounds in manual_markers.items()})
    if scanned:
        x, missing = SCAN_MARKERS[exam_id].get(number, (0, {}))
        for label, y in missing.items():
            markers[label] = pdf.Rect(x, y - 5, x + 15, y + 5)
        for label, rect in markers.items():
            center = (rect.y0 + rect.y1) / 2
            markers[label] = pdf.Rect(rect.x0, center - 6, min(rect.x1, rect.x0 + 16), center + 6)
    areas, shared_figures = choice_regions(markers, region, figures, lines)
    start = min((r.y0 for r in areas.values()), default=region.y1)
    min_choice_x0 = min((r.x0 for r in areas.values()), default=region.x1)
    # Two-column layouts place choices in a right column beside the left-column prompt.
    if areas and start < problem["top"] + 18 and min_choice_x0 > region.x0 + 180:
        prompt_region = pdf.Rect(region.x0, region.y0, min_choice_x0 - 5, region.y1)
    else:
        prompt_region = pdf.Rect(region.x0, region.y0, region.x1, start)
    fallback = bool(labels and len(markers) < (5 if scanned else 4))
    if fallback:
        prompt_region = region
    prompt = [{"crop": scan_crop(page, prompt_region)}] if scanned else (
        [{"crop": box(prompt_region)}] if fallback else reading_blocks(lines, figures, prompt_region, QUESTION, source_math))
    if not fallback and not scanned and shared_figures:
        for sf in shared_figures:
            sf_crop = expand(sf, 5, 5) & region
            if not sf_crop.is_empty and not any(isinstance(p, dict) and pdf.Rect(p["crop"]).intersects(sf_crop) for p in prompt):
                prompt.append({"crop": box(sf_crop)})
    if not prompt:
        prompt = [{"crop": box(prompt_region)}]
    if source_math and not fallback:
        for index, part in enumerate(prompt):
            if not isinstance(part, dict):
                continue
            area = pdf.Rect(part["crop"])
            if any(area.intersects(figure) for figure in figures):
                continue
            latex = typeset(source_math, area)
            if latex:
                prompt[index] = display(latex)
    output = []
    written = []
    for label in labels:
        area = areas.get(label)
        marker = markers.get(label)
        blocks = []
        if area is not None and not fallback:
            if scanned:
                source = pdf.Rect(marker.x1, area.y0, area.x1, area.y1)
                blocks = [{"crop": scan_crop(page, source)}]
            else:
                body = [entry for entry in lines if inside(entry[0], area)]
                # A few older finals append a written part below choice E.
                for rect, text, _ in body:
                    if text.lower().startswith("written answer question"):
                        area = pdf.Rect(area.x0, area.y0, area.x1, rect.y0 - 1)
                        written.extend(reading_blocks(lines, figures, pdf.Rect(
                            region.x0, rect.y0 - 1, region.x1, region.y1)))
                        body = [entry for entry in body if inside(entry[0], area)]
                        break
                has_figure = any(inside(figure, area) for figure in figures if figure not in shared_figures)
                label_pattern = (
                    re.compile(rf"^{label}[.)]?\s+")
                    if label in manual_markers
                    else re.compile(rf"^(?:⃝\s*{label}|\({label}\)|{label}[.)])(?=\s|$|[^a-zA-Z])\s*", re.I)
                )
                sentence = label_pattern.sub("", body[0][1], count=1) if len(body) == 1 else ""
                plain_prose = bool(NUMBER_LIST_PROSE.fullmatch(sentence))
                latex = typeset(source_math, area, marker) if source_math and not has_figure and not plain_prose else None
                if plain_prose:
                    blocks = [sentence]
                elif latex:
                    blocks = [math(r"\displaystyle " + latex)]
                else:
                    blocks = reading_blocks(lines, figures, area, label_pattern, source_math)
                if not latex and not plain_prose and not has_figure and any(isinstance(part, dict) for part in blocks):
                    text_area = union([rect for rect, text, _ in body if text.lower().find("written answer question") != 0])
                    if not text_area.is_empty:
                        excerpt = expand(text_area, 4, 2.5) & area
                        if (excerpt.y0 <= marker.y0 < excerpt.y1
                                and abs(excerpt.x0 - marker.x0) < 5):
                            excerpt.x0 = marker.x1 + 1
                        blocks = [{"crop": box(excerpt)}] if not excerpt.is_empty else blocks
                if blocks and isinstance(blocks[0], dict):
                    # The button already supplies the choice letter.
                    crop = blocks[0]["crop"]
                    if crop[1] <= marker.y0 and crop[3] >= marker.y1 and abs(crop[0] - marker.x0) <= 4:
                        crop[0] = round(marker.x1 + 1, 2)
        if not blocks and not fallback and choices.get(label) and choices[label] != "(graph)":
            stripped_choice = CHOICE.sub("", choices[label], count=1).strip()
            blocks = [stripped_choice] if stripped_choice else []
        if blocks or marker or fallback:
            output.append({"label": label, "blocks": blocks, **({"marker": box(marker)} if marker else {})})

    # Rebuild the prose and notation for figure-heavy layout variations.
    if problem.get("id") in GRAPH_PROMPTS:
        key = problem["id"]
        prompt = GRAPH_PROMPTS[key]
        crops = VECTOR_GRAPHS.get(key)
        if crops is None:
            images = [pdf.Rect(item["bbox"]) for item in page.get_image_info()]
            rows = sorted((r for r in images if inside(r, region)), key=lambda r: r.y0)
            crops = [box(r) for offset in range(0, len(rows), 2)
                     for r in sorted(rows[offset:offset + 2], key=lambda r: r.x0)]
        assert len(crops) == len(output) == 5, key
        for option, crop in zip(output, crops):
            option["blocks"] = [{"crop": crop, "alt": f"Graph for choice {option['label']}"}]
    if problem.get("id") == "26500fe-s2007-p12":
        prompt[0] = r"Suppose that a \(4 \times 4\) matrix \(A\) has its reduced row echelon form"
    if problem.get("id") == "26600e2-s2022-p07":
        figure = next(r for r in figures if inside(r, prompt_region))
        prompt = [r"Given the phase portrait of \(\mathbf{x}'=A\mathbf{x}\) below, where \(\mathbf{x}=\begin{bmatrix}x_1\\x_2\end{bmatrix}\), identify what type of eigenvalues the matrix \(A\) has.",
                  {"crop": box(expand(figure)), "alt": "Phase portrait in the x₁–x₂ plane"}]
        for option, content in zip(output, ["purely imaginary eigenvalues", "repeated eigenvalues",
                "not enough information to decide", "real eigenvalues of opposite sign",
                "one zero and one negative, real eigenvalue"]):
            option["blocks"] = [content]
    if problem.get("id") == "26600fe-f2024-p05":
        prompt = ["Which of the following graphs sketches a solution of the differential equation",
                  display(r"y''+4y'+3y=\sin(x)?"),
                  r"(In the graphs below, the horizontal axis is the \(x\)-axis and the vertical axis is the \(y\)-axis.)"]
        for option in output:
            mark = markers[option["label"]]
            nearest = min((r for r in figures if r.x0 > mark.x1), key=lambda r: abs(r.y0 + r.y1 - mark.y0 - mark.y1))
            option["blocks"] = [{"crop": box(expand(nearest, 4, 4)), "alt": f"Graph for choice {option['label']}"}]
    transcription = TRANSCRIPTIONS.get(exam_id, {}).get(number)
    if transcription:
        prompt, answers = transcription
        assert len(answers) == len(output), (exam_id, number)
        for option, latex in zip(output, answers):
            option["blocks"] = [choice_text(latex)]
    return apply_source_repair(exam_id, {"n": number, "page": problem["page"],
            "region": box(region), "prompt": prompt, "choices": output,
            **({"written": written} if written else {}),
            **({"source": True} if fallback else {})})


def choice_targets(question, ink):
    """Find a non-overlapping click area for each printed answer, in PDF points."""
    choices = question["choices"]
    marks = [pdf.Rect(c["marker"]) for c in choices]
    figures = [[pdf.Rect(b["crop"]) for b in c["blocks"] if isinstance(b, dict) and b.get("alt")]
               for c in choices]
    if all(figures):
        # Graph labels can be above, beside, or inside the graph. Remove any
        # overlap caused by the extra white margin on adjacent figure crops.
        areas = [union([mark, *plots]) for mark, plots in zip(marks, figures)]
        for i, area in enumerate(areas):
            for other in areas[i + 1:]:
                if area.intersects(other):
                    area.y1 = other.y0 = (area.y1 + other.y0) / 2
        return areas

    letters = union(marks)
    left = max(0, int(letters.x0) - 9)
    right = ink.width - 10
    # A shared diagram beside the choices belongs to the prompt.
    for part in question["prompt"]:
        if isinstance(part, dict) and part.get("alt"):
            plot = pdf.Rect(part["crop"])
            if plot.x0 > letters.x1 and plot.y1 > letters.y0 and plot.y0 < letters.y1:
                right = min(right, int(plot.x0))

    # Use the gaps in the actual print. Halfway between two letters can
    # land inside a fraction, a matrix, or a second line of text.
    right = max(right, ceil(letters.x1) + 2)
    rows = ink.crop((left, 0, right, ink.height)).getprojection()[1]
    gaps = [m.span() for m in re.finditer(b"\0+", bytes(rows))]
    top = max((max((a + b) / 2, b - 9) for a, b in gaps if b <= letters.y0 and b - a >= 4),
              default=letters.y0 - 6)
    bottom = min((min((a + b) / 2, a + 9) for a, b in gaps if a >= letters.y1 and b - a >= 7),
                 default=letters.y1 + 6)
    top = min(letters.y0, max(letters.y0 - 45, top, question["region"][1]))
    bottom = max(letters.y1, top + 1, min(letters.y1 + 45, bottom, max(question["region"][3], letters.y1 + 2)))
    content = ink.crop((left, int(top), right, ceil(bottom))).getbbox()
    if content:
        right = max(ceil(letters.x1) + 2, min(right, left + max(120, content[2] + 12)))

    # Group marks into horizontal bands so both single-column stacks and
    # multi-column grids (row- or column-major) get non-overlapping targets.
    bands = []
    for idx, mark in sorted(enumerate(marks), key=lambda item: (item[1].y0, item[1].x0)):
        cy = (mark.y0 + mark.y1) / 2
        if bands:
            band_ys = [m.y0 for _, m in bands[-1]] + [m.y1 for _, m in bands[-1]]
            band_cy = (min(band_ys) + max(band_ys)) / 2
            band_max_x1 = max(m.x1 for _, m in bands[-1])
            if abs(cy - band_cy) < 24 and mark.x0 >= band_max_x1 + 20:
                bands[-1].append((idx, mark))
                continue
        bands.append([(idx, mark)])

    band_bounds = []
    for band in bands:
        band.sort(key=lambda item: item[1].x0)
        y0 = min(m.y0 for _, m in band)
        y1 = max(m.y1 for _, m in band)
        band_bounds.append((y0, y1, (y0 + y1) / 2))

    edges = [top]
    for i, ((_, prev_y1, prev_cy), (next_y0, _, next_cy)) in enumerate(zip(band_bounds, band_bounds[1:])):
        middle = (prev_cy + next_cy) / 2
        spaces = [(a, b) for a, b in gaps if prev_cy <= a and b <= next_cy]
        a, b = max(spaces, key=lambda g: (g[1] - g[0], -abs(sum(g) / 2 - middle)),
                   default=(middle, middle))
        edges.append(min(next_y0, max(prev_y1, (a + b) / 2)))
    edges.append(bottom)

    targets = [None] * len(marks)
    for band, y_top, y_bot in zip(bands, edges, edges[1:]):
        if len(band) == 1:
            idx, _ = band[0]
            targets[idx] = pdf.Rect(left, y_top, right, y_bot)
        else:
            x_edges = [max(left, band[0][1].x0 - 9)] + [
                min(m.x0 - 1, max(prev_m.x1 + 1, m.x0 - 9))
                for (_, prev_m), (_, m) in zip(band, band[1:])
            ] + [right]
            for (idx, _), x0, x1 in zip(band, x_edges, x_edges[1:]):
                targets[idx] = pdf.Rect(x0, y_top, x1, y_bot)
    return targets


def complete_answer_excerpts(page, questions):
    """Recover print left outside a text excerpt using its ink-based answer area."""
    excerpts = [
        (choice, choice["blocks"][0]) for question in questions for choice in question["choices"]
        if "target" in choice and len(choice["blocks"]) == 1
        and isinstance(choice["blocks"][0], dict) and not choice["blocks"][0].get("alt")
    ]
    if not excerpts:
        return
    scale = 2
    pix = page.get_pixmap(matrix=pdf.Matrix(scale, scale), colorspace=pdf.csGRAY, alpha=False)
    ink = Image.frombytes("L", (pix.width, pix.height), pix.samples).point(lambda value: 255 if value < 175 else 0)

    def ink_bounds(bounds):
        left, top = ceil(bounds.x0 * scale), ceil(bounds.y0 * scale)
        right, bottom = int(bounds.x1 * scale), int(bounds.y1 * scale)
        if left >= right or top >= bottom:
            return None
        enclosed = ink.crop((left, top, right, bottom)).getbbox()
        if enclosed:
            x0, y0, x1, y1 = enclosed
            return pdf.Rect((left + x0) / scale, (top + y0) / scale,
                            (left + x1) / scale, (top + y1) / scale)
        return None

    for choice, excerpt in excerpts:
        crop = pdf.Rect(excerpt["crop"])
        target = pdf.Rect(choice["target"])
        mark = pdf.Rect(choice["marker"])
        # Restrict the vertical sweep to the excerpt's column, outside the
        # choice letter. The click area's edges already follow gaps in the ink.
        left = max(crop.x0, mark.x1 + .2, target.x0)
        right = min(crop.x1, target.x1)
        content = ink_bounds(pdf.Rect(left, target.y0, right, target.y1))
        if not content:
            continue

        # If the click boundary itself touches print, continue through that
        # connected run, then stop before the next line or choice.
        start = round(content.y0 * scale)
        stop = round(content.y1 * scale)
        if content.y0 - target.y0 < 1 or target.y1 - content.y1 < 1:
            column = ink.crop((ceil(left * scale), 0, int(right * scale), ink.height))
            occupied = column.getprojection()[1]
            lower = max(0, start - 12 * scale)
            upper = min(ink.height, stop + 12 * scale)
            while start > lower and occupied[start - 1]:
                start -= 1
            while stop < upper and occupied[stop]:
                stop += 1

        top = min(target.y0, start / scale)
        bottom = max(target.y1, stop / scale)
        crop.y0 = max(top, min(crop.y0, start / scale - 1.5))
        crop.y1 = min(bottom, max(crop.y1, stop / scale + 1.5))

        # Recover a cut-off right edge only when print reaches the old edge.
        # A wider span can otherwise include a diagram beside the answers.
        top, bottom = max(crop.y0, target.y0), min(crop.y1, target.y1)
        edge = ink_bounds(pdf.Rect(max(left, crop.x1 - 1.5), top, crop.x1 + 1, bottom) & target)
        if edge and edge.x1 > crop.x1:
            nearby = ink_bounds(pdf.Rect(crop.x1, top, min(target.x1, crop.x1 + 14), bottom))
            if nearby:
                crop.x1 = min(target.x1, nearby.x1 + 1.5)
        excerpt["crop"] = box(crop & page.rect)

    for question in questions:
        prompt = question["prompt"]
        if question.get("source") or len(prompt) < 2 or not question["choices"]:
            continue
        tail = prompt[-1]
        first_choice = question["choices"][0]["blocks"]
        if (not isinstance(tail, dict) or tail.get("alt") or len(first_choice) != 1
                or not isinstance(first_choice[0], dict) or first_choice[0].get("alt")):
            continue
        # A tall first choice sometimes starts in the prompt's old crop.
        # Drop that trailing excerpt only if all its print is now in choice A.
        fragment = pdf.Rect(tail["crop"])
        first = pdf.Rect(first_choice[0]["crop"])
        if first.intersects(fragment):
            printed = ink_bounds(fragment)
            if printed and expand(first, .5, .5).contains(printed):
                prompt.pop()


def tighten_choice_targets(choices, ink):
    """Trim each existing answer region to its own printed content."""
    for choice in choices:
        if "target" not in choice:
            continue
        target = pdf.Rect(choice["target"])
        marker = pdf.Rect(choice["marker"])
        left, top = max(0, floor(target.x0)), max(0, floor(target.y0))
        right, bottom = min(ink.width, ceil(target.x1)), min(ink.height, ceil(target.y1))
        printed = ink.crop((left, top, right, bottom)).getbbox() if left < right and top < bottom else None
        bounds = marker
        if printed:
            x0, y0, x1, y1 = printed
            bounds |= pdf.Rect(left + x0, top + y0, left + x1, top + y1)
        bounds = expand(bounds, 2, 2) & target
        choice["target"] = box(bounds)


def add_page_layout(document, questions, *, include_review):
    """Measure the printed answers and, where available, space for explanations."""
    for number, items in groupby(questions, key=lambda q: q["page"]):
        group = list(items)
        pix = document[number - 1].get_pixmap(colorspace=pdf.csGRAY, alpha=False)
        image = Image.frombytes("L", (pix.width, pix.height), pix.samples)
        ink = image.point(lambda v: 255 if v < 175 else 0)
        targets = []
        for q in group:
            choices = q["choices"]
            if choices and all("marker" in c for c in choices):
                for choice, target in zip(choices, choice_targets(q, ink), strict=True):
                    choice["target"] = box(target)
                    area = pdf.Rect(choice["target"])
                    if not area.contains(pdf.Rect(choice["marker"])) or any(area.intersects(t) for t in targets):
                        raise ValueError(f"Check answer targets on page {number}, question {q['n']}")
                    targets.append(area)
        complete_answer_excerpts(document[number - 1], group)
        for q in group:
            tighten_choice_targets(q["choices"], ink)
        if not include_review and not any("openResponse" in q for q in group):
            continue
        # Ignore the gutter on scans. Diagrams can extend well past the final
        # answer letter, and a written question may have no letters at all.
        left = int(pix.width * .04)
        right = pix.width - left
        # Split just before the centered page number. Looking only for a blank
        # row near the bottom can separate an axis label from its graph.
        footer = pix.height
        page_box = ink.crop((left, 0, right, pix.height)).getbbox()
        if page_box and page_box[3] > .86 * pix.height:
            baseline = page_box[3]
            x0, y0, x1, _ = ink.crop((left, baseline - 14, right, baseline)).getbbox()
            if x1 - x0 <= 24 and abs(left + (x0 + x1) / 2 - pix.width / 2) < 28:
                footer = baseline - 14 + y0 - 5
        for i, q in enumerate(group):
            top = int(q["region"][1])
            last_label = ceil(max((c["marker"][3] for c in q["choices"] if "marker" in c), default=top))
            stop = int(group[i + 1]["region"][1]) if i + 1 < len(group) else footer
            content = ink.crop((left, top, right, stop)).getbbox()
            if not content or stop <= last_label:
                raise ValueError(f"Check the review area on page {number}, question {q['n']}")
            prefix = ink.crop((left, top, right, top + 42)).getbbox()
            x = left + (prefix or content)[0]
            bottom = max(last_label, top + content[3])
            q["reviewSpace"] = [x, bottom, stop]


def grading_key(exam, questions):
    source = exam.get("answerKey") or {}
    if not questions:
        return {number: answer for number, answer in source.items()
                if number.isdecimal() and answer and all(
                    label in set(ANSWER_LABELS) for label in (answer if isinstance(answer, list) else [answer]))}
    key = {}
    for question in questions:
        number = str(question["n"])
        answer = source.get(number)
        labels = {choice["label"] for choice in question["choices"]}
        accepted = answer if isinstance(answer, list) else [answer]
        if answer and all(label in labels for label in accepted):
            key[number] = answer
    return key


def sheet_anchors(exam_id):
    """Map the two scanned midterms to the same question layout as text PDFs."""
    starts = {
        "26500e1-f2022": [(2, 117), (2, 420), (3, 90), (3, 413), (4, 90), (4, 373), (5, 90)],
        "26500e2-f2022": [(2, 117), (2, 400), (3, 90), (3, 360), (4, 90), (4, 368), (5, 90)],
    }
    if exam_id not in starts:
        return []
    # These written pages are absent from the concept PDF index for the scans.
    topics = {
        "26500e1-f2022": ("transformation-matrix", "row-reduction", "null-column-spaces"),
        "26500e2-f2022": ("null-column-spaces", "diagonalization", "linear-ode-systems"),
    }
    positions = starts[exam_id] + [(6, 90), (7, 90), (8, 90)]
    questions = []
    for n, (page, top) in enumerate(positions, 1):
        bottom = positions[n][1] if n < len(positions) and positions[n][0] == page else 677
        item = {"n": n, "page": page, "region": [0, top, 612, bottom], "choices": []}
        if n <= 7:
            prompt, answers = TRANSCRIPTIONS[exam_id][n]
            item["prompt"] = prompt
            item["choices"] = [{"label": label, "blocks": [choice_text(text)]}
                               for label, text in zip("ABCDE", answers, strict=True)]
        else:
            item["studyTopic"] = "linalg-" + topics[exam_id][n - 8]
        questions.append(item)
    return questions


def add_responses(exam_id, questions):
    for question in questions:
        entry = OPEN_RESPONSES.get(f"{exam_id}-{question['n']}")
        if not entry:
            continue
        if question["choices"] or not entry["answer"] or not entry["solution"]:
            raise ValueError(f"Invalid open response for {exam_id}, question {question['n']}")
        if "prompt" in entry:
            question["prompt"] = list(entry["prompt"])
            question.pop("source", None)
        question["openResponse"] = {key: entry[key] for key in ("answer", "solution")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--course", choices=("ma26500", "ma26600", "ma26100", "ma16100", "ma16200", "ma16500", "ma16600"), default="ma26600")
    parser.add_argument("--tessdata")
    args = parser.parse_args()
    archive = ARCHIVES / args.course
    exams = load(archive, "exams.json")
    existing_path = archive / "reader.json"
    existing = {item["id"]: item for item in load(archive, "reader.json")} if existing_path.exists() else {}
    problems_by_exam = {}
    for problem in load(archive, "problems.json"):
        problems_by_exam.setdefault(problem["examId"], []).append(problem)
    catalog = []
    for exam in exams:
        saved_scan = existing.get(exam["id"])
        if saved_scan and saved_scan.get("scanIndexed"):
            catalog.append(saved_scan)
            continue
        with pdf.open(exam["examPdf"]) as document:
            scanned = not exam["hasTextLayer"]
            questions = []
            if exam["id"] == CALCULUS_II_SCAN:
                questions = scan_questions()
                exam = {
                    **exam,
                    "answerKey": CALCULUS_II_KEY,
                    "answerKeyProvenance": {"kind": "transcribed", "pdf": exam["answersPdf"]},
                }
            elif not scanned or exam["id"] in SCAN_MARKERS:
                if scanned and not args.tessdata:
                    cached = existing.get(exam["id"], {}).get("questions")
                    if not cached:
                        parser.error("--tessdata is required for the indexed scanned finals")
                    questions = cached
                    for q in questions:
                        transcription = TRANSCRIPTIONS.get(exam["id"], {}).get(q["n"])
                        if transcription:
                            prompt_t, answers_t = transcription
                            if len(answers_t) == len(q.get("choices", [])):
                                q["prompt"] = list(prompt_t)
                                for opt, latex in zip(q["choices"], answers_t):
                                    opt["blocks"] = [choice_text(latex)]
                else:
                    page_lines = [lines_on(page, page.get_textpage_ocr(tessdata=args.tessdata, dpi=170, full=True)
                                          if scanned else None) for page in document]
                    figures = [[] if scanned else figure_boxes(page) for page in document]
                    math_pages = [None if scanned else page_math(page) for page in document]
                    entries = scan_areas(exam, document, page_lines) if scanned else [
                        source_question(p, document, page_lines) for p in problems_by_exam.get(exam["id"], [])]
                    for entry, following in zip(entries, entries[1:]):
                        if entry["page"] == following["page"]:
                            boundary = min(following["region"].y0, max(entry["top"] + 1, following["top"] - 5))
                            entry["region"].y1 = min(entry["region"].y1, boundary)
                    questions = [build_question(exam["id"], p, document[p["page"] - 1],
                                                page_lines[p["page"] - 1], figures[p["page"] - 1], scanned,
                                                math_pages[p["page"] - 1])
                                 for p in entries]
            for question in questions:
                format_question_math(question)
                if args.course == "ma26600":
                    describe_graphs(exam["id"], question)
            use_sheet = not questions
            if use_sheet:
                questions = sheet_anchors(exam["id"])
            add_responses(exam["id"], questions)
            if exam["id"] != CALCULUS_II_SCAN:
                add_page_layout(document, questions, include_review=args.course == "ma26600")
            repair_printed_choices(exam["id"], questions)
            record = {
                "id": exam["id"], "label": f'{exam["term"]} {exam["year"]} · {exam["examType"]}',
                "type": exam["examType"], "pdf": exam["examPdf"],
                "sourceUrl": exam.get("sourceUrl"),
                "pages": [[page.rect.width, page.rect.height] for page in document],
                "questions": questions, "answerKey": grading_key(exam, questions)
            }
            if exam.get("answerKeyProvenance"):
                record["answerKeyProvenance"] = exam["answerKeyProvenance"]
            if not record["answerKey"]:
                if exam.get("answersPdf"):
                    record["archivedKey"] = exam["answersPdf"]
                elif exam.get("solutionsPdf"):
                    record["archivedSolutions"] = exam["solutionsPdf"]
            if use_sheet and record["answerKey"] and exam["id"] not in CHOICE_ROWS:
                record["answerSheet"] = sorted(int(number) for number in exam["answerKey"] if number.isdecimal())
            catalog.append(record)
            print(exam["id"], len(questions), sum(bool(q.get("source")) for q in questions))
    (archive / "reader.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
