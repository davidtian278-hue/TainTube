"""Download, normalize, and build Purdue CS 15900 exam manifests from Boilerexams."""
from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import time
import urllib.request
from pathlib import Path

import pymupdf as pdf
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

ARCHIVE = Path("assets/exams/cs15900")
RAW_CACHE = ARCHIVE / "raw"
COURSES_JSON = Path("assets/exams/courses.json")
API_BASE = "https://api.boilerexams.com/v3"
WEB_COURSE_URL = "https://boilerexams.com/courses/CS15900/exams"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; PersonalStudyArchive/1.0)"}

# Purdue CS 15900 curriculum progression mapped onto the 29 Boilerexams topics.
UNIT_DEFS = [
    (
        1,
        "C Fundamentals & Functions",
        [
            "Intro to Computers",
            "Data Types",
            "Operator Precedence",
            "Prefix-Postfix",
            "Modulus",
            "printf & scanf",
            "Chars",
            "Functions",
            "True-False E1",
        ],
    ),
    (
        2,
        "Selection, Loops & Logic",
        [
            "Logical Expressions",
            "Complement & Equivalent Logic",
            "Selection",
            "Selection by Calculation",
            "Switch",
            "Loops",
            "Nested Loops",
            "rand-srand",
            "True-False E2",
        ],
    ),
    (
        3,
        "Arrays, Pointers & Algorithms",
        [
            "Arrays",
            "Multidimensional Arrays",
            "Searching",
            "Sorting",
            "Pointers",
            "malloc",
            "Strings",
            "Recursion",
            "Files",
            "Buggy Code",
            "True-False EF",
        ],
    ),
]

TOPIC_META: dict[str, tuple[int, str]] = {}
for _unit_num, _, _topics in UNIT_DEFS:
    for _topic in _topics:
        _slug = re.sub(r"[^a-z0-9]+", "-", _topic.lower()).strip("-")
        TOPIC_META[_topic] = (_unit_num, _slug)

ASCII_CTRL = [
    "NUL", "SOH", "STX", "ETX", "EOT", "ENQ", "ACK", "BEL",
    "BS", "HT", "LF", "VT", "FF", "CR", "SO", "SI",
    "DLE", "DC1", "DC2", "DC3", "DC4", "NAK", "SYN", "ETB",
    "CAN", "EM", "SUB", "ESC", "FS", "GS", "RS", "US",
]

C_PRECEDENCE = [
    ("1", "()  []  ->  .", "Function call, array subscript, member access", "Left-to-right"),
    ("2", "++  --  +  -  !  ~  (type)  *  &  sizeof", "Unary prefix/postfix inc/dec, cast, dereference, address", "Right-to-left"),
    ("3", "*  /  %", "Multiplication, division, modulus", "Left-to-right"),
    ("4", "+  -", "Addition, subtraction", "Left-to-right"),
    ("5", "<<  >>", "Bitwise left shift, right shift", "Left-to-right"),
    ("6", "<  <=  >  >=", "Relational comparisons", "Left-to-right"),
    ("7", "==  !=", "Equality comparisons", "Left-to-right"),
    ("8", "&", "Bitwise AND", "Left-to-right"),
    ("9", "^", "Bitwise XOR", "Left-to-right"),
    ("10", "|", "Bitwise OR", "Left-to-right"),
    ("11", "&&", "Logical AND (short-circuit)", "Left-to-right"),
    ("12", "||", "Logical OR (short-circuit)", "Left-to-right"),
    ("13", "?:", "Conditional (ternary) operator", "Right-to-left"),
    ("14", "=  +=  -=  *=  /=  %=", "Assignment and compound assignment", "Right-to-left"),
    ("15", ",", "Comma operator", "Left-to-right"),
]


def fetch_json(url: str, cache_path: Path, refresh: bool = False) -> dict | list:
    """Fetch JSON from Boilerexams API with local file caching."""
    if cache_path.exists() and not refresh:
        return json.loads(cache_path.read_text(encoding="utf-8"))
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as resp:
        raw = resp.read().decode("utf-8")
    data = json.loads(raw)
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    time.sleep(0.1)
    return data


def ascii_label(code: int) -> str:
    """Return display glyph/abbreviation for ASCII code 0..127."""
    if code < 32:
        return ASCII_CTRL[code]
    if code == 32:
        return "SP"
    if code == 127:
        return "DEL"
    return chr(code)


def build_reference_sheet() -> None:
    """Generate selectable-text PDF and WebP preview for ASCII + C operator precedence."""
    pdf_path = ARCHIVE / "reference-sheet.pdf"
    webp_path = ARCHIVE / "reference-sheet.webp"
    ARCHIVE.mkdir(parents=True, exist_ok=True)

    width, height = letter
    c = canvas.Canvas(str(pdf_path), pagesize=letter)
    c.setTitle("CS 15900 Reference Sheet - ASCII Chart & C Operator Precedence")

    margin = 36
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 13.5)
    c.drawString(margin, height - 36, "CS 15900 Quick Reference: ASCII Table (0-127) & C Operator Precedence")
    c.setFont("Helvetica", 8.5)
    c.setFillColor(colors.HexColor("#444444"))
    c.drawString(margin, height - 49, "7-bit ASCII Decimal/Hex codes and ANSI C operator precedence (1 = highest, 15 = lowest)")

    # Section 1: ASCII Table in 4 side-by-side columns (32 entries each)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(margin, height - 70, "ASCII Character Table (Decimal 0 - 127)")

    table_top = height - 84
    col_gap = 12
    usable_w = width - 2 * margin
    col_w = (usable_w - 3 * col_gap) / 4
    row_h = 10.6

    for block in range(4):
        x0 = margin + block * (col_w + col_gap)
        c.setFillColor(colors.HexColor("#f2f2f2"))
        c.rect(x0, table_top - row_h, col_w, row_h, fill=1, stroke=0)
        c.setStrokeColor(colors.HexColor("#cccccc"))
        c.setLineWidth(0.5)
        c.rect(x0, table_top - 33 * row_h, col_w, 33 * row_h, fill=0, stroke=1)
        c.setFillColor(colors.black)
        c.setFont("Helvetica-Bold", 7.3)
        c.drawString(x0 + 5, table_top - 8.2, "Dec")
        c.drawString(x0 + 28, table_top - 8.2, "Hex")
        c.drawString(x0 + 56, table_top - 8.2, "Char")
        c.line(x0, table_top - row_h, x0 + col_w, table_top - row_h)

        for i in range(32):
            code = block * 32 + i
            y = table_top - (i + 1) * row_h
            if i % 2 == 1:
                c.setFillColor(colors.HexColor("#fafafa"))
                c.rect(x0 + 0.3, y - row_h, col_w - 0.6, row_h, fill=1, stroke=0)
            c.setFillColor(colors.black)
            c.setFont("Courier", 7.4)
            c.drawRightString(x0 + 21, y - 8.2, str(code))
            c.drawString(x0 + 28, y - 8.2, f"{code:02X}")
            c.setFont("Courier-Bold" if 32 <= code <= 126 else "Helvetica", 7.4)
            c.drawString(x0 + 56, y - 8.2, ascii_label(code))

    # Section 2: C Operator Precedence & Associativity
    prec_title_y = table_top - 33 * row_h - 22
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(margin, prec_title_y, "C Operator Precedence & Associativity (Highest to Lowest)")

    prec_top = prec_title_y - 12
    p_row_h = 15.2
    widths = [28, 198, 232, usable_w - 28 - 198 - 232]
    headers = ["Prec", "Operators", "Description", "Associativity"]

    c.setFillColor(colors.HexColor("#f2f2f2"))
    c.rect(margin, prec_top - p_row_h, usable_w, p_row_h, fill=1, stroke=0)
    c.setStrokeColor(colors.HexColor("#cccccc"))
    c.rect(margin, prec_top - (len(C_PRECEDENCE) + 1) * p_row_h, usable_w, (len(C_PRECEDENCE) + 1) * p_row_h, fill=0, stroke=1)

    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 7.8)
    cx = margin
    for title, w in zip(headers, widths):
        c.drawString(cx + 5, prec_top - 10.8, title)
        cx += w
    c.line(margin, prec_top - p_row_h, margin + usable_w, prec_top - p_row_h)

    for idx, (prec, ops, desc, assoc) in enumerate(C_PRECEDENCE):
        y = prec_top - (idx + 1) * p_row_h
        if idx % 2 == 1:
            c.setFillColor(colors.HexColor("#fafafa"))
            c.rect(margin + 0.3, y - p_row_h, usable_w - 0.6, p_row_h, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#dddddd"))
        c.line(margin, y - p_row_h, margin + usable_w, y - p_row_h)
        c.setFillColor(colors.black)
        cx = margin
        c.setFont("Helvetica-Bold", 7.5)
        c.drawString(cx + 7, y - 10.8, prec)
        cx += widths[0]
        c.setFont("Courier-Bold", 7.2 if len(ops) > 32 else 7.7)
        c.drawString(cx + 4, y - 10.8, ops)
        cx += widths[1]
        c.setFont("Helvetica", 7.5)
        c.drawString(cx + 4, y - 10.8, desc)
        cx += widths[2]
        c.setFont("Helvetica", 7.5)
        c.drawString(cx + 4, y - 10.8, assoc)

    c.save()

    doc = pdf.open(str(pdf_path))
    page = doc[0]
    pix = page.get_pixmap(matrix=pdf.Matrix(980 / page.rect.width, 980 / page.rect.width), alpha=False)
    from PIL import Image

    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
    img.save(str(webp_path), "WEBP", quality=92)
    doc.close()


def unescape_texttt(inner: str) -> str:
    """Convert LaTeX \\texttt{...} contents from Boilerexams into exact literal text."""
    text = inner
    text = text.replace("<br>", "\n").replace("</br>", "\n").replace("<br/>", "\n")
    text = text.replace(r"\char`\^", "^").replace(r"\char'^", "^")
    # Preserve escaped characters; order matters so double-backslash does not eat spaces unexpectedly.
    text = text.replace("\\\\", "")
    text = text.replace(r"\ ", " ")
    text = text.replace(r"\#", "#").replace(r"\%", "%").replace(r"\_", "_")
    text = text.replace(r"\&", "&").replace(r"\$", "$").replace(r"\{", "{").replace(r"\}", "}")
    return text


def extract_braced(text: str, start_brace: int) -> tuple[str, int]:
    """Read balanced {...} content starting at index of '{'."""
    depth = 0
    out: list[str] = []
    i = start_brace
    while i < len(text):
        ch = text[i]
        if ch == "\\" and i + 1 < len(text) and text[i + 1] in "{}":
            out.append(text[i : i + 2])
            i += 2
            continue
        if ch == "{":
            depth += 1
            if depth > 1:
                out.append(ch)
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return "".join(out), i + 1
            out.append(ch)
        else:
            out.append(ch)
        i += 1
    return "".join(out), i


def looks_like_c_code(code_text: str) -> bool:
    """Heuristically distinguish C source/expressions from terminal printf outputs and numeric arrays."""
    s = code_text.strip()
    if not s:
        return False
    if "-=-" in s or "=-=" in s:
        return False
    if re.match(r"^(?:Result|Sum|Total|Difference|Diameter|Circumference|Area|Volume|Grade|Sign|Longitude|Latitude|Pass\s*\d+|Original|Index\s*\d+|sort\s+<)", s, re.I):
        return False
    if re.fullmatch(r"[\s{}\d.,+-]+", s):
        return False
    return bool(
        re.search(
            r"#(?:include|define)\b|\b(?:int|double|float|char|void|long|short|unsigned|return|printf|scanf|if|else|for|while|switch|sizeof|struct|malloc|calloc|free|pow|sqrt|strlen|strcmp)\b|;|&&|\|\||!=|==|<=|>=|\+=|-=|->|[a-zA-Z_]\w*\s*\(",
            s,
        )
    )


def make_code_block(code_text: str, force_c: bool = False, allow_gutter: bool = False) -> dict:
    """Build a structured code block with optional C syntax highlighting and gutter flags."""
    block: dict = {"code": code_text}
    if force_c or looks_like_c_code(code_text):
        block["lang"] = "c"
        if force_c or (allow_gutter and "\n" in code_text):
            block["gutter"] = True
    return block


def preprocess_raw_text(raw: str, is_choice: bool = False) -> list[dict | str]:
    """Convert Boilerexams HTML/LaTeX markup into clean TainTube blocks."""
    if not raw or not raw.strip():
        return []

    text = raw.replace("\r\n", "\n")
    text = re.sub(r"</?br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<ul[^>]*>\s*", "\n", text, flags=re.I)
    text = re.sub(r"\s*</ul>", "\n", text, flags=re.I)
    text = re.sub(r"<li[^>]*>", "\n• ", text, flags=re.I)
    text = re.sub(r"</li>", "", text, flags=re.I)
    # Strip anchor tags while preserving readable label (#4 - #6, etc.)
    text = re.sub(r"<a\b[^>]*>(.*?)</a>", r"\1", text, flags=re.I | re.S)
    # Strip stray/broken <font ...> wrappers; Courier New fonts carry exact code if multiline/spaced.
    text = re.sub(r'<font\b[^>]*Courier New[^>]*>(.*?)</font>', r"<code>\1</code>", text, flags=re.I | re.S)
    text = re.sub(r"<font\b[^>]*>", "", text, flags=re.I)
    text = re.sub(r"<font\b(?=\s|$)", "", text, flags=re.I)
    text = re.sub(r"</font>", "", text, flags=re.I)
    text = re.sub(r"</?(?:big|i)\b[^>]*>", "", text, flags=re.I)
    # Handle opening <pre><code> and closing </code></pre> or typo <code><pre> cleanly.
    text = re.sub(r"<pre>\s*<code>", "<precode>", text, flags=re.I)
    text = re.sub(r"(?:<code>|</code>)\s*(?:<pre>|</pre>)", "</precode>", text, flags=re.I)
    text = text.replace("<pre>", "<precode>").replace("</pre>", "</precode>")

    # Unescape HTML entities AFTER preserving &nbsp; inside code spans cleanly.
    def decode_nbsp_in_code(m: re.Match[str]) -> str:
        inner = m.group(2).replace("&nbsp;", " ")
        return f"<{m.group(1)}>{html_lib.unescape(inner)}</{m.group(1)}>"

    text = re.sub(r"<(precode|code)>(.*?)</\1>", decode_nbsp_in_code, text, flags=re.I | re.S)

    # Check whether an entire choice/segment is a pure verbatim/output code block:
    # Case 1: \verb|...|
    stripped = text.strip()
    m_verb = re.fullmatch(r"\\verb\|([^|]+)\|", stripped)
    if m_verb:
        return [make_code_block(html_lib.unescape(m_verb.group(1).replace("&nbsp;", " ")), allow_gutter=not is_choice)]

    # Case 2: Whole text consists solely of $\texttt{...}$ or \texttt{...} lines
    texttt_check = stripped
    # Detect lines of $\texttt{...}$ / \texttt{...} separated by newlines
    def try_pure_texttt(s: str) -> str | None:
        lines = [ln.strip() for ln in s.splitlines() if ln.strip()]
        if not lines:
            return None
        decoded_lines: list[str] = []
        for ln in lines:
            if ln.startswith("$") and ln.endswith("$") and len(ln) >= 2:
                ln = ln[1:-1].strip()
            if not ln.startswith(r"\texttt{"):
                return None
            inner, end_pos = extract_braced(ln, len(r"\texttt"))
            if end_pos != len(ln):
                return None
            decoded_lines.append(unescape_texttt(inner))
        return "\n".join(decoded_lines)

    pure_texttt = try_pure_texttt(stripped)
    if pure_texttt is not None:
        return [make_code_block(pure_texttt, allow_gutter=not is_choice)]

    # Case 3: Whole text is a single <code>...</code> or <precode>...</precode> block
    m_code_only = re.fullmatch(r"<(precode|code)>(.*?)</\1>", stripped, flags=re.S)
    if m_code_only:
        code_txt = html_lib.unescape(m_code_only.group(2).replace("&nbsp;", " ")).strip("\n")
        return [make_code_block(code_txt, allow_gutter=not is_choice)]

    # Case 4: Trailing multi-line/spaced $\texttt{...}$ block inside a prompt (e.g., Fall-2021-1 Q1)
    # Replace $\texttt{...}$ and bare \texttt{...} segments with <code|precode> tokens so we handle uniformly.
    def replace_texttt_tokens(s: str) -> str:
        out: list[str] = []
        i = 0
        while i < len(s):
            if s.startswith(r"$\texttt{", i):
                inner, end_pos = extract_braced(s, i + len(r"$\texttt"))
                if end_pos < len(s) and s[end_pos] == "$":
                    out.append("<code>" + unescape_texttt(inner) + "</code>")
                    i = end_pos + 1
                    continue
            if s.startswith(r"\texttt{", i):
                inner, end_pos = extract_braced(s, i + len(r"\texttt"))
                out.append("<code>" + unescape_texttt(inner) + "</code>")
                i = end_pos
                continue
            out.append(s[i])
            i += 1
        return "".join(out)

    text = replace_texttt_tokens(text)

    # Collapse consecutive standalone <code> lines separated only by \n into one multi-line <precode> block.
    lines = text.split("\n")
    grouped: list[str] = []
    i = 0
    while i < len(lines):
        ln = lines[i]
        m_pre = re.fullmatch(r"\s*<precode>(.*?)</precode>\s*", ln)
        m_line_code = re.fullmatch(r"\s*<code>(.*?)</code>\s*", ln)
        if m_pre:
            grouped.append("<precode>" + m_pre.group(1) + "</precode>")
            i += 1
        elif m_line_code:
            run = [m_line_code.group(1)]
            j = i + 1
            while j < len(lines):
                m_next = re.fullmatch(r"\s*<code>(.*?)</code>\s*", lines[j])
                if m_next:
                    run.append(m_next.group(1))
                    j += 1
                else:
                    break
            code_body = "\n".join(run)
            # Standalone code line becomes a code block whenever multi-line, spaced alignment,
            # or surrounded by blank lines / at end of prompt.
            prev_blank = i == 0 or not lines[i - 1].strip()
            next_blank = j >= len(lines) or not lines[j].strip()
            if len(run) > 1 or "\n" in code_body or "  " in code_body or (prev_blank and next_blank):
                grouped.append("<precode>" + code_body.strip("\n") + "</precode>")
            else:
                grouped.append(ln)
            i = j
        else:
            grouped.append(ln)
            i += 1

    text = "\n".join(grouped)
    # Handle any remaining multi-line <precode>...</precode> spanning newlines.
    parts = re.split(r"(<precode>.*?</precode>)", text, flags=re.S)
    blocks: list[dict | str] = []

    for part in parts:
        if not part:
            continue
        m_blk = re.fullmatch(r"<precode>(.*?)</precode>", part, flags=re.S)
        if m_blk:
            code_val = html_lib.unescape(m_blk.group(1).replace("&nbsp;", " ")).strip("\n")
            if code_val:
                blocks.append(make_code_block(code_val, allow_gutter=not is_choice))
            continue

        # Convert \textbf{...} and <b>...</b> and inline <code>...</code> inside prose paragraphs.
        chunk = re.sub(r"\\textbf\{([^{}]*)\}", r"<b>\1</b>", part)
        # Merge adjacent inline runs line-by-line / paragraph-by-paragraph (preserving blank-line splits).
        paragraphs = re.split(r"\n{2,}", chunk.strip())
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            # If paragraph contains bullet lines (`• ...`), render each bullet as its own paragraph block
            if "\n• " in para or para.startswith("• "):
                sublines = [ln.strip() for ln in para.splitlines() if ln.strip()]
            else:
                # Normalize internal single newlines inside prose to spaces except before Expressions etc.
                if "Option A" in para or "Expression " in para:
                    sublines = [ln.strip() for ln in para.splitlines() if ln.strip()]
                else:
                    sublines = [re.sub(r"\s*\n\s*", " ", para)]

            for sub in sublines:
                inline_items = parse_inline_runs(sub)
                if not inline_items:
                    continue
                if len(inline_items) == 1 and isinstance(inline_items[0], str):
                    blocks.append(inline_items[0])
                elif is_choice and all(isinstance(x, dict) and "code" in x for x in inline_items) and len(inline_items) == 1:
                    blocks.append(make_code_block(inline_items[0]["code"]))
                else:
                    blocks.append({"inline": inline_items})

    return blocks


def parse_inline_runs(text: str) -> list[dict | str]:
    """Tokenize <b>...</b> and <code>...</code> inside one paragraph into inline runs."""
    tokens = re.split(r"(<b>.*?</b>|<code>.*?</code>)", text, flags=re.I | re.S)
    runs: list[dict | str] = []
    for tok in tokens:
        if not tok:
            continue
        m_b = re.fullmatch(r"<b>(.*?)</b>", tok, flags=re.I | re.S)
        m_c = re.fullmatch(r"<code>(.*?)</code>", tok, flags=re.I | re.S)
        if m_b:
            inner = html_lib.unescape(m_b.group(1).replace("&nbsp;", " "))
            # Strip nested tags if any inside bold
            inner = re.sub(r"</?(?:code|b|i)\b[^>]*>", "", inner, flags=re.I)
            if inner:
                runs.append({"bold": inner})
        elif m_c:
            inner = html_lib.unescape(m_c.group(1).replace("&nbsp;", " "))
            inner = re.sub(r"</?(?:code|b|i)\b[^>]*>", "", inner, flags=re.I)
            if inner:
                runs.append({"code": inner})
        else:
            clean = html_lib.unescape(tok.replace("&nbsp;", " "))
            clean = re.sub(r"</?(?:code|b|i)\b[^>]*>", "", clean, flags=re.I)
            if clean:
                if runs and isinstance(runs[-1], str):
                    runs[-1] += clean
                else:
                    runs.append(clean)
    return runs


def format_timestamp(seconds: int) -> str:
    """Format seconds as M:SS."""
    mins, secs = divmod(max(0, int(seconds)), 60)
    return f"{mins}:{secs:02d}"


def build_explanation(item: dict, parent: dict | None = None) -> dict | str | None:
    """Extract written explanation blocks and/or timestamped YouTube solution link."""
    own = item.get("explanation") or {}
    par = (parent or {}).get("explanation") or {}
    body_raw = own.get("body") or par.get("body")
    video = own.get("video") or par.get("video")
    if not video:
        for res in own.get("resources") or par.get("resources") or []:
            if res.get("type") == "VIDEO" and (res.get("data") or {}).get("url"):
                video = {"url": res["data"]["url"]}
                break

    blocks = preprocess_raw_text(body_raw) if body_raw else []
    video_url = None
    video_label = None
    if isinstance(video, dict):
        vid = video.get("id")
        if vid:
            start = int(video.get("start") or 0)
            end = int(video.get("end") or 0)
            video_url = f"https://youtu.be/{vid}?t={start}"
            if end > start:
                video_label = f"Video walkthrough ({format_timestamp(start)}–{format_timestamp(end)})"
            else:
                video_label = f"Video walkthrough (starts {format_timestamp(start)})"
        elif video.get("url"):
            video_url = video["url"]
            video_label = "Video walkthrough"

    if not blocks and not video_url:
        return None
    if blocks and not video_url and len(blocks) == 1 and isinstance(blocks[0], str):
        return blocks[0]
    out: dict = {}
    if blocks:
        out["blocks"] = blocks
    if video_url:
        out["videoUrl"] = video_url
        out["videoLabel"] = video_label
    return out


def infer_answer_letter(item: dict) -> tuple[str | None, int | None]:
    """Identify correct choice index using submissionsCorrect nearest choice count."""
    choices = item.get("answer_choices") or (item.get("data") or {}).get("answerChoices") or []
    if not choices:
        return None, None
    sub_correct = (item.get("stats") or {}).get("submissionsCorrect")
    if sub_correct is None:
        return None, None
    ordered = sorted(choices, key=lambda c: c["index"])
    best = min(
        enumerate(ordered),
        key=lambda pair: abs(((pair[1].get("stats") or {}).get("count") or 0) - sub_correct),
    )
    pos, chosen = best
    letter = chr(ord("A") + pos)
    return letter, ((chosen.get("stats") or {}).get("count") or 0) - sub_correct


def extract_code_blocks(obj: dict) -> list[dict]:
    """Return {"code": ...} dicts for CODE resources attached to a question or choice."""
    blocks = []
    for res in obj.get("resources") or []:
        if res.get("type") == "CODE":
            content = (res.get("data") or {}).get("content")
            if content:
                blocks.append(make_code_block(content.replace("\r\n", "\n").rstrip("\n"), force_c=True, allow_gutter=True))
    return blocks


def make_exam_id(season: str, year: int, num: int) -> tuple[str, str, str]:
    """Return (internal exam id, display label, exam type) consistent with exam-reader sorting."""
    sem_code = {"SPRING": "s", "FALL": "f", "SUMMER": "u"}[season.upper()]
    term = season.capitalize()
    if num == 0:
        return f"cs15900f-{sem_code}{year}", f"{term} {year} · Final", "Final"
    return f"cs15900e{num}-{sem_code}{year}", f"{term} {year} · Exam {num}", f"Exam {num}"


def update_courses_json(exam_count: int, problem_count: int) -> None:
    """Register or update CS15900 in assets/exams/courses.json."""
    courses = json.loads(COURSES_JSON.read_text(encoding="utf-8"))
    entry = {
        "course": "CS15900",
        "title": "C Programming",
        "readerTitle": "C Programming",
        "slug": "cs-159",
        "readerManifest": "assets/exams/cs15900/reader.json",
        "studyManifest": "assets/exams/cs15900/study-topics.json",
        "explanationsManifest": "assets/exams/cs15900/exam-explanations.json",
        "referenceSheet": {
            "title": "ASCII Chart & C operator precedence",
            "pdf": "assets/exams/cs15900/reference-sheet.pdf",
            "preview": "assets/exams/cs15900/reference-sheet.webp",
            "alt": "ASCII character table (0 to 127) and C operator precedence and associativity reference sheet. The PDF contains selectable text.",
        },
        "examCount": exam_count,
        "problemCount": problem_count,
        "examsManifest": "assets/exams/cs15900/exams.json",
        "problemsManifest": "assets/exams/cs15900/problems.json",
        "sourceUrl": WEB_COURSE_URL,
        "sourceName": "Boilerexams",
    }
    idx = next((i for i, item in enumerate(courses) if item.get("course") == "CS15900"), None)
    if idx is None:
        courses.append(entry)
    else:
        courses[idx] = entry
    COURSES_JSON.write_text(json.dumps(courses, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true", help="Re-fetch API payloads even if cached")
    args = parser.parse_args()

    build_reference_sheet()
    exams_index = fetch_json(f"{API_BASE}/courses/CS15900/exams", RAW_CACHE / "exams_index.json", args.refresh)
    fetch_json(f"{API_BASE}/courses/CS15900/topics/overview", RAW_CACHE / "topics_overview.json", args.refresh)

    exams_out = []
    problems_out = []
    reader_out = []
    explanations_out = {}
    topic_buckets: dict[int, dict[str, dict]] = {u: {} for u, _, _ in UNIT_DEFS}

    for ex_stub in exams_index:
        season = ex_stub["season"]
        year = int(ex_stub["year"])
        num = int(ex_stub["number"])
        api_slug = f"{season.capitalize()}-{year}-{'Final' if num == 0 else num}"
        ex_data = fetch_json(f"{API_BASE}/courses/CS15900/exams/{api_slug}", RAW_CACHE / f"exam_{api_slug}.json", args.refresh)

        eid, label, etype = make_exam_id(season, year, num)
        exam_web_url = f"{WEB_COURSE_URL}/{api_slug}"

        questions_out = []
        answer_key = {}
        seq_n = 0

        for qu in sorted(ex_data["questions"], key=lambda q: q["number"]):
            qnum = qu["number"]
            q_url = f"{exam_web_url}/{qu['id']}"
            parent_code = extract_code_blocks(qu)
            parent_body_blocks = preprocess_raw_text((qu.get("data") or {}).get("body") or "")
            parent_topics = [t["name"] for t in (qu.get("topics") or [])]

            if qu.get("type") == "PARENT":
                children = sorted(qu.get("children") or [], key=lambda ch: ch["number"])
                multi = len(children) > 1
                for part_idx, child in enumerate(children, 1):
                    seq_n += 1
                    q_label = f"{qnum}.{part_idx}" if multi else str(qnum)
                    prompt_blocks: list[dict | str] = []
                    prompt_blocks.extend(parent_code)
                    prompt_blocks.extend(parent_body_blocks)
                    prompt_blocks.extend(extract_code_blocks(child))
                    if multi:
                        part_tag = f"Part {part_idx} of {len(children)}:"
                        child_blocks = preprocess_raw_text((child.get("data") or {}).get("body") or "")
                        if child_blocks and isinstance(child_blocks[0], str):
                            child_blocks[0] = f"{part_tag} {child_blocks[0]}"
                        else:
                            prompt_blocks.append(part_tag)
                        prompt_blocks.extend(child_blocks)
                    else:
                        prompt_blocks.extend(preprocess_raw_text((child.get("data") or {}).get("body") or ""))

                    choices_raw = sorted(
                        child.get("answer_choices") or (child.get("data") or {}).get("answerChoices") or [],
                        key=lambda c: c["index"],
                    )
                    choices_out = []
                    for c_pos, ch in enumerate(choices_raw):
                        c_blocks = preprocess_raw_text(ch.get("body") or "", is_choice=True)
                        c_blocks.extend(extract_code_blocks(ch))
                        choices_out.append({"label": chr(ord("A") + c_pos), "blocks": c_blocks})

                    ans_letter, _ = infer_answer_letter(child)
                    if ans_letter:
                        answer_key[str(seq_n)] = ans_letter

                    expl = build_explanation(child, qu)
                    if expl:
                        explanations_out[f"{eid}-{seq_n}"] = expl

                    topics = [t["name"] for t in (child.get("topics") or [])] or parent_topics
                    for tname in topics:
                        if tname in TOPIC_META:
                            u_num, tid = TOPIC_META[tname]
                            bucket = topic_buckets[u_num].setdefault(tid, {"id": tid, "title": tname, "questions": []})
                            bucket["questions"].append([eid, seq_n])

                    q_entry = {
                        "n": seq_n,
                        "label": q_label,
                        "sourceUrl": q_url,
                        "prompt": prompt_blocks,
                        "choices": choices_out,
                    }
                    questions_out.append(q_entry)
                    problems_out.append({
                        "id": f"{eid}-p{seq_n:02d}",
                        "examId": eid,
                        "examLabel": f"{season.capitalize()} {year}, {etype}",
                        "term": season.capitalize(),
                        "year": year,
                        "examType": etype,
                        "problemNumber": seq_n,
                        "label": q_label,
                        "topics": topics,
                        "questionType": "multiple-choice",
                        "correctAnswer": ans_letter,
                        "sourceUrl": q_url,
                    })
            else:
                seq_n += 1
                q_label = str(qnum)
                prompt_blocks = []
                prompt_blocks.extend(parent_code)
                prompt_blocks.extend(parent_body_blocks)

                choices_raw = sorted(
                    qu.get("answer_choices") or (qu.get("data") or {}).get("answerChoices") or [],
                    key=lambda c: c["index"],
                )
                choices_out = []
                for c_pos, ch in enumerate(choices_raw):
                    c_blocks = preprocess_raw_text(ch.get("body") or "", is_choice=True)
                    c_blocks.extend(extract_code_blocks(ch))
                    choices_out.append({"label": chr(ord("A") + c_pos), "blocks": c_blocks})

                ans_letter, _ = infer_answer_letter(qu)
                if ans_letter:
                    answer_key[str(seq_n)] = ans_letter

                expl = build_explanation(qu)
                if expl:
                    explanations_out[f"{eid}-{seq_n}"] = expl

                for tname in parent_topics:
                    if tname in TOPIC_META:
                        u_num, tid = TOPIC_META[tname]
                        bucket = topic_buckets[u_num].setdefault(tid, {"id": tid, "title": tname, "questions": []})
                        bucket["questions"].append([eid, seq_n])

                q_entry = {
                    "n": seq_n,
                    "label": q_label if any("." in str(x.get("label", "")) for x in questions_out) else None,
                    "sourceUrl": q_url,
                    "prompt": prompt_blocks,
                    "choices": choices_out,
                }
                # Always keep label when original numbering shifts from 1..N (due to multi-part splits)
                if seq_n != qnum or any(x.get("label") for x in questions_out):
                    q_entry["label"] = q_label
                else:
                    q_entry.pop("label", None)

                questions_out.append(q_entry)
                problems_out.append({
                    "id": f"{eid}-p{seq_n:02d}",
                    "examId": eid,
                    "examLabel": f"{season.capitalize()} {year}, {etype}",
                    "term": season.capitalize(),
                    "year": year,
                    "examType": etype,
                    "problemNumber": seq_n,
                    "label": q_label,
                    "topics": parent_topics,
                    "questionType": "multiple-choice",
                    "correctAnswer": ans_letter,
                    "sourceUrl": q_url,
                })

        # Normalize: if any question in this exam has a label, ensure all questions have a clean label.
        if any(q.get("label") for q in questions_out):
            for idx_q, q in enumerate(questions_out):
                if not q.get("label"):
                    # Preserve preceding integer progression if needed; re-derive from source questions is already handled
                    q["label"] = str(q["n"])

        exams_out.append({
            "id": eid,
            "course": "CS15900",
            "label": f"{season.capitalize()} {year}, {etype}",
            "term": season.capitalize(),
            "year": year,
            "examType": etype,
            "sourceUrl": exam_web_url,
            "hasPdf": False,
            "problemCount": len(questions_out),
        })
        reader_out.append({
            "id": eid,
            "label": label,
            "type": etype,
            "pdf": None,
            "sourceUrl": exam_web_url,
            "pages": [],
            "questions": questions_out,
            "answerKey": answer_key,
            "answerKeyProvenance": {"kind": "boilerexams"},
        })
        print(f"{eid}: questions={len(questions_out)} keys={len(answer_key)}")

    # Order topics within each unit to match UNIT_DEFS
    study_units = []
    for u_num, u_title, t_order in UNIT_DEFS:
        ordered_topics = []
        for tname in t_order:
            _, tid = TOPIC_META[tname]
            if tid in topic_buckets[u_num]:
                ordered_topics.append(topic_buckets[u_num][tid])
        if ordered_topics:
            study_units.append({"n": u_num, "title": u_title, "topics": ordered_topics})

    (ARCHIVE / "exams.json").write_text(json.dumps(exams_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "problems.json").write_text(json.dumps(problems_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "reader.json").write_text(json.dumps(reader_out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ARCHIVE / "exam-explanations.json").write_text(json.dumps(explanations_out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ARCHIVE / "study-topics.json").write_text(json.dumps(study_units, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "README.md").write_text(
        f"# CS 15900 Past Exam Archive (Purdue University)\n\n"
        f"Question-by-question archive of **{len(exams_out)}** Purdue CS 15900 (*C Programming*) past exams "
        f"(**{len(problems_out)}** questions/parts) sourced from Boilerexams (`{WEB_COURSE_URL}`).\n\n"
        f"All exam questions and course problems belong to Purdue University and the CS 15900 faculty.\n\n"
        f"- `reference-sheet.pdf` / `reference-sheet.webp` — ASCII table (0–127) and C operator precedence reference.\n"
        f"- `reader.json`, `exam-explanations.json`, `study-topics.json` — Interactive question-by-question reader manifests.\n",
        encoding="utf-8",
    )

    update_courses_json(len(exams_out), len(problems_out))
    print(f"DONE CS15900: {len(exams_out)} exams, {len(problems_out)} questions, {len(explanations_out)} explanations")


if __name__ == "__main__":
    main()
