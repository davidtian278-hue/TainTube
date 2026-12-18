"""Download and build the Purdue STAT 350 exam archive and reader manifests."""
import argparse
import concurrent.futures
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import pymupdf as pdf
from PIL import Image

ARCHIVE = Path("assets/exams/stat350")
COURSES_JSON = Path("assets/exams/courses.json")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; PersonalStudyArchive/1.0)"}

EXAM_DEFS = [
    ("35000e1-s2024", "Spring", 2024, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam%201%20Spring%202024.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam%201%20Spring%202024%20key.pdf",
     "Exam1/exam1_spring2024.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),
    ("35000e1-f2024", "Fall", 2024, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_Fall_2024.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_Fall_2024_Key.pdf",
     "Exam1/exam1_fall2024.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),
    ("35000e1-s2025", "Spring", 2025, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/SPRING%202025%20Exam%201.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/SPRING%202025%20Exam%201%20Solution.pdf",
     "Exam1/exam1_spring2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),
    ("35000e1-f2025", "Fall", 2025, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_FALL_2025.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_FALL_2025_Solution.pdf",
     "Exam1/exam1_fall2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),
    ("35000e1-s2026", "Spring", 2026, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_SPRING_2026.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_SPRING_2026_Solution.pdf",
     "Exam1/exam1_spring2026.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),
    ("35000e1-f2026", "Fall", 2026, "Exam 1",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_Fall_2026.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Exam_1_Fall_2026_Solution.pdf",
     "Exam1/exam1_fall2026.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam1.html"),

    ("35000e2-s2024", "Spring", 2024, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam%202%20SPRING%202024.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam%202%20SPRING%202024%20Solution.pdf",
     "Exam2/exam2_spring2024.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),
    ("35000e2-f2024", "Fall", 2024, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam%202%20FALL2024.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam%202%20FALL2024%20Key.pdf",
     "Exam2/exam2_fall2024.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),
    ("35000e2-s2025", "Spring", 2025, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/SPRING%202025%20Exam%202.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/SPRING%202025%20Exam%202%20Solution.pdf",
     "Exam2/exam2_spring2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),
    ("35000e2-f2025", "Fall", 2025, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_FALL_2025.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_FALL_2025_Solution.pdf",
     "Exam2/exam2_fall2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),
    ("35000e2-s2026", "Spring", 2026, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_SPRING_2026.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_SPRING_2026_Solution.pdf",
     "Exam2/exam2_spring2026.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),
    ("35000e2-f2026", "Fall", 2026, "Exam 2",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_Fall_2026.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Exam_2_Fall_2026_Solution.pdf",
     "Exam2/exam2_fall2026.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/exam2.html#preparation-materials"),

    ("35000fe-f2024", "Fall", 2024, "Final",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final%20Exam%202024.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final%20Exam%20FALL%202024%20Solution.pdf",
     "FinalExam/final_fall2024.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/final_exam.html#study-guide-resource"),
    ("35000fe-s2025", "Spring", 2025, "Final",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/SPRING%202025%20Final%20Exam.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/SPRING%202025%20Final%20Exam%20Solution.pdf",
     "FinalExam/final_spring2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/final_exam.html#study-guide-resource"),
    ("35000fe-f2025", "Fall", 2025, "Final",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final_Exam_FALL_2025.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final_Exam_FALL_2025_Solution.pdf",
     "FinalExam/final_fall2025.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/final_exam.html#study-guide-resource"),
    ("35000fe-s2026", "Spring", 2026, "Final",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final_Exam_SPRING_2026.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/Final_Exam_SPRING_2026_Solution.pdf",
     "FinalExam/final_spring2026.rst.txt",
     "https://treese41528.github.io/STAT350/Website/exams/exam_materials/final_exam.html#study-guide-resource"),
]

HELP_SESSIONS = [
    ("Exam 1 Help Session (PDF)", "stat350-midterm-1-help-session.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/STAT_350_Midterm_1_Help_Session.pdf",
     "Midterm 1 review by Heekyung Ahn"),
    ("Exam 2 Help Session (PDF)", "stat350-midterm-2-help-session.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/STAT_350_Midterm_2_Help_Session.pdf",
     "Midterm 2 review by Heekyung Ahn"),
    ("Final Exam Help Session (PDF)", "stat350-final-help-session.pdf",
     "https://treese41528.github.io/STAT350/Exam_Resources/Final/STAT350FinallyFinalHelpSession.pdf",
     "Final review by Heekyung Ahn & Hyebin Han"),
]

COURSE_RESOURCES = [
    {"title": "Interactive Probability and Statistical Inference Guide",
     "url": "https://treese41528.github.io/STAT350/StatisticsProcedures.html",
     "note": "Method selection flowchart guide"},
    {"title": "Exam 1 Help Session Slides (PDF)",
     "url": "assets/exams/stat350/resources/stat350-midterm-1-help-session.pdf",
     "note": "Ch. 1–6 review"},
    {"title": "Exam 2 Help Session Slides (PDF)",
     "url": "assets/exams/stat350/resources/stat350-midterm-2-help-session.pdf",
     "note": "Ch. 7–11 review"},
    {"title": "Final Exam Help Session Slides (PDF)",
     "url": "assets/exams/stat350/resources/stat350-final-help-session.pdf",
     "note": "Comprehensive review"},
    {"title": "Exam 1 Objectives",
     "url": "https://treese41528.github.io/STAT350/Exam_Resources/Exam1/Objectives_Exam1.html",
     "note": "Topics checklist"},
    {"title": "Exam 2 Objectives",
     "url": "https://treese41528.github.io/STAT350/Exam_Resources/Exam%202/Objectives_Exam2",
     "note": "Topics checklist"},
    {"title": "Final Exam Objectives",
     "url": "https://treese41528.github.io/STAT350/Exam_Resources/Final/Objectives-Final-Exam.html",
     "note": "Topics checklist"},
]

RST_BASE = "https://treese41528.github.io/STAT350/Website/_sources/exams/exam_materials/"


def download(url: str, dest: Path, force: bool = False) -> Path:
    if not force and dest.exists() and dest.stat().st_size > 100:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                dest.write_bytes(resp.read())
                return dest
        except Exception:
            if attempt == 2:
                raise
            time.sleep(0.5 * (attempt + 1))
    return dest


def build_z_table():
    src_pdf = ARCHIVE / "raw/35000e1-s2026.pdf"
    z_pdf = ARCHIVE / "z-table.pdf"
    z_webp = ARCHIVE / "z-table.webp"
    with pdf.open(src_pdf) as doc:
        zdoc = pdf.open()
        for pi in range(len(doc) - 2, len(doc)):
            zdoc.insert_pdf(doc, from_page=pi, to_page=pi)
        zdoc.save(z_pdf)
        pix = zdoc[0].get_pixmap(dpi=150, alpha=False)
        Image.frombytes("RGB", (pix.width, pix.height), pix.samples).save(z_webp, "WEBP", quality=88)


def clean_inline_rst(text: str) -> str:
    """Convert RST inline roles (:math:, bold, code links) into plain text + \\(...\\) without altering math internals."""
    tokens = []
    pos = 0
    for m in re.finditer(r":math:`([^`]+)`", text):
        tokens.append(("prose", text[pos:m.start()]))
        tokens.append(("math", m.group(1)))
        pos = m.end()
    tokens.append(("prose", text[pos:]))

    out = []
    for kind, chunk in tokens:
        if kind == "math":
            out.append(r"\(" + chunk + r"\)")
            continue
        # Handle inline verbatim code ``...`` separately so asterisks inside code stay intact.
        parts = re.split(r"(``[^`]+``)", chunk)
        rendered = []
        for idx, part in enumerate(parts):
            if idx % 2 == 1:
                rendered.append("`" + part[2:-2] + "`")
            else:
                p = part
                p = re.sub(r"`([^`<]+)<[^`>]+>`_{1,2}", r"\1", p)
                p = re.sub(r":(?:ref|doc):`([^`<]+?)(?:\s*<[^`>]+>)?`", r"\1", p)
                p = re.sub(r"\*\*(.+?)\*\*", r"\1", p)
                p = re.sub(r"(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)", r"\1", p)
                p = p.replace(r"\ ", " ").replace(r"\*", "*")
                rendered.append(p)
        out.append("".join(rendered))
    return re.sub(r"\s+", " ", "".join(out)).strip()


def format_math_block(lines: list[str]) -> str:
    body = "\n".join(line.strip() for line in lines if line.strip()).strip()
    body = re.sub(r"\\\\\s*\[\s*\d+(?:\.\d+)?(?:pt|em|px)\s*\]", r"\\\\", body)
    if ("&" in body or r"\\" in body) and r"\begin{" not in body:
        body = "\\begin{aligned}\n" + body + "\n\\end{aligned}"
    return r"\[" + body + r"\]"


def parse_rst_table(directive: str, header_arg: str, body_lines: list[str]):
    caption = clean_inline_rst(header_arg) if header_arg else ""
    header_rows = 0
    filtered = []
    for line in body_lines:
        s = line.strip()
        if s.startswith(":header-rows:"):
            try:
                header_rows = int(s.split(":", 2)[2].strip())
            except ValueError:
                pass
            continue
        if s.startswith(":widths:") or s.startswith(":stub-columns:") or s.startswith(":align:"):
            continue
        filtered.append(line)

    rows = []
    cur_row = None
    cur_cell = None
    for line in filtered:
        s = line.lstrip()
        indent = len(line) - len(s)
        if re.match(r"^\*\s+-\s*", s):
            if cur_cell is not None and cur_row is not None:
                cur_row.append("\n".join(cur_cell))
            if cur_row is not None:
                rows.append(cur_row)
            cur_row = []
            rest = re.sub(r"^\*\s+-\s*", "", s)
            cur_cell = [rest] if rest else []
        elif re.match(r"^-\s*", s) and (cur_row is not None):
            # New column in the current row
            if cur_cell is not None:
                cur_row.append("\n".join(cur_cell))
            rest = re.sub(r"^-\s*", "", s)
            cur_cell = [rest] if rest else []
        elif cur_cell is not None and s:
            cur_cell.append(s)
    if cur_cell is not None and cur_row is not None:
        cur_row.append("\n".join(cur_cell))
    if cur_row is not None:
        rows.append(cur_row)

    out_rows = []
    for row in rows:
        out_row = []
        for raw_cell in row:
            rspan = 1
            cspan = 1
            cell_txt = raw_cell.strip()
            mr = re.match(r"^:rspan:`(\d+)`\s*", cell_txt)
            if mr:
                rspan = int(mr.group(1)) + 1
                cell_txt = cell_txt[mr.end():]
            mc = re.match(r"^:cspan:`(\d+)`\s*", cell_txt)
            if mc:
                cspan = int(mc.group(1)) + 1
                cell_txt = cell_txt[mc.end():]
            cell_txt = clean_inline_rst(cell_txt)
            if rspan > 1 or cspan > 1:
                out_row.append({"text": cell_txt, **({"rowSpan": rspan} if rspan > 1 else {}), **({"colSpan": cspan} if cspan > 1 else {})})
            else:
                out_row.append(cell_txt)
        if out_row:
            out_rows.append(out_row)
    return {"table": {**({"caption": caption} if caption else {}), "headerRows": header_rows, "rows": out_rows}}


def download_exam_figures(eid: str, txt: str, skip_download: bool) -> dict[str, str]:
    urls = sorted(set(re.findall(r"^\s*\.\.\s+(?:figure|image)::\s+(\S+)", txt, re.M)))
    mapping = {}
    for idx, url in enumerate(urls, 1):
        name = Path(urllib.parse.urlparse(url).path).name or f"fig_{idx}.png"
        dest = ARCHIVE / "figures" / eid / name
        try:
            download(url, dest, force=False)
            mapping[url] = f"assets/exams/stat350/figures/{eid}/{name}"
        except Exception as exc:
            print(f"WARN figure download failed ({eid}): {url} ({exc})")
    return mapping


def parse_rst_blocks(lines: list[str], base_indent: int, fig_map: dict[str, str],
                     extract_choices: bool = False):
    """Parse an indented RST slice into reader blocks (+ optional MC choices)."""
    blocks = []
    choices = []
    i = 0
    n = len(lines)
    para = []

    def flush_para():
        nonlocal para
        if not para:
            return
        text = clean_inline_rst(" ".join(para))
        if text:
            blocks.append(text)
        para = []

    def gather_indented(start_idx: int, min_indent: int):
        res = []
        j = start_idx
        while j < n:
            ln = lines[j]
            if not ln.strip():
                res.append("")
                j += 1
                continue
            ind = len(ln) - len(ln.lstrip())
            if ind <= min_indent:
                break
            res.append(ln)
            j += 1
        while res and not res[-1].strip():
            res.pop()
        return res, j

    while i < n:
        ln = lines[i]
        s = ln.strip()
        if not s or re.fullmatch(r"-{4,}", s):
            flush_para()
            i += 1
            continue
        ind = len(ln) - len(ln.lstrip())

        # Directives
        dm = re.match(r"^\.\.\s+([a-zA-Z0-9_-]+)::(.*)$", s)
        if dm:
            flush_para()
            dname = dm.group(1).lower()
            darg = dm.group(2).strip()
            body, j = gather_indented(i + 1, ind)
            if dname == "math":
                math_lines = [b for b in body if not b.strip().startswith(":")]
                if math_lines:
                    blocks.append(format_math_block(math_lines))
            elif dname in ("code-block", "code"):
                code_lines = []
                in_opts = True
                for b in body:
                    if in_opts and b.strip().startswith(":"):
                        continue
                    in_opts = False
                    code_lines.append(b)
                # Dedent uniformly
                nonempty = [len(c) - len(c.lstrip()) for c in code_lines if c.strip()]
                pad = min(nonempty, default=0)
                code_txt = "\n".join(c[pad:] if len(c) >= pad else c for c in code_lines).strip("\n")
                if code_txt:
                    blocks.append({"code": code_txt})
            elif dname in ("list-table", "flat-table"):
                blocks.append(parse_rst_table(dname, darg, body))
            elif dname in ("figure", "image"):
                alt = ""
                for b in body:
                    if b.strip().startswith(":alt:"):
                        alt = b.strip()[5:].strip()
                img_path = fig_map.get(darg)
                if img_path:
                    blocks.append({"image": img_path, "alt": clean_inline_rst(alt) if alt else "Exam figure"})
            elif dname == "admonition":
                # Nested admonition (e.g. R Output / Sample Data / Grading note)
                inner = [b for b in body if not b.strip().startswith(":class:")]
                if darg and "dropdown" not in dname:
                    blocks.append(clean_inline_rst(darg))
                sub_blocks, _ = parse_rst_blocks(inner, ind + 3, fig_map, extract_choices=False)
                blocks.extend(sub_blocks)
            i = j
            continue

        # Skip directive option lines (never skip inline :math:`...` prose starts)
        if not s.startswith(":math:") and re.match(r"^:(?:class|class-container|alt|align|width|widths|height|scale|name|header-rows|stub-columns|caption):", s):
            i += 1
            continue

        # Multiple Choice item: `- **(A)** ...`, `- (A) ...`, `| (A) ...`, or `(A) ...`
        if extract_choices:
            cm = re.match(r"^(?:(?:[-*]|\|)\s+)?(?:\*\*\(([A-J])\)\*\*|\(([A-J])\))\s*(.*)$", s)
            if cm:
                flush_para()
                lbl = cm.group(1) or cm.group(2)
                c_lines = [cm.group(3).strip()]
                j = i + 1
                while j < n:
                    nxt = lines[j]
                    ns = nxt.strip()
                    if not ns:
                        break
                    if re.match(r"^(?:(?:[-*]|\|)\s+)?(?:\*\*\([A-J]\)\*\*|\([A-J]\))(?=\s|$)", ns):
                        break
                    if ns.startswith("..") or re.match(r"^-{4,}$", ns):
                        break
                    c_lines.append(ns)
                    j += 1
                parts = re.split(r"\s*\|quad\|\s*(?:\*\*)?\(([A-J])\)(?:\*\*)?\s*", " ".join(c_lines))
                for label, content in zip([lbl, *parts[1::2]], parts[::2], strict=True):
                    choices.append({"label": label, "blocks": [clean_inline_rst(content)]})
                i = j
                continue

        # Line blocks `| ...`
        if s.startswith("| "):
            flush_para()
            t = clean_inline_rst(s[2:].strip())
            if t:
                blocks.append(t)
            i += 1
            continue

        # Bullet list items inside prompt/solution
        if re.match(r"^(?:[-*]|\d+\.|[ivxIVX]+\.)\s+", s):
            flush_para()
            b_lines = [s]
            j = i + 1
            while j < n:
                nxt = lines[j]
                ns = nxt.strip()
                if not ns:
                    break
                nind = len(nxt) - len(nxt.lstrip())
                if nind <= ind or re.match(r"^(?:[-*]|\d+\.|[ivxIVX]+\.|\.\.\s+)", ns):
                    break
                b_lines.append(ns)
                j += 1
            t = clean_inline_rst(" ".join(b_lines))
            if t:
                blocks.append(t)
            i = j
            continue

        para.append(s)
        i += 1

    flush_para()
    return blocks, choices


def extract_problem_topics(txt: str) -> dict[int, str]:
    topics = {}
    info_m = re.search(r"\.\.\s+admonition::\s+Exam Information(.*?)(?=\n----|\nProblem 1)", txt, re.S)
    if not info_m:
        return topics
    for pm in re.finditer(r"\*\s+-\s+Problem\s+(\d+)[^\n]*\n\s+-\s+[^\n]*\n\s+-\s+([^\n]+)", info_m.group(1)):
        topics[int(pm.group(1))] = clean_inline_rst(pm.group(2))
    return topics


def split_admonition_dropdown(block_lines: list[str]):
    """Split an admonition body into prompt lines and its Solution dropdown lines."""
    prompt_lines = []
    sol_lines = []
    in_sol = False
    sol_indent = 0
    for ln in block_lines:
        s = ln.strip()
        ind = len(ln) - len(ln.lstrip())
        if not in_sol and re.match(r"^\.\.\s+dropdown::\s*Solution", s, re.I):
            in_sol = True
            sol_indent = ind
            continue
        if in_sol:
            if s and ind <= sol_indent and not s.startswith(":"):
                in_sol = False
                prompt_lines.append(ln)
            elif not s.startswith(":class-container:"):
                sol_lines.append(ln)
        else:
            if not s.startswith(":class:"):
                prompt_lines.append(ln)
    return prompt_lines, sol_lines


def extract_concise_answer(sol_lines: list[str], sol_blocks: list):
    raw = "\n".join(sol_lines)
    # 1. Explicit **Answer:...** line
    for b in sol_blocks:
        if isinstance(b, str) and b.lower().startswith("answer:"):
            return b
    # 2. All \boxed{...} inside math blocks
    boxed = []
    for ln in sol_lines:
        pos = 0
        while True:
            idx = ln.find(r"\boxed{", pos)
            if idx < 0:
                break
            depth = 0
            start = idx + 7
            end = start
            for k in range(start, len(ln)):
                if ln[k] == "{":
                    depth += 1
                elif ln[k] == "}":
                    if depth == 0:
                        end = k
                        break
                    depth -= 1
            boxed.append(r"\(" + ln[start:end].strip() + r"\)")
            pos = end + 1
    if boxed:
        return ", ".join(boxed)
    # Fallback: first concise string block from solution
    for b in sol_blocks:
        if isinstance(b, str) and not b.lower().startswith("note"):
            return b
    return "See worked solution."


def parse_exam_rst(eid: str, txt: str, exam_meta: dict, fig_map: dict[str, str]):
    lines = txt.splitlines()
    topics_by_prob = extract_problem_topics(txt)

    # Locate top-level headings Problem 1..6 and top-level admonitions Question / Problem N Setup / R Output
    items = []  # parsed sequential structure
    prob_num = None
    prob_title = ""
    setup_blocks = []  # accumulated for current Problem 3..6 before questions or interspersed admonitions
    free_resp = {}     # prob_num -> {"prompt": [...], "answer": [...], "solution": [...], "topic": ...}

    i = 0
    n = len(lines)
    while i < n:
        ln = lines[i]
        s = ln.strip()
        pm = re.match(r"^Problem\s+(\d+)\b(.*)$", s)
        if pm and i + 1 < n and re.match(r"^[-=]{4,}$", lines[i + 1].strip()):
            prob_num = int(pm.group(1))
            prob_title = clean_inline_rst(s)
            setup_blocks = []
            i += 2
            continue

        if prob_num is None:
            i += 1
            continue

        # Indented/top-level admonition
        am = re.match(r"^(\s*)\.\.\s+admonition::\s+(.+)$", ln)
        if am:
            ind = len(am.group(1))
            title = am.group(2).strip()
            j = i + 1
            body = []
            while j < n:
                nxt = lines[j]
                ns = nxt.strip()
                if not ns:
                    body.append("")
                    j += 1
                    continue
                if len(nxt) - len(nxt.lstrip()) <= ind:
                    break
                body.append(nxt)
                j += 1

            qm = re.match(r"^Question\s+(?:(\d+)\.(\d+)|(\d+)\s*([a-zA-Z])|(\d+))\b(?:\s*\(([^)]+)\))?", title)
            if qm and prob_num in (1, 2):
                p_main = qm.group(1) or qm.group(3) or qm.group(5) or str(prob_num)
                p_sub = qm.group(2) or qm.group(4) or ""
                pdf_label = f"{p_main}.{p_sub}" if p_sub else f"{prob_num}"
                if pdf_label == "1":
                    pdf_label = "1.1"
                pts = f" ({qm.group(6)})" if qm.group(6) else ""
                p_lines, s_lines = split_admonition_dropdown(body)
                p_blocks, mc_choices = parse_rst_blocks(p_lines, ind + 3, fig_map, extract_choices=(prob_num == 2))
                s_blocks, _ = parse_rst_blocks(s_lines, ind + 3, fig_map, extract_choices=False)
                q_kind = "TF" if prob_num == 1 else "MC"
                ans = None
                raw_s = "\n".join(s_lines)
                if q_kind == "TF":
                    tm = re.search(r"Answer:\s*(TRUE|FALSE)", raw_s, re.I)
                    if tm:
                        ans = "T" if tm.group(1).upper() == "TRUE" else "F"
                    choices = [{"label": "T", "blocks": ["True"]}, {"label": "F", "blocks": ["False"]}]
                    if p_blocks and isinstance(p_blocks[0], str):
                        p_blocks[0] = f"True/False{pts}: " + re.sub(r"^(?:T\s+or\s+F|True\s+or\s+False):\s*", "", p_blocks[0], flags=re.I)
                else:
                    mm = re.search(r"Answer:\s*\(?([A-E])\b", raw_s)
                    if mm:
                        ans = mm.group(1).upper()
                    if not mc_choices and p_blocks and isinstance(p_blocks[-1], dict) and "code" in p_blocks[-1]:
                        code_txt = p_blocks[-1]["code"]
                        parts_c = re.split(r"(?m)^#\s*\(([A-E])\)\s*\n?", code_txt)
                        if len(parts_c) >= 9:
                            p_blocks.pop()
                            mc_choices = [
                                {"label": parts_c[k], "blocks": [{"code": parts_c[k + 1].strip()}]}
                                for k in range(1, len(parts_c), 2)
                            ]
                    choices = mc_choices
                    if p_blocks and isinstance(p_blocks[0], str):
                        p_blocks[0] = f"Multiple Choice{pts}: " + p_blocks[0]
                exp_text = "\n\n".join(b for b in s_blocks if isinstance(b, str))
                items.append({
                    "kind": q_kind,
                    "prob": prob_num,
                    "pdfLabel": pdf_label,
                    "prompt": p_blocks,
                    "choices": choices,
                    "answer": ans,
                    "explanation": exp_text,
                    "topic": topics_by_prob.get(prob_num, exam_meta["type"]),
                })
            elif prob_num >= 3:
                fr = free_resp.setdefault(prob_num, {
                    "kind": "FR",
                    "prob": prob_num,
                    "pdfLabel": str(prob_num),
                    "prompt": [prob_title] + setup_blocks,
                    "choices": [],
                    "answer": [],
                    "solution": [],
                    "topic": topics_by_prob.get(prob_num, exam_meta["type"]),
                })
                if qm:
                    part_lbl = qm.group(4) or qm.group(2) or ""
                    pts = f" ({qm.group(6)})" if qm.group(6) else ""
                    p_lines, s_lines = split_admonition_dropdown(body)
                    p_blocks, _ = parse_rst_blocks(p_lines, ind + 3, fig_map, extract_choices=False)
                    s_blocks, _ = parse_rst_blocks(s_lines, ind + 3, fig_map, extract_choices=False)
                    if part_lbl:
                        if p_blocks and isinstance(p_blocks[0], str):
                            p_blocks[0] = f"({part_lbl}){pts} {p_blocks[0]}"
                        else:
                            p_blocks.insert(0, f"({part_lbl}){pts}")
                    fr["prompt"].extend(p_blocks)
                    fr.setdefault("parts", [])
                    concise = extract_concise_answer(s_lines, s_blocks)
                    prefix = f"({part_lbl}) " if part_lbl else ""
                    fr["answer"].append(prefix + concise)
                    part_sol = list(s_blocks) if s_blocks else ["See Solution PDF."]
                    if s_blocks:
                        if isinstance(s_blocks[0], str):
                            s_blocks = [prefix + s_blocks[0]] + s_blocks[1:]
                        elif prefix:
                            s_blocks = [prefix.strip()] + s_blocks
                        fr["solution"].extend(s_blocks)
                    existing_part = next((pt for pt in fr["parts"] if pt["part"] == part_lbl and part_lbl), None)
                    if existing_part:
                        existing_part["answer"].append(concise)
                        existing_part["solution"].extend(part_sol)
                    else:
                        fr["parts"].append({
                            "part": part_lbl or "a",
                            "answer": [concise],
                            "solution": part_sol,
                        })
                else:
                    # Problem N Setup / R Output / Sample Data / Fallback note
                    inner = [b for b in body if not b.strip().startswith(":class:")]
                    b_blocks, _ = parse_rst_blocks(inner, ind + 3, fig_map, extract_choices=False)
                    if "Setup" not in title:
                        fr["prompt"].append(clean_inline_rst(title))
                    fr["prompt"].extend(b_blocks)
            i = j
            continue

        # Loose content under Problem 3..6 before first Question Na
        if prob_num >= 3 and s and not re.match(r"^-{4,}$", s):
            fr = free_resp.setdefault(prob_num, {
                "kind": "FR",
                "prob": prob_num,
                "pdfLabel": str(prob_num),
                "prompt": [prob_title],
                "choices": [],
                "answer": [],
                "solution": [],
                "topic": topics_by_prob.get(prob_num, exam_meta["type"]),
            })
            # Gather consecutive loose lines up to next directive/heading/blank
            dm = re.match(r"^\.\.\s+([a-zA-Z0-9_-]+)::", s)
            if dm:
                j = i + 1
                while j < n and (not lines[j].strip() or len(lines[j]) - len(lines[j].lstrip()) > 0):
                    if lines[j].strip().startswith(".. admonition::"):
                        break
                    j += 1
                b_blocks, _ = parse_rst_blocks(lines[i:j], 0, fig_map, extract_choices=False)
                fr["prompt"].extend(b_blocks)
                i = j
                continue
            fr["prompt"].append(clean_inline_rst(s))
        i += 1

    # Append Free Response problems in ascending problem number order
    for pnum in sorted(free_resp):
        items.append(free_resp[pnum])
    return items


def box(rect: pdf.Rect):
    return [round(rect.x0, 2), round(rect.y0, 2), round(rect.x1, 2), round(rect.y1, 2)]


def attach_pdf_anchors(exam_pdf: Path, items: list[dict], eid: str):
    """Find (page, region) and clickable circled markers (Ⓣ/Ⓕ, Ⓐ–Ⓔ) in the source PDF."""
    with pdf.open(exam_pdf) as doc:
        pages_size = [[round(pg.rect.width, 2), round(pg.rect.height, 2)] for pg in doc]
        # Collect lines & glyphs per content page (skip cover page 0 and point table page 1 and z-tables)
        page_data = []
        for pi in range(2, len(doc)):
            pg = doc[pi]
            txt = pg.get_text()
            if "Standard Normal Distribution" in txt or re.search(r"\bz\s+0\.00\s+0\.01", txt):
                continue
            lines = []
            markers = []
            for blk in pg.get_text("dict")["blocks"]:
                if blk["type"] != 0:
                    continue
                for line in blk["lines"]:
                    r = pdf.Rect(line["bbox"])
                    if r.y0 < 24 or r.y0 > pg.rect.height * 0.92:
                        continue
                    t = "".join(s["text"] for s in line["spans"]).strip()
                    if t.startswith("Version:") or "You may use this page as scratch" in t:
                        continue
                    if t:
                        lines.append((r, t))
                    for sp in line["spans"]:
                        st = sp["text"]
                        for ch_idx, ch in enumerate(st):
                            if ch in "ⓉⒻⒶⒷⒸⒹⒺ":
                                x0, y0, x1, y1 = sp["bbox"]
                                cw = (x1 - x0) / max(1, len(st))
                                cx0 = x0 + cw * ch_idx
                                mr = pdf.Rect(cx0 - 1, y0 - 1, cx0 + cw + 1, y1 + 1)
                                lbl = {"Ⓣ": "T", "Ⓕ": "F", "Ⓐ": "A", "Ⓑ": "B", "Ⓒ": "C", "Ⓓ": "D", "Ⓔ": "E"}[ch]
                                markers.append((lbl, mr))
            lines.sort(key=lambda x: (x[0].y0, x[0].x0))
            cand_boxes = [
                r for r in pg.cluster_drawings(x_tolerance=2, y_tolerance=2)
                if r.width >= 350 and r.height >= 36
            ] + [
                dr["rect"] for dr in pg.get_drawings()
                if dr["rect"].width >= 350 and dr["rect"].height >= 36
            ]
            cand_boxes.sort(key=lambda r: (r.y0, -(r.width * r.height)))
            answer_boxes = []
            for cb in cand_boxes:
                if cb.y0 < 24 or cb.y1 > pg.rect.height * 0.94:
                    continue
                if any(abs(cb.y0 - u.y0) < 8 and abs(cb.y1 - u.y1) < 8 for u in answer_boxes):
                    continue
                clip = pdf.Rect(cb.x0 + 6, cb.y0 + 6, cb.x1 - 6, cb.y1 - 6)
                inside_txt = pg.get_text("text", clip=clip).strip() if clip.width > 10 and clip.height > 10 else ""
                # Ignore prompt tables/paragraphs; keep blank boxes and short fill-in templates.
                if len(inside_txt) <= 120 and (len(inside_txt) <= 25 or "=" in inside_txt or "_" in inside_txt or inside_txt.count("\n") <= 4):
                    answer_boxes.append(cb)
            answer_boxes.sort(key=lambda r: r.y0)
            page_data.append((pi + 1, pg.rect.width, pg.rect.height, lines, markers, answer_boxes))

        # Match each item sequentially to a (page, y0)
        cursor_p_idx = 0
        cursor_y = 0.0
        located = []
        for item in items:
            lbl = item["pdfLabel"]
            kind = item["kind"]
            matched = None
            pat = re.compile(rf"^{re.escape(lbl)}\.?(?:\s|$)")
            alt_pat = re.compile(r"^1\.(?:\s|$)") if lbl == "1.1" else None
            if kind == "FR":
                pat = re.compile(rf"^(?:Problem\s+)?{re.escape(lbl)}\.(?:\s|$)")

            for idx in range(cursor_p_idx, len(page_data)):
                pnum, w, h, lines, _, _ = page_data[idx]
                min_y = cursor_y if idx == cursor_p_idx else 0.0
                max_x = 120 if kind != "FR" else 92
                for r, t in lines:
                    if r.y0 < min_y - 2 or r.x0 > max_x:
                        continue
                    if "Free Response" in t or "True/False" in t or "Multiple Choice" in t:
                        continue
                    if pat.match(t):
                        matched = (idx, pnum, w, h, r.y0)
                        break
                if matched:
                    break
            if not matched and alt_pat:
                for idx in range(cursor_p_idx, len(page_data)):
                    pnum, w, h, lines, _, _ = page_data[idx]
                    min_y = cursor_y if idx == cursor_p_idx else 0.0
                    for r, t in lines:
                        if r.y0 < min_y - 2 or r.x0 > 120:
                            continue
                        if "True/False" in t or "Multiple Choice" in t or "Free Response" in t:
                            continue
                        if alt_pat.match(t):
                            matched = (idx, pnum, w, h, r.y0)
                            break
                    if matched:
                        break

            if not matched:
                # Fallback to first page after cursor so reader never fails
                idx = min(cursor_p_idx, max(0, len(page_data) - 1))
                pnum, w, h, _, _, _ = page_data[idx]
                y0 = cursor_y
            else:
                idx, pnum, w, h, y0 = matched
                cursor_p_idx = idx
                cursor_y = y0 + 12.0

            located.append((item, idx, pnum, w, h, y0))

        # Compute regions & attach T/F and MC PDF markers
        questions = []
        for pos, (item, idx, pnum, w, h, y0) in enumerate(located):
            nxt = located[pos + 1] if pos + 1 < len(located) else None
            y1 = h * 0.91
            if nxt and nxt[1] == idx:
                y1 = max(y0 + 14.0, nxt[5] - 4.0)
            reg = pdf.Rect(0, max(0, y0 - 5.0), w, y1)

            _, _, _, lines, pmarkers, _ = page_data[idx]
            choices = [dict(c) for c in item["choices"]]
            in_reg = [(mlbl, mr) for mlbl, mr in pmarkers if reg.y0 - 2 <= (mr.y0 + mr.y1) / 2 <= reg.y1 + 2]
            seen_m = {}
            for mlbl, mr in in_reg:
                if mlbl not in seen_m:
                    seen_m[mlbl] = mr
            if item["kind"] == "TF" and "T" in seen_m and "F" in seen_m:
                for ch in choices:
                    if ch["label"] in seen_m:
                        mr = seen_m[ch["label"]]
                        ch["marker"] = box(mr)
                        ch["target"] = box(pdf.Rect(mr.x0 - 3, mr.y0 - 3, mr.x1 + 3, mr.y1 + 3))
            elif item["kind"] == "MC":
                mc_marks = [(ch["label"], seen_m[ch["label"]]) for ch in choices if ch["label"] in seen_m]
                if len(mc_marks) >= 4:
                    mc_marks.sort(key=lambda e: e[1].y0)
                    for m_i, (mlbl, mr) in enumerate(mc_marks):
                        t_y0 = max(reg.y0, (mc_marks[m_i - 1][1].y1 + mr.y0) / 2 if m_i > 0 else mr.y0 - 4)
                        t_y1 = min(reg.y1, (mr.y1 + mc_marks[m_i + 1][1].y0) / 2 if m_i + 1 < len(mc_marks) else reg.y1)
                        t_rect = pdf.Rect(max(0, mr.x0 - 4), t_y0, w * 0.94, max(mr.y1 + 2, t_y1))
                        for ch in choices:
                            if ch["label"] == mlbl:
                                ch["marker"] = box(mr)
                                ch["target"] = box(t_rect)

            q = {
                "n": pos + 1,
                "label": item["pdfLabel"],
                "page": pnum,
                "region": box(reg),
                "prompt": item["prompt"],
                "choices": choices,
            }
            if item["kind"] == "FR":
                # Map each part (a, b, c...) inside this Free Response problem to its PDF answer box.
                end_idx = nxt[1] if nxt else len(page_data) - 1
                end_y0 = nxt[5] if nxt else page_data[end_idx][2] * 0.91
                fr_part_locs = []
                for pi_scan in range(idx, end_idx + 1):
                    p_scan, _, h_scan, lines_scan, _, _ = page_data[pi_scan]
                    lo_y = y0 + 8 if pi_scan == idx else 0.0
                    hi_y = end_y0 - 4 if pi_scan == end_idx else h_scan * 0.91
                    for r, t in lines_scan:
                        if r.y0 < lo_y or r.y0 >= hi_y or r.x0 > 145:
                            continue
                        pm_part = re.match(r"^([a-h])\)\s*(.*)$", t)
                        if pm_part:
                            fr_part_locs.append((pi_scan, p_scan, pm_part.group(1), r.y0, "(" in pm_part.group(2)[:12]))
                # Align RST parts sequentially with PDF part labels (skipping un-numbered setup bullets like a) Mean...).
                parts = item.get("parts", [])
                aligned = []
                scan_pos = 0
                for pt in parts:
                    target_lbl = pt["part"].lower()
                    cand_i = next(
                        (k for k in range(scan_pos, len(fr_part_locs))
                         if fr_part_locs[k][2] == target_lbl
                         and not (target_lbl == "a" and not fr_part_locs[k][4]
                                  and any(fr_part_locs[m][2] == "a" and fr_part_locs[m][4] for m in range(k + 1, min(len(fr_part_locs), k + 4))))),
                        None,
                    )
                    if cand_i is not None:
                        aligned.append((pt, fr_part_locs[cand_i]))
                        scan_pos = cand_i + 1
                if not aligned and len(parts) == 1:
                    aligned = [(parts[0], (idx, pnum, "", y0, True))]
                part_boxes = []
                for a_i, (pt, (pi_p, p_p, plbl, py0, _)) in enumerate(aligned):
                    if a_i + 1 < len(aligned):
                        nx_pi, _, _, nx_py0, _ = aligned[a_i + 1][1]
                    else:
                        nx_pi, nx_py0 = end_idx, end_y0
                    chosen_pg = None
                    chosen_rect = None
                    for pi_chk in range(pi_p, nx_pi + 1):
                        p_chk, w_chk, h_chk, _, _, boxes_chk = page_data[pi_chk]
                        c_lo = py0 - 4 if pi_chk == pi_p else 50.0
                        c_hi = nx_py0 - 4 if pi_chk == nx_pi else h_chk * 0.92
                        matches = [r for r in boxes_chk if r.y0 >= c_lo and r.y0 < c_hi]
                        if matches:
                            # Pick tallest/last answer box inside this part span.
                            chosen_rect = max(matches, key=lambda r: r.height)
                            chosen_pg = p_chk
                            break
                    if chosen_rect is None:
                        # Fallback to open blank space under the part's prompt text on pi_p.
                        _, w_chk, h_chk, lines_chk, _, _ = page_data[pi_p]
                        c_hi = nx_py0 - 6 if nx_pi == pi_p else h_chk * 0.91
                        prompt_y1 = max(
                            (r.y1 for r, _ in lines_chk if py0 - 2 <= r.y0 and r.y1 < c_hi - 38),
                            default=py0 + 18,
                        )
                        if c_hi - prompt_y1 >= 36:
                            chosen_pg = p_p
                            chosen_rect = pdf.Rect(50.0, prompt_y1 + 4, w_chk - 50.0, c_hi)
                    if chosen_rect is not None:
                        part_boxes.append({
                            "part": pt["part"],
                            "page": chosen_pg,
                            "box": box(chosen_rect),
                            "answer": pt["answer"],
                            "solution": pt["solution"],
                        })
                q["openResponse"] = {
                    "answer": item["answer"] or ["See Solution PDF."],
                    "solution": item["solution"] or ["See Solution PDF."],
                    **({"boxes": part_boxes} if part_boxes else {}),
                }
            questions.append(q)
        return pages_size, questions


def classify_study_topic(item: dict) -> tuple[int, str, str]:
    text = " ".join(b for b in item["prompt"] if isinstance(b, str)).lower() + " " + item.get("topic", "").lower()
    if any(k in text for k in ("regression", "slr", "slope", "intercept", "correlation", "least squares", "r^2", "s_{xx}", "residual")):
        return 3, "regression", "Correlation & Simple Linear Regression"
    if any(k in text for k in ("anova", "f-test", "tukey", "bonferroni", "between group", "within group", "mst", "mse", "factor")):
        return 3, "anova", "ANOVA & Multiple Comparisons"
    if any(k in text for k in ("two-sample", "two sample", "paired", "independent samples", "welch", "\\mu_1 - \\mu_2", "\\bar{d}")):
        return 3, "two-sample", "Two-Sample & Paired Inference"
    if any(k in text for k in ("power", "type i", "type ii", "p-value", "hypothesis", "null", "alternative", "significance", "\\alpha", "\\beta")):
        return 2, "hypothesis-testing", "Hypothesis Testing & Power"
    if any(k in text for k in ("confidence interval", "confidence bound", "margin of error", "sample size", "t_{", "quantile", "bootstrap")):
        return 2, "confidence-intervals", "Confidence Intervals & Estimation"
    if any(k in text for k in ("central limit", "clt", "sampling distribution", "sample mean", "\\bar{x}", "standard error", "qq", "normality", "bias", "unbiased")):
        return 2, "sampling-clt", "Sampling Distributions, Normality & CLT"
    if any(k in text for k in ("normal", "exponential", "uniform", "piecewise", "cdf", "pdf", "continuous", "f_x", "f_y", "median", "percentile")):
        return 1, "continuous-dist", "Continuous Distributions (Normal, Exponential, PDF/CDF)"
    if any(k in text for k in ("binomial", "poisson", "pmf", "bernoulli", "discrete", "expected value", "variance identity", "e[y]")):
        return 1, "discrete-dist", "Discrete RVs (Binomial, Poisson, Expectation)"
    if any(k in text for k in ("bayes", "conditional", "independent", "mutually exclusive", "disjoint", "intersection", "union", "sample space", "venn", "confusion matrix")):
        return 1, "probability", "Probability Rules, Conditional Probability & Bayes"
    return 1, "descriptive", "Descriptive Statistics, Boxplots & Histograms"


UNIT_TITLES = {
    1: "Unit 1 · Exam 1: Descriptive Statistics, Probability & Distributions",
    2: "Unit 2 · Exam 2: Sampling, Confidence Intervals & Hypothesis Testing",
    3: "Unit 3 · Final Exam: Two-Sample Inference, ANOVA & Linear Regression",
}


def update_courses_json(exam_count: int, problem_count: int):
    courses = json.loads(COURSES_JSON.read_text(encoding="utf-8"))
    entry = {
        "course": "STAT350",
        "title": "Introduction To Statistics",
        "readerTitle": "STAT 350 · Introduction to Statistics",
        "slug": "stat-350",
        "readerManifest": "assets/exams/stat350/reader.json",
        "studyManifest": "assets/exams/stat350/study-topics.json",
        "explanationsManifest": "assets/exams/stat350/exam-explanations.json",
        "referenceSheet": {
            "title": "Standard normal (z) table",
            "pdf": "assets/exams/stat350/z-table.pdf",
            "preview": "assets/exams/stat350/z-table.webp",
        },
        "resources": COURSE_RESOURCES,
        "examCount": exam_count,
        "problemCount": problem_count,
        "examsManifest": "assets/exams/stat350/exams.json",
        "problemsManifest": "assets/exams/stat350/problems.json",
        "sourceUrl": "https://treese41528.github.io/STAT350/Website/exams/exams_index.html",
    }
    courses = [c for c in courses if c.get("course") != "STAT350"] + [entry]
    COURSES_JSON.write_text(json.dumps(courses, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skip-download", action="store_true")
    args = parser.parse_args()

    # 1. Download PDFs & RST sources
    dl_tasks = []
    for eid, term, yr, kind, eurl, surl, rel, purl in EXAM_DEFS:
        dl_tasks.append((eurl, ARCHIVE / "raw" / f"{eid}.pdf"))
        dl_tasks.append((surl, ARCHIVE / "solutions" / f"{eid}-solution.pdf"))
        dl_tasks.append((RST_BASE + rel, ARCHIVE / "rst" / Path(rel).name))
    for _, fname, url, _ in HELP_SESSIONS:
        dl_tasks.append((url, ARCHIVE / "resources" / fname))
    if not args.skip_download:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            list(pool.map(lambda t: download(t[0], t[1]), dl_tasks))

    build_z_table()

    # 2. Parse each exam and align PDF anchors
    exams_out = []
    problems_out = []
    reader_out = []
    explanations_out = {}
    topic_buckets = {
        1: {}, 2: {}, 3: {},
    }

    for eid, term, yr, kind, eurl, surl, rel, purl in EXAM_DEFS:
        rst_path = ARCHIVE / "rst" / Path(rel).name
        txt = rst_path.read_text(encoding="utf-8", errors="replace")
        fig_map = download_exam_figures(eid, txt, args.skip_download)
        meta = {"id": eid, "term": term, "year": yr, "type": kind}
        items = parse_exam_rst(eid, txt, meta, fig_map)
        exam_pdf_rel = f"assets/exams/stat350/raw/{eid}.pdf"
        sol_pdf_rel = f"assets/exams/stat350/solutions/{eid}-solution.pdf"
        pages_size, questions = attach_pdf_anchors(Path(exam_pdf_rel), items, eid)

        answer_key = {}
        for q, item in zip(questions, items):
            answer = item.get("answer")
            if answer:
                if item["kind"] != "FR" and answer not in {choice["label"] for choice in q["choices"]}:
                    raise ValueError(f"{eid} question {q['n']}: answer {answer!r} is missing from the choices")
                answer_key[str(q["n"])] = answer
            if item["kind"] != "FR" and item.get("explanation"):
                explanations_out[f"{eid}-{q['n']}"] = item["explanation"]
            u_num, tid, tname = classify_study_topic(item)
            bucket = topic_buckets[u_num].setdefault(tid, {"id": tid, "title": tname, "questions": []})
            bucket["questions"].append([eid, q["n"]])
            problems_out.append({
                "id": f"{eid}-p{q['n']:02d}",
                "examId": eid,
                "examLabel": f"{term} {yr}, {kind}",
                "term": term,
                "year": yr,
                "examType": kind,
                "problemNumber": q["n"],
                "questionType": "open-response" if item["kind"] == "FR" else ("true-false" if item["kind"] == "TF" else "multiple-choice"),
                "page": q["page"],
                "examPdf": exam_pdf_rel,
                "solutionPdf": sol_pdf_rel,
                "correctAnswer": item.get("answer"),
            })

        exams_out.append({
            "id": eid,
            "course": "STAT350",
            "label": f"{term} {yr}, {kind}",
            "term": term,
            "year": yr,
            "examType": kind,
            "examPdf": exam_pdf_rel,
            "solutionPdf": sol_pdf_rel,
            "sourceUrl": eurl,
            "solutionSourceUrl": surl,
            "pageUrl": purl,
            "hasTextLayer": True,
            "problemCount": len(questions),
        })
        reader_out.append({
            "id": eid,
            "label": f"{term} {yr} · {kind}",
            "type": kind,
            "pdf": exam_pdf_rel,
            "solutionPdf": sol_pdf_rel,
            "sourceUrl": eurl,
            "pages": pages_size,
            "questions": questions,
            "answerKey": answer_key,
            "answerKeyProvenance": {"kind": "official-solution", "pdf": sol_pdf_rel},
        })
        print(f"{eid}: questions={len(questions)} keys={len(answer_key)} sols={sum('openResponse' in q for q in questions)}")

    study_units = []
    for u_num in (1, 2, 3):
        t_list = list(topic_buckets[u_num].values())
        if t_list:
            study_units.append({"n": u_num, "title": UNIT_TITLES[u_num], "topics": t_list})

    (ARCHIVE / "exams.json").write_text(json.dumps(exams_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "problems.json").write_text(json.dumps(problems_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "reader.json").write_text(json.dumps(reader_out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ARCHIVE / "exam-explanations.json").write_text(json.dumps(explanations_out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (ARCHIVE / "study-topics.json").write_text(json.dumps(study_units, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ARCHIVE / "README.md").write_text(
        f"# STAT 350 Past Exam Archive (Purdue University)\n\n"
        f"Archive of **{len(exams_out)}** Purdue STAT 350 exams, solution keys, and worked explanations from "
        f"`https://treese41528.github.io/STAT350/`.\n\n"
        f"- `raw/` — Original exam PDFs ({len(exams_out)}).\n"
        f"- `solutions/` — Official solution key PDFs ({len(exams_out)}).\n"
        f"- `resources/` — Exam 1, Exam 2, and Final Exam Help Session PDFs.\n"
        f"- `z-table.pdf` / `z-table.webp` — Standard Normal table.\n"
        f"- `reader.json`, `exam-explanations.json`, `study-topics.json` — Interactive archive ({len(problems_out)} questions/problems).\n",
        encoding="utf-8",
    )
    update_courses_json(len(exams_out), len(problems_out))
    print(f"DONE STAT350: {len(exams_out)} exams, {len(problems_out)} problems, {len(explanations_out)} explanations")


if __name__ == "__main__":
    main()
