"""Reconstruct straightforward TeX expressions from the source PDF geometry."""

from collections import Counter
from dataclasses import dataclass, replace
import re
from statistics import median

import pymupdf as pdf


GREEK = dict(zip("αβγδεζηθικλμνξπρστυφχψωΓΔΘΛΞΠΣΦΨΩ", (
    "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi "
    "rho sigma tau upsilon phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega"
).split()))
SYMBOLS = {
    **{character: "\\" + name + " " for character, name in GREEK.items()},
    "−": "-", "′": "'", "″": "''", "≤": r"\le ", "≥": r"\ge ", "∞": r"\infty ",
    "≠": r"\ne ", "±": r"\pm ", "·": r"\cdot ", "×": r"\times ",
    "∈": r"\in ", "→": r"\to ", "…": r"\ldots ", "∂": r"\partial ",
    "{": r"\{", "}": r"\}", "|": r"\vert ",
}
OPERATORS = frozenset("sin cos tan cot sec csc sinh cosh tanh log ln exp lim arctan arcsin arccos det".split())
LEFT_DELIMITERS = {0: "(", 2: "[", 4: r"\{", 16: "(", 18: "(", 20: "[", 181: "("}
RIGHT_DELIMITERS = {1: ")", 3: "]", 5: r"\}", 17: ")", 19: ")", 21: "]", 182: ")"}
DELIMITER_PAIRS = {0: 1, 2: 3, 4: 5, 16: 17, 18: 19, 20: 21, 181: 182}
RADICALS = {"p", "q", "r"}
CASE_BRACE = {"(", "\x1a", "\uf8f1", "\uf8f2", "\uf8f3", "\uf8f4"}


class UnsupportedFormula(ValueError):
    pass


@dataclass
class Glyph:
    x0: float
    x1: float
    y: float
    middle: float
    size: float
    font: str
    text: str


def _norm_font(font):
    return font.upper() if re.match(r"^cm(?:r|mi|sy|ex|bx|b|ss|ti)\d*$", font) else font


def page_math(page):
    glyphs = []
    for block in page.get_text("rawdict", flags=pdf.TEXTFLAGS_TEXT)["blocks"]:
        for line in block.get("lines", []):
            if abs(line["dir"][1]) > .05:
                continue
            for span in line["spans"]:
                font = _norm_font(span["font"])
                for char in span["chars"]:
                    if char["c"].isspace():
                        continue
                    x0, y0, x1, y1 = char["bbox"]
                    ch_font = "CMEX10" if (char["c"] == "Z" and y1 - y0 >= span["size"] * 1.9) else font
                    glyphs.append(Glyph(x0, x1, char["origin"][1], (y0 + y1) / 2,
                                       span["size"], ch_font, char["c"]))
    bars = []
    for drawing in page.get_drawings():
        if len(drawing["items"]) != 1:
            continue
        item = drawing["items"][0]
        if item[0] == "l" and abs(item[1].y - item[2].y) < .06:
            a, b = sorted((item[1].x, item[2].x))
            if 3 < b - a < 210:
                bars.append((a, b, item[1].y))
    for info in page.get_image_info():
        x0, y0, x1, y1 = info["bbox"]
        if 0 < y1 - y0 <= 2.5 and 3 < x1 - x0 < 210:
            bars.append((x0, x1, (y0 + y1) / 2))
    return glyphs, bars


def token_text(glyphs):
    text = []
    index = 0
    while index < len(glyphs):
        glyph = glyphs[index]
        if glyph.font == "TeX":
            text.append(glyph.text)
            index += 1
            continue
        if glyph.font.startswith("CMB") and (glyph.text in GREEK or re.fullmatch(r"[A-Za-z]", glyph.text)):
            atom = SYMBOLS.get(glyph.text, glyph.text).strip()
            command = r"\boldsymbol" if glyph.text in GREEK else r"\mathbf"
            text.append(command + "{" + atom + "}")
            index += 1
            continue
        if not re.match(r"^CM(?:R|MI|SY)", glyph.font):
            raise UnsupportedFormula
        if glyph.text.isascii() and glyph.text.isalpha() and "CMR" in glyph.font:
            end = index + 1
            while end < len(glyphs) and "CMR" in glyphs[end].font and glyphs[end].text.isascii() \
                    and glyphs[end].text.isalpha() and glyphs[end].x0 - glyphs[end - 1].x1 < 1.4:
                end += 1
            word = "".join(g.text for g in glyphs[index:end])
            if len(word) > 1:
                if word in OPERATORS:
                    text.append("\\" + word + " ")
                elif word.isalpha():
                    text.append(r"\text{ " + word + " }")
                else:
                    raise UnsupportedFormula
                index = end
                continue
            if word == "a" and (index == 0 or glyph.x0 - glyphs[index - 1].x1 >= 1.8) \
                    and (end == len(glyphs) or glyphs[end].x0 - glyphs[end - 1].x1 >= 1.8):
                text.append(r"\text{ a }")
                index = end
                continue
        if glyph.text in SYMBOLS:
            text.append(SYMBOLS[glyph.text])
        elif re.fullmatch(r"[A-Za-z0-9+\-*/=<>!?.:,()\[\]']", glyph.text):
            text.append(glyph.text)
        else:
            raise UnsupportedFormula
        index += 1
    return "".join(text)


def rows_at_size(glyphs, size):
    rows = []
    for glyph in sorted((g for g in glyphs if g.size >= size * .9), key=lambda g: g.y):
        if not rows or glyph.y - rows[-1][0].y > 1.1:
            rows.append([])
        rows[-1].append(glyph)
    return rows


def cases(glyphs, bars, baseline, size, depth):
    braces = [g for g in glyphs if g.font.startswith("CMEX") and g.text in CASE_BRACE]
    if not braces:
        return glyphs, bars
    brace = min(braces, key=lambda g: g.x0)
    if any(abs(g.x0 - brace.x0) > 2 for g in braces):
        raise UnsupportedFormula
    members = [g for g in glyphs if g.x0 >= brace.x1 - 1 and g not in braces]
    rows = rows_at_size(members, size)
    if not 2 <= len(rows) <= 4 or any(after[0].y - before[0].y < size * .8
                                     for before, after in zip(rows, rows[1:])):
        raise UnsupportedFormula
    baselines = [row[0].y for row in rows]
    assigned = [[] for _ in rows]
    row_bars = [[] for _ in rows]
    inner = [bar for bar in bars if bar[0] >= brace.x1 - 1]
    for g in members:
        nearest = min(range(len(rows)), key=lambda index: abs(g.y - baselines[index]))
        if abs(g.y - baselines[nearest]) > size * .75:
            raise UnsupportedFormula
        assigned[nearest].append(g)
    for bar in inner:
        nearest = min(range(len(rows)), key=lambda index: abs(bar[2] - (baselines[index] - size * .25)))
        row_bars[nearest].append(bar)
    content = [linear(row, strokes, y, depth + 1)
               for row, strokes, y in zip(assigned, row_bars, baselines)]
    glyphs = [g for g in glyphs if g not in braces and g not in members]
    glyphs.append(replace(brace, x1=max(g.x1 for g in members), y=baseline, size=size, font="TeX",
                          text=r"\begin{cases}" + r" \\ ".join(content) + r"\end{cases}"))
    return glyphs, [bar for bar in bars if bar not in inner]


def integrals(glyphs, baseline, size):
    for integral in [g for g in glyphs if g.font.startswith("CMEX") and g.text in {"Z", "R"}]:
        following = min((g.x0 for g in glyphs if g.x0 > integral.x1 - .5 and g.size >= size * .88),
                        default=integral.x1 + size * 2.0)
        limits = [g for g in glyphs if integral.x0 - .5 <= g.x0 < following and
                  g.size < size * .85 and abs(g.y - baseline) > 1.4]
        lower = [g for g in limits if g.y > baseline]
        upper = [g for g in limits if g.y < baseline]
        if bool(lower) != bool(upper):
            raise UnsupportedFormula
        text = r"\int"
        if limits:
            text += "_{" + token_text(sorted(lower, key=lambda g: g.x0)) + "}"
            text += "^{" + token_text(sorted(upper, key=lambda g: g.x0)) + "}"
        glyphs = [g for g in glyphs if g not in limits and g != integral]
        glyphs.append(replace(integral, y=baseline, size=size, font="TeX", text=text + " "))
    return glyphs


def grouped(glyphs, bars, baseline, size, depth):
    work = sorted(glyphs, key=lambda glyph: glyph.x0)
    opens = []
    for glyph in work:
        if not glyph.font.startswith("CMEX"):
            continue
        code = ord(glyph.text) if len(glyph.text) == 1 else -1
        if code in LEFT_DELIMITERS:
            opens.append(glyph)
            continue
        if code not in RIGHT_DELIMITERS or not opens:
            raise UnsupportedFormula
        opening = opens.pop()
        if DELIMITER_PAIRS[ord(opening.text)] != code:
            raise UnsupportedFormula
        members = [g for g in work if opening.x0 < g.x0 < glyph.x0 and g not in (opening, glyph)]
        if not members:
            raise UnsupportedFormula
        bounded_bars = [bar for bar in bars if opening.x0 < bar[0] < bar[1] < glyph.x0 + 2]
        rows = rows_at_size(members, size)
        separated = len(rows) >= 2 and all(
            after[0].y - before[0].y >= size * .8 for before, after in zip(rows, rows[1:])
        )
        if separated and not bounded_bars and len(rows) >= 2:
            row_baselines = [row[0].y for row in rows]
            assigned = [[] for _ in rows]
            for g in members:
                nearest = min(range(len(rows)), key=lambda i: abs(g.y - row_baselines[i]))
                if abs(g.y - row_baselines[nearest]) > size * .75:
                    raise UnsupportedFormula
                assigned[nearest].append(g)
            if any(g.text in "=<>:" or g.font == "TeX" for row in assigned for g in row):
                raise UnsupportedFormula
            array = []
            column_count = None
            for row_glyphs, row_y in zip(assigned, row_baselines):
                row_glyphs = sorted(row_glyphs, key=lambda g: g.x0)
                cells = [[]]
                cell_right = None
                for atom in row_glyphs:
                    if cells[-1] and cell_right is not None and atom.x0 - cell_right > size * .68:
                        cells.append([])
                        cell_right = None
                    cells[-1].append(atom)
                    cell_right = atom.x1 if cell_right is None else max(cell_right, atom.x1)
                if column_count is not None and len(cells) != column_count:
                    raise UnsupportedFormula
                column_count = len(cells)
                array.append(" & ".join(linear(cell, [], row_y, depth + 1) for cell in cells))
            environment = {"(": "pmatrix", "[": "bmatrix", r"\{": "Bmatrix"}[LEFT_DELIMITERS[ord(opening.text)]]
            body = r"\begin{" + environment + "}" + r" \\ ".join(array) + r"\end{" + environment + "}"
        else:
            body = (r"\left" + LEFT_DELIMITERS[ord(opening.text)] +
                    linear(members, bounded_bars, baseline, depth + 1) +
                    r"\right" + RIGHT_DELIMITERS[code])
        bars = [bar for bar in bars if bar not in bounded_bars]
        work = [g for g in work if g not in members and g not in (opening, glyph)]
        work.append(replace(opening, x1=glyph.x1, y=baseline, size=size, font="TeX", text=body))
    if opens:
        raise UnsupportedFormula
    return work, bars


def radicals(glyphs, bars, size, depth):
    for root in sorted((g for g in glyphs if g.text == "√"), key=lambda g: g.x0, reverse=True):
        matching = [bar for bar in bars if abs(bar[0] - root.x1) < size * .4 and
                    abs(bar[2] - root.y) < 1.2]
        if len(matching) != 1:
            raise UnsupportedFormula
        a, b, y = matching[0]
        members = [g for g in glyphs if g != root and a - 1 <= (g.x0 + g.x1) / 2 <= b + .7
                   and y < g.middle < y + size * 1.75]
        if not members:
            raise UnsupportedFormula
        root_size = max(g.size for g in members)
        root_baseline = median(g.y for g in members if g.size >= root_size * .9)
        index_glyphs = [g for g in glyphs if g != root and g not in members and g.size < root_size * .78
                        and root.x0 - 1.5 <= g.x0 and g.x1 <= a + .5 and g.x1 > root.x0 + .5
                        and y - 1.0 <= g.y <= root_baseline - root_size * .2]
        inside = [bar for bar in bars if a <= bar[0] and bar[1] <= b and bar[2] > y]
        body = linear(members, inside, None, depth + 1)
        bars = [bar for bar in bars if bar not in inside and bar != matching[0]]
        glyphs = [g for g in glyphs if g != root and g not in members and g not in index_glyphs]
        prefix = r"\sqrt"
        if index_glyphs:
            prefix += "[" + token_text(sorted(index_glyphs, key=lambda g: g.x0)) + "]"
        glyphs.append(replace(root, x1=b, y=root_baseline, size=root_size,
                              middle=root_baseline - root_size * .3, font="TeX", text=prefix + "{" + body + "}"))
    return glyphs, bars


def linear(glyphs, bars, baseline=None, depth=0, same_size_scripts=False):
    if not glyphs or depth > 5:
        raise UnsupportedFormula
    if baseline is None:
        base_pool = [g for g in glyphs if not g.font.startswith("CMEX")]
        if not base_pool:
            raise UnsupportedFormula
        max_size = max(g.size for g in base_pool)
        weights = Counter()
        for glyph in base_pool:
            if glyph.size >= max_size * .88:
                weights[round(glyph.y, 1)] += glyph.size ** 2
        if not weights:
            raise UnsupportedFormula
        top_y, top_w = weights.most_common(1)[0]
        tied = [y for y, w in weights.items() if abs(w - top_w) < 1e-6]
        baseline = min(base_pool, key=lambda g: g.x0).y if (same_size_scripts and len(tied) > 1) else top_y
    on_base = [g.size for g in glyphs if abs(g.y - baseline) < 1]
    size = median(on_base) if on_base else max(g.size for g in glyphs)
    glyphs = [replace(g, text="√", font="CMSY") if g.font.startswith("CMEX") and g.text in RADICALS else g
              for g in glyphs]
    glyphs, bars = cases(glyphs, bars, baseline, size, depth)
    glyphs = integrals(glyphs, baseline, size)
    if any(g.font.startswith("CMEX") for g in glyphs):
        glyphs, bars = grouped(glyphs, bars, baseline, size, depth)
    glyphs, bars = radicals(glyphs, bars, size, depth)
    items = []
    used_bars = set()
    for a, b, y in sorted(bars, key=lambda bar: bar[1] - bar[0], reverse=True):
        if (a, b, y) in used_bars:
            continue
        if abs(y - (baseline - size * .25)) > 1.8:
            continue
        members = [g for g in glyphs if a - .6 <= (g.x0 + g.x1) / 2 <= b + .6 and abs(g.y - y) < size * 1.6]
        numerator = [g for g in members if g.y < y - .3]
        denominator = [g for g in members if g.middle > y + .4]
        if not numerator or not denominator or len(numerator) + len(denominator) != len(members):
            continue
        inner = [bar for bar in bars if bar != (a, b, y) and a - .3 <= bar[0] < bar[1] <= b + .3]
        upper = linear(numerator, [bar for bar in inner if bar[2] < y], depth=depth + 1)
        lower = linear(denominator, [bar for bar in inner if bar[2] > y], depth=depth + 1)
        used_bars.update([(a, b, y), *inner])
        glyphs = [g for g in glyphs if g not in members]
        items.append((a, "base", r"\frac{" + upper + "}{" + lower + "}"))
    if len(used_bars) != len(set(bars)):
        raise UnsupportedFormula
    thresh = min(1.15, max(0.45, size * 0.095))
    for glyph in glyphs:
        offset = glyph.y - baseline
        if abs(offset) <= thresh:
            role = "base"
        elif (glyph.size < size * .85 or (same_size_scripts and glyph.size <= 6.5)) and thresh < abs(offset) < size * .92:
            role = "sub" if offset > 0 else "sup"
        else:
            raise UnsupportedFormula
        items.append((glyph.x0, role, glyph))
    tokens = []
    run = []
    role = "base"

    def flush():
        if run:
            if role != "base" and len(run) > 1:
                max_run = max(g.size for g in run)
                run_ys = [g.y for g in run]
                if any(g.size < max_run * .85 for g in run) or (
                    max_run <= 6.5 and max(run_ys) - min(run_ys) > max(0.7, max_run * 0.14)
                ):
                    try:
                        content = linear(list(run), [], None, depth + 1, same_size_scripts=True)
                    except UnsupportedFormula:
                        content = token_text(run)
                else:
                    content = token_text(run)
            else:
                content = token_text(run)
            if role == "base":
                tokens.append(content)
            else:
                if not tokens or tokens[-1].endswith(("=", "+", "-")):
                    raise UnsupportedFormula
                tokens.append(("^" if role == "sup" else "_") + "{" + content + "}")
            run.clear()

    for _, kind, item in sorted(items, key=lambda entry: entry[0]):
        if kind != role or isinstance(item, str):
            flush()
        role = kind
        if isinstance(item, str):
            tokens.append(item)
        else:
            run.append(item)
    flush()
    result = "".join(tokens)
    if not result or result.count("(") != result.count(")") or result.count("[") != result.count("]"):
        raise UnsupportedFormula
    return result


def typeset(source, region, marker=None):
    glyphs, bars = source
    glyphs = [g for g in glyphs if region.y0 <= g.middle <= region.y1
              and region.x0 <= (g.x0 + g.x1) / 2 <= region.x1]
    if not glyphs or len(glyphs) > 115:
        return None
    baseline = None
    if marker is not None:
        label = [g for g in glyphs if g.x1 <= marker.x1 + .4 and
                 g.x0 >= marker.x0 - 1 and marker.y0 <= g.middle <= marker.y1]
        if not label:
            return None
        baseline = median(g.y for g in label)
        glyphs = [g for g in glyphs if g.x0 >= marker.x1 - .1 and g not in label]
    bars = [bar for bar in bars if region.x0 <= bar[0] < bar[1] <= region.x1
            and region.y0 <= bar[2] <= region.y1]
    base_max = max((g.size for g in glyphs if not g.font.startswith("CMEX")), default=0)
    has_script = baseline is not None and any(abs(g.y - baseline) > 1.15 and g.size < base_max * .88 for g in glyphs)
    has_greek = any(g.text in GREEK for g in glyphs)
    if not glyphs or not (bars or has_script or has_greek or any(
            g.text in "=<>−+′≤≥√∞" or g.font.startswith("CMEX") for g in glyphs)):
        return None
    try:
        result = linear(glyphs, bars, baseline)
    except UnsupportedFormula:
        return None
    if r"\text{" in result:
        words = re.findall(r"\\text\{\s*([^}]+?)\s*\}", result)
        if not (r"\begin{cases}" in result and all(w.lower() in {"if", "for", "otherwise", "when", "else", "and"} for w in words)):
            return None
    return result


INLINE_MATH_CHARS = frozenset("=<>≤≥≠±×·→∈∞∂√′″∪∩∅|")


def _inline_tex_piece(text, font):
    if "MSBM" in font:
        return "".join(rf"\mathbb{{{ch}}}" if ch in "RNCZQ" else SYMBOLS.get(ch, ch) for ch in text)
    if "CMR" in font or "CMBX" in font or "CMSS" in font:
        if re.fullmatch(r"[A-Za-z]+(?:/[A-Za-z]+)+", text):
            return rf"\mathrm{{{text}}}"
        out = []
        index = 0
        while index < len(text):
            if text[index].isascii() and text[index].isalpha():
                end = index + 1
                while end < len(text) and text[end].isascii() and text[end].isalpha():
                    end += 1
                word = text[index:end]
                if len(word) > 1:
                    out.append(("\\" + word + " ") if word in OPERATORS else rf"\mathrm{{{word}}}")
                else:
                    out.append(SYMBOLS.get(word, word))
                index = end
                continue
            ch = text[index]
            out.append(SYMBOLS.get(ch, ch))
            index += 1
        return "".join(out)
    return "".join(SYMBOLS.get(ch, ch) for ch in text)


def _format_cluster_tex(pieces, depth=0):
    out = []
    index = 0
    while index < len(pieces):
        _, _, _, _, script = pieces[index]
        if script:
            end = index + 1
            while end < len(pieces) and pieces[end][4] == script:
                end += 1
            sub_pieces = pieces[index:end]
            inner = ""
            if depth < 4 and len(sub_pieces) > 1:
                sub_max = max(p[2] for p in sub_pieces)
                if any(p[2] < sub_max * .85 for p in sub_pieces):
                    sub_pool = [p[3] for p in sub_pieces if p[2] >= sub_max * .88]
                    if sub_pool:
                        sub_base = median(sub_pool)
                        sub_thresh = min(1.0, max(0.45, sub_max * 0.095))
                        reclassified = [
                            (p[0], p[1], p[2], p[3],
                             ("sup" if p[3] - sub_base < 0 else "sub")
                             if (p[2] < sub_max * .85 and abs(p[3] - sub_base) > sub_thresh) else None)
                            for p in sub_pieces
                        ]
                        if any(p[4] for p in reclassified) and any(not p[4] for p in reclassified):
                            inner = _format_cluster_tex(reclassified, depth + 1).strip()
            if not inner:
                inner = "".join(_inline_tex_piece(p[0], p[1]) for p in sub_pieces).strip()
            if inner:
                out.append(("^" if script == "sup" else "_") + "{" + inner + "}")
            index = end
        else:
            out.append(_inline_tex_piece(pieces[index][0], pieces[index][1]))
            index += 1
    return "".join(out)


def format_inline_row(spans):
    """Convert a bar-free, CMEX-free row of PDF spans into prose with inline \\(...\\)."""
    if not spans:
        return ""
    valid_spans = [s for s in spans if s["text"]]
    if not valid_spans:
        return ""
    max_size = max(s["size"] for s in valid_spans)
    base_pool = [s["origin"][1] for s in valid_spans if s["size"] >= max_size * .88]
    base_y = median(base_pool) if base_pool else valid_spans[0]["origin"][1]

    clusters = []
    prev_x1 = None
    space_pending = True
    for span in valid_spans:
        text = span["text"]
        font = _norm_font(span["font"])
        size = span["size"]
        origin_y = span["origin"][1]
        x0 = span["bbox"][0]
        if prev_x1 is not None and x0 - prev_x1 > max(1.4, max_size * .14):
            space_pending = True
        diff = origin_y - base_y
        script = ("sup" if diff < 0 else "sub") if (size < max_size * .88 and abs(diff) > 1.25) else None
        for part in re.finditer(r"\s+|\S+", text):
            chunk = part.group(0)
            if chunk.isspace():
                space_pending = True
                continue
            if space_pending or not clusters:
                clusters.append([])
                space_pending = False
            clusters[-1].append((chunk, font, size, origin_y, script))
        prev_x1 = span["bbox"][2]

    if not clusters:
        return ""

    kinds = []
    for cluster in clusters:
        plain = "".join(p[0] for p in cluster)
        if re.fullmatch(r"\d+(?:st|nd|rd|th)[.,;:]?", plain, re.IGNORECASE) and any(p[4] == "sup" for p in cluster):
            kinds.append("PROSE")
            continue
        has_math = False
        for chunk, font, _, _, script in cluster:
            if script is not None or "MSBM" in font:
                has_math = True
                break
            if any(ch in GREEK or ch in INLINE_MATH_CHARS for ch in chunk):
                has_math = True
                break
            if "CMMI" in font and any(ch.isalpha() for ch in chunk):
                has_math = True
                break
            if "+" in chunk:
                has_math = True
                break
        if has_math:
            kinds.append("MATH")
        elif plain in OPERATORS and all("CM" in p[1] for p in cluster):
            kinds.append("OP")
        elif re.fullmatch(r"(?:[-−]?\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?[.,;:?!)\]]*|[-−+/(),\[\]]+)", plain):
            kinds.append("CONNECT")
        else:
            kinds.append("PROSE")

    output = []
    index = 0
    while index < len(clusters):
        if kinds[index] == "PROSE" or (kinds[index] in ("CONNECT", "OP") and "MATH" not in kinds[index:]):
            plain = "".join(p[0] for p in clusters[index])
            output.append(plain)
            index += 1
            continue
        if kinds[index] in ("CONNECT", "OP"):
            # Look ahead only across CONNECT/OP to see if a MATH token immediately follows.
            probe = index
            while probe < len(clusters) and kinds[probe] in ("CONNECT", "OP"):
                probe += 1
            if probe >= len(clusters) or kinds[probe] != "MATH":
                output.append("".join(p[0] for p in clusters[index]))
                index += 1
                continue
            plain_here = "".join(p[0] for p in clusters[index])
            if re.fullmatch(r"[-−]?\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?[.,;:]+", plain_here):
                # Number ending a list/clause shouldn't bind punctuation into following math.
                output.append(plain_here)
                index += 1
                continue
            if plain_here in (",", ";", ":"):
                output.append(plain_here)
                index += 1
                continue
        end = index
        has_real_math = False
        while end < len(clusters) and kinds[end] in ("MATH", "OP", "CONNECT"):
            if kinds[end] == "MATH":
                has_real_math = True
            end += 1
        if not has_real_math:
            output.append("".join(p[0] for p in clusters[index]))
            index += 1
            continue
        # Trim trailing pure CONNECT punctuation/bare numbers separated after comma.
        while end > index + 1 and kinds[end - 1] == "CONNECT":
            tail = "".join(p[0] for p in clusters[end - 1])
            if tail in (",", ";", ":", ")", "]", "("):
                break
            tail_core = tail.rstrip(".,;:?!)")
            if re.fullmatch(r"[-−]?\d+(?:\.\d+)?(?:/\d+(?:\.\d+)?)?", tail_core):
                prev_tail = "".join(p[0] for p in clusters[end - 2])
                if prev_tail.endswith(("=", "+", "-", "−", "<", ">", "(", ",", "/")):
                    break
            end -= 1
        group = [list(c) for c in clusters[index:end]]
        prefix = ""
        suffix = ""
        # Pop unmatched outer parentheses from math group back into prose.
        joined_plain = "".join(p[0] for c in group for p in c)
        while group and group[0][0][0].startswith("(") and joined_plain.count("(") > joined_plain.count(")"):
            first = group[0][0]
            group[0][0] = (first[0][1:], *first[1:])
            prefix += "("
            joined_plain = "".join(p[0] for c in group for p in c)
            if not group[0][0][0]:
                group[0].pop(0)
                if not group[0]:
                    group.pop(0)
        while group and group[-1][-1][0][-1:] in ".,;:?!)":
            ch = group[-1][-1][0][-1]
            joined_plain = "".join(p[0] for c in group for p in c)
            if ch == ")" and joined_plain.count(")") <= joined_plain.count("("):
                break
            if ch in ".,;:?!)" and not (ch == "." and len(group[-1][-1][0]) >= 2 and group[-1][-1][0][-2].isdigit() and ch == "."):
                # Only keep decimal dots inside numbers; sentence-ending dots belong outside.
                last = group[-1][-1]
                group[-1][-1] = (last[0][:-1], *last[1:])
                suffix = ch + suffix
                if not group[-1][-1][0]:
                    group[-1].pop()
                    if not group[-1]:
                        group.pop()
                continue
            break
        tex = " ".join(_format_cluster_tex(c) for c in group if c).strip()
        if tex and (len(tex) > 1 or prefix or suffix or not tex.isdigit()):
            rendered = f"{prefix}\\({tex}\\){suffix}"
        else:
            rendered = prefix + "".join(p[0] for c in group for p in c) + suffix
        if rendered:
            output.append(rendered)
        index = end

    # Join tokens without extra spaces before closing prose punctuation.
    result = ""
    for tok in output:
        if not result:
            result = tok
        elif tok in (".", ",", ";", ":", "?", "!", ")"):
            result += tok
        else:
            result += " " + tok
    return result
