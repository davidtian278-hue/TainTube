"""Build a reader index from a local Purdue exam archive.

Run from the repository root with PyMuPDF and Pillow installed. Pass the directory
containing eng.traineddata to index the two scanned finals with OCR anchors.
"""
import argparse
import json
import re
import unicodedata
from pathlib import Path

import pymupdf as pdf
from PIL import Image
from exam_latex import format_inline_row, page_math, typeset
from exam_source_repairs import apply_source_repair
from exam_transcriptions import TRANSCRIPTIONS, choice_text, display, format_question_math, math

ARCHIVES = Path("assets/exams")
QUESTION = re.compile(r"^(\d{1,2})[.)]\s*")
CHOICE = re.compile(r"^(?:\(([A-Ea-e])\)|([A-Ea-e])[.)])(?=\s|$|[^a-zA-Z])\s*")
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
        5: (280, {"B": 90}), 12: (314, {"D": 567}), 14: (314, {"E": 595}),
        15: (421, {"B": 139}), 19: (136, {"A": 125, "C": 193, "D": 228, "E": 264}),
        20: (136, {"A": 136, "C": 207, "E": 279}),
    },
    "26600fe-s2019": {
        2: (109, {"C": 431}), 5: (109, {"C": 144}),
        12: (110, {"C": 484, "E": 539}), 17: (109, {"E": 243}),
        18: (109, {"A": 428, "B": 461, "C": 489, "E": 546}),
    },
}
# Fix the question split and the unpunctuated choice labels in the source index.
SOURCE_REGIONS = {
    "26500fe-s2019-p02": (2, (0, 443.87, 595.28, 606)),
    "26500fe-s2019-p03": (3, (0, 55, 595.28, 298)),
}
SOURCE_MARKERS = {
    "26500fe-f2012-p19": {"D": (104.7, 282.6, 115.1, 294.6)},
    "26500fe-s2015-p19": {"B": (281.3, 159.9, 292.9, 172.0)},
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


def simple_line(line):
    rect, text, spans = line
    if INVALID.search(text) or any("CMEX" in s["font"] for s in spans):
        return False
    # A row with small, vertically shifted glyphs needs the original equation.
    return max(s["origin"][1] for s in spans) - min(s["origin"][1] for s in spans) < 1.25


def figure_boxes(page):
    images = [pdf.Rect(info["bbox"]) for info in page.get_image_info()
              if info["width"] > 32 and info["height"] > 32]
    paths = [r for r in page.cluster_drawings(x_tolerance=6, y_tolerance=6)
             if r.width >= 35 and r.height >= 17]
    boxes = []
    for candidate in paths:
        overlaps = [r for r in boxes if r.intersects(expand(candidate, 3, 4))]
        boxes = [r for r in boxes if r not in overlaps] + [union(overlaps + [candidate])]
    return images + boxes


def _normalize_span_text(text):
    return unicodedata.normalize("NFC", text.translate(LIGATURES))


def _strip_prefix_spans(spans, strip_pattern, glyphs=None, row_rect=None):
    raw = "".join(_normalize_span_text(s["text"]) for s in spans)
    stripped_leading = len(raw) - len(raw.lstrip())
    match = strip_pattern.match(raw[stripped_leading:])
    if not match:
        return spans, None
    drop_chars = stripped_leading + len(match.group(0))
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
        if s["size"] >= max_size * .88 and "CMMI" not in s["font"] and "CMSY" not in s["font"] and "CMEX" not in s["font"]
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
        has_invalid = bool(INVALID.search(clean) or any("CMEX" in s["font"] for s in row_spans))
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


def choice_markers(lines, region, labels, scanned):
    markers = {}
    pattern = SCAN_CHOICE if scanned else CHOICE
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
        mark = pdf.Rect(first["bbox"])
        if len(first["text"].strip()) > len(match[0].strip()):
            mark.x1 = mark.x0 + first["size"] * (1.65 if text.startswith("(") else 1.4)
        markers[label] = mark
    return markers


def choice_regions(markers, region, figures):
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
        if len(hit_bands) >= 2 and all(figure.x0 > max(r.x1 for _, r in b) for b in hit_bands):
            shared_figures.append(figure)
    areas = {}
    for index, band in enumerate(bands):
        band.sort(key=lambda entry: entry[1].x0)
        raw_top = min(r.y0 for _, r in band)
        if index:
            prev_y1 = max(r.y1 for _, r in bands[index - 1])
            top = prev_y1 + (raw_top - prev_y1) * .22 if raw_top > prev_y1 else (prev_y1 + raw_top) / 2
        else:
            top = raw_top - 9
        bottom = region.y1
        if index + 1 < len(bands):
            curr_y1 = max(r.y1 for _, r in band)
            next_y0 = min(r.y0 for _, r in bands[index + 1])
            bottom = curr_y1 + (next_y0 - curr_y1) * .22 if next_y0 > curr_y1 else (curr_y1 + next_y0) / 2
        for column, (label, mark) in enumerate(band):
            right = band[column + 1][1].x0 - 5 if column + 1 < len(band) else region.x1
            for sf in shared_figures:
                if sf.y0 < bottom and sf.y1 > top and sf.x0 > mark.x1:
                    right = min(right, sf.x0 - 6)
            area = pdf.Rect(max(region.x0, mark.x0 - 3), max(region.y0, top), max(mark.x1 + 1, right), bottom)
            near = [figure for figure in figures if figure not in shared_figures and mark.x0 < figure.x0 < right
                    and figure.y0 < mark.y1 and figure.y1 > mark.y0]
            areas[label] = union([area, *(expand(r, 5, 5) for r in near)]) & region
    return areas, shared_figures


def build_question(exam_id, problem, page, lines, figures, scanned, source_math):
    region = problem["region"]
    number = problem["problemNumber"]
    choices = {c["label"]: c["text"] for c in problem.get("choices", [])}
    if scanned or problem.get("questionType") == "multiple-choice":
        labels = list("ABCDE")
    else:
        labels = []
    markers = choice_markers(lines, region, labels, scanned)
    manual_markers = SOURCE_MARKERS.get(problem.get("id"), {})
    markers.update({label: pdf.Rect(bounds) for label, bounds in manual_markers.items()})
    if scanned:
        x, missing = SCAN_MARKERS[exam_id].get(number, (0, {}))
        for label, y in missing.items():
            markers[label] = pdf.Rect(x, y - 5, x + 15, y + 5)
        for label, rect in markers.items():
            center = (rect.y0 + rect.y1) / 2
            markers[label] = pdf.Rect(rect.x0, center - 6, min(rect.x1, rect.x0 + 16), center + 6)
    areas, shared_figures = choice_regions(markers, region, figures)
    start = min((r.y0 for r in areas.values()), default=region.y1)
    # A graphic can start above its letter. The option's crop ends the prompt.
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
                label_pattern = re.compile(rf"^{label}\s+") if label in manual_markers else CHOICE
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
            blocks = [choices[label]]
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


def grading_key(exam, questions):
    source = exam.get("answerKey") or {}
    if not questions:
        return {number: answer for number, answer in source.items()
                if number.isdecimal() and answer in {"A", "B", "C", "D", "E"}}
    return {str(question["n"]): source[str(question["n"])]
            for question in questions
            if any(choice["label"] == source.get(str(question["n"])) for choice in question["choices"])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--course", choices=("ma26500", "ma26600"), default="ma26600")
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
        with pdf.open(exam["examPdf"]) as document:
            scanned = not exam["hasTextLayer"]
            questions = []
            if not scanned or exam["id"] in SCAN_MARKERS:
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
                            boundary = max(entry["top"] + 1, following["top"] - 5)
                            entry["region"].y1 = min(entry["region"].y1, boundary)
                    questions = [build_question(exam["id"], p, document[p["page"] - 1],
                                                page_lines[p["page"] - 1], figures[p["page"] - 1], scanned,
                                                math_pages[p["page"] - 1])
                                 for p in entries]
            if args.course == "ma26600":
                for question in questions:
                    format_question_math(question)
            record = {
                "id": exam["id"], "label": f'{exam["term"]} {exam["year"]} · {exam["examType"]}',
                "type": exam["examType"], "pdf": exam["examPdf"],
                "sourceUrl": exam.get("sourceUrl"),
                "pages": [[page.rect.width, page.rect.height] for page in document],
                "questions": questions, "answerKey": grading_key(exam, questions)
            }
            if not questions and record["answerKey"]:
                record["answerSheet"] = sorted(int(number) for number in exam["answerKey"] if number.isdecimal())
            catalog.append(record)
            print(exam["id"], len(questions), sum(bool(q.get("source")) for q in questions))
    (archive / "reader.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
