"""Download Purdue Math past exams and build structured manifests for build_exam_reader.py."""
import argparse
import concurrent.futures
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import pymupdf as pdf

BASE_URL = "https://www.math.purdue.edu/academic/courses/"
ARCHIVE_ROOT = Path("assets/exams")
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; PersonalStudyArchive/1.0)"}

EXAM_TYPE_LABELS = {"e1": "Exam 1", "e2": "Exam 2", "e3": "Exam 3", "fe": "Final"}
TERM_NAMES = {"f": "Fall", "s": "Spring"}
ID_PATTERN = re.compile(r"(?:^|/)(?:ans-|sol-)?(\d+)(e[123]|fe)-([fs])(\d{4})(?:\.pdf)?$", re.I)

COURSE_INFO = {
    "MA26100": {
        "title": "Multivariate Calculus",
        "readerTitle": "Multivariable Calculus",
        "slug": "multivariable-calculus",
    },
    "MA16100": {
        "title": "Plane Analytic Geometry And Calculus I",
        "readerTitle": "Calculus I",
        "slug": "calculus-1",
    },
    "MA16200": {
        "title": "Plane Analytic Geometry And Calculus II",
        "readerTitle": "Calculus II",
        "slug": "calculus-2",
    },
    "MA16500": {
        "title": "Analytic Geometry And Calculus I",
        "readerTitle": "Analytic Geometry & Calculus I",
        "slug": "ma-165",
    },
    "MA16600": {
        "title": "Analytic Geometry And Calculus II",
        "readerTitle": "Analytic Geometry & Calculus II",
        "slug": "ma-166",
    },
}

Q_START = re.compile(r"^(?:Problem\s+)?(\d{1,2})[.:)](?=\s|$|\([a-zA-Z])")
CHOICE_LINE = re.compile(r"^(?:⃝\s*([A-J])|\(([A-J])\)|([A-J])[.)])(?=\s|$|[^a-zA-Z])")
INLINE_CHOICE = re.compile(r"(?:^|\s{2,})(?:⃝\s*([A-J])|\(([A-J])\)|([A-J])[.)])(?=\s|$|[^a-zA-Z])")
COLOR_VER = re.compile(r"\b(?:GREEN|ORANGE|YELLOW|BLUE|GOLD|PINK|WHITE)\b", re.I)
DIR_LINE = re.compile(
    r"Write your name|test has .{1,20} pages|Write your answers in the boxes|"
    r"You must show|Credit for each problem|No books,?\s*notes|electronic devices|"
    r"Do not open|Fill in|scantron",
    re.I,
)
VERIFIED_IMAGE_KEYS = {
    "16500fe-f2011": {
        str(n): ans for n, ans in enumerate(
            "A D E B C D B D B A C D E D D B A D B D E A B E D".split(), 1
        )
    },
    "16500fe-f2014": {
        str(n): ans for n, ans in enumerate(
            "E B D B D D A C C C B E C B A C B B D D D E E C A".split(), 1
        )
    },
    "16600e2-f2015": {
        str(n): ans for n, ans in enumerate("A C E D B D D A D B A C".split(), 1)
    },
    "16600fe-s2011": {
        str(n): ans for n, ans in enumerate(
            "B B B A A C C B E D A B E B B A A A A C A D D E B".split(), 1
        )
    },
    "16600fe-s2012": {
        str(n): ans for n, ans in enumerate(
            "C D _ C C A C C D A B A A E A A A A C D B C B B C".split(), 1
        ) if ans != "_"
    },
    "16600e1-s2015": {
        str(n): ans for n, ans in enumerate("A B C B C A A B C D E A".split(), 1)
    },
}


def fetch_bytes(url: str, retries: int = 3) -> bytes:
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except Exception as exc:
            last_err = exc
            time.sleep(0.5 * (attempt + 1))
    raise last_err


def parse_archive_html(course: str) -> list[dict]:
    url = f"{BASE_URL}oldexams.php?course={course}"
    html = fetch_bytes(url).decode("utf-8", "replace")
    rows = []
    seen_ids = set()
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S | re.I):
        links = re.findall(r"""<a[^>]+href=["']([^"']*\.pdf)["'][^>]*>""", tr, re.I)
        if not links:
            continue
        exam_rel = next(
            (u for u in links if "/ans-" not in u and "/sol-" not in u and not u.startswith(("ans-", "sol-"))),
            None,
        )
        if not exam_rel:
            continue
        ans_rel = next((u for u in links if "ans-" in u), None)
        sol_rel = next((u for u in links if "sol-" in u), None)
        m = ID_PATTERN.search(exam_rel)
        if not m:
            continue
        num, kind, term_ch, year_s = m.groups()
        exam_id = f"{num}{kind.lower()}-{term_ch.lower()}{year_s}"
        if exam_id in seen_ids:
            continue
        seen_ids.add(exam_id)
        term = TERM_NAMES[term_ch.lower()]
        year = int(year_s)
        exam_type = EXAM_TYPE_LABELS[kind.lower()]
        rows.append({
            "id": exam_id,
            "course": course,
            "label": f"{term} {year}, {exam_type}",
            "term": term,
            "year": year,
            "examType": exam_type,
            "examSourceUrl": urllib.parse.urljoin(BASE_URL, exam_rel),
            "ansSourceUrl": urllib.parse.urljoin(BASE_URL, ans_rel) if ans_rel else None,
            "solSourceUrl": urllib.parse.urljoin(BASE_URL, sol_rel) if sol_rel else None,
        })
    type_order = {"Exam 1": 1, "Exam 2": 2, "Exam 3": 3, "Final": 9}
    rows.sort(key=lambda r: (0 if r["term"] == "Fall" else 1, r["year"], type_order[r["examType"]]))
    return rows


def download_file(url: str, dest: Path) -> tuple[Path, int, str]:
    if dest.exists() and dest.stat().st_size > 100 and dest.read_bytes()[:4] == b"%PDF":
        return dest, dest.stat().st_size, "cached"
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = fetch_bytes(url)
    dest.write_bytes(data)
    status = "ok" if data[:4] == b"%PDF" else f"non-pdf({data[:16]!r})"
    return dest, len(data), status


def _parse_checkmark_exam_key(pages_text: list[str]) -> dict[str, str]:
    key = {}
    current_q = None
    q_header = re.compile(r"^(\d{1,2})[.)]\s+(?:\(|[A-Za-z])")
    for page_txt in pages_text:
        for raw_line in page_txt.splitlines():
            line = re.sub(r"\s+", " ", raw_line).strip()
            if not line:
                continue
            qm = q_header.match(line)
            if qm and not re.search(r"scantron|recitation|PUID|VERSION", page_txt[:250], re.I):
                n = int(qm.group(1))
                if 1 <= n <= 45:
                    current_q = n
            cm = re.match(r"^√\s*([A-J])\b", line)
            if cm and current_q is not None and str(current_q) not in key:
                key[str(current_q)] = cm.group(1)
    return dict(sorted(key.items(), key=lambda kv: int(kv[0])))


def _extract_exam_version(doc) -> str | None:
    head = "\n".join(doc[i].get_text() for i in range(min(2, len(doc))))
    m = re.search(
        r"(?:TEST(?:/QUIZ)?\s*(?:NUMBER|#|NO\.?)?|VERSION|Form)\s*[:#]?\s*([0-9]{2,4}|[A-F])\b",
        head,
        re.I,
    )
    return m.group(1).upper() if m else None


def _parse_horizontal_table_key(text: str, exam_version: str | None) -> dict[str, str]:
    tokens = [re.sub(r"[\s\u2029\xa0]+", "", t) for t in re.split(r"\s+", text.strip()) if t.strip()]
    rows_by_ver = []
    i = 0
    while i < len(tokens):
        # Find run of 1, 2, 3, ... (>= 5 consecutive numbers)
        if tokens[i] == "1":
            nums = []
            j = i
            expected = 1
            while j < len(tokens) and tokens[j].isdigit() and int(tokens[j]) == expected:
                nums.append(expected)
                expected += 1
                j += 1
            if len(nums) >= 5:
                # Following rows: optional version code token + len(nums) single-letter choices
                k = j
                while k < len(tokens):
                    ver = None
                    if re.fullmatch(r"\d{2,4}|[A-Z]\d*", tokens[k]) and not (len(tokens[k]) == 1 and tokens[k] in "ABCDEFGHIJ" and k + len(nums) <= len(tokens) and all(re.fullmatch(r"[A-J]", tokens[k + m]) for m in range(len(nums)))):
                        ver = tokens[k]
                        k += 1
                    if k + len(nums) <= len(tokens) and all(re.fullmatch(r"[A-J]{1,10}", tokens[k + m]) for m in range(len(nums))):
                        ans_list = tokens[k:k + len(nums)]
                        rows_by_ver.append((ver, {str(n): a for n, a in zip(nums, ans_list) if len(a) == 1}))
                        k += len(nums)
                        if k < len(tokens) and tokens[k].upper() in {"EXAM", "NUM", "VERSION"}:
                            break
                    else:
                        break
                i = k
                continue
        i += 1
    if not rows_by_ver:
        return {}
    if exam_version:
        for ver, key in rows_by_ver:
            if ver and (ver == exam_version or ver.lstrip("0") == exam_version.lstrip("0")):
                return key
    return rows_by_ver[0][1]


def _parse_key_text(text: str, exam_version: str | None = None) -> dict[str, str]:
    tbl = _parse_horizontal_table_key(text, exam_version)
    if tbl:
        return tbl

    lines = [re.sub(r"[\s\u2029\xa0]+", " ", ln).strip() for ln in text.splitlines()]
    lines = [ln for ln in lines if ln]

    key = {}
    pair_re = re.compile(r"(?:^|[\s|;,])(\d{1,2})(?:\s*[.):\-]\s*([A-Ja-j])|\s*([A-J]))(?=$|[\s.,;)|])")
    seen_color = None
    i = 0
    while i < len(lines):
        line = lines[i]
        # Stop if the printed exam questions start right after an Answer Key block.
        if len(key) >= 5 and re.match(r"^1\.\s+[A-Za-z]{2,}", line):
            break
        # Stop if a second color/version starts after we've already collected answers
        if len(key) >= 5:
            mc = COLOR_VER.search(line)
            if mc:
                c = mc.group(0).upper()
                if seen_color and c != seen_color:
                    break
            if re.search(r"\b(?:Version|Form)\s*(?:0?[2-9]|[B-F])\b", line, re.I) and "1" in key:
                break
        else:
            mc = COLOR_VER.search(line)
            if mc and not seen_color:
                seen_color = mc.group(0).upper()

        clean_line = re.sub(r"\b(?:Exam|Version|Test|Form|MA|MATH|Page)\s+\d+[A-Za-z]?\b", " ", line, flags=re.I)
        if re.search(r"\+\s*C\b", clean_line):
            i += 1
            continue

        matches = list(pair_re.finditer(clean_line))
        if matches:
            for m in matches:
                q_n = int(m.group(1))
                ans = (m.group(2) or m.group(3)).upper()
                if 1 <= q_n <= 45:
                    if str(q_n) in key and len(key) >= 5:
                        return dict(sorted(key.items(), key=lambda kv: int(kv[0])))
                    key.setdefault(str(q_n), ans)
            i += 1
            continue

        qm = re.match(r"^(\d{1,2})\s*[.):]", line)
        am = re.search(r"\banswer\s+is\s+([A-J])\b", line, re.I)
        if qm and am:
            q_n = int(qm.group(1))
            if 1 <= q_n <= 45:
                key.setdefault(str(q_n), am.group(1).upper())
            i += 1
            continue

        # Pair across adjacent lines ("1" then "A")
        if i + 1 < len(lines):
            m1 = re.fullmatch(r"(\d{1,2})[.)]?", line)
            m2 = re.fullmatch(r"([A-J])[.)]?", lines[i + 1])
            if m1 and m2:
                q_n = int(m1.group(1))
                if 1 <= q_n <= 45:
                    if str(q_n) in key and len(key) >= 5:
                        break
                    key.setdefault(str(q_n), m2.group(1))
                    i += 2
                    continue
        i += 1
    return dict(sorted(key.items(), key=lambda kv: int(kv[0])))


def _parse_annotated_booklet_key(adoc) -> dict[str, str]:
    cover_re = re.compile(
        r"scantron|recitation|PUID|EXAM\s+\d*\s+INSTRUCTIONS|FINAL\s+EXAM\s+INSTRUCTIONS|Exam Policies",
        re.I,
    )
    q_re = re.compile(r"^(\d{1,2})\.\s*(.*)$")
    choice_re = re.compile(r"^(?:⃝\s*([A-J])|\(([A-J])\)|([A-J])[.)])(?=\s|$|[^a-zA-Z])")
    corr_re = re.compile(r"\(\s*correct\s*\)", re.I)
    explicit_re = re.compile(r"Correct\s+answer\s*:\s*([A-J])\b", re.I)

    items = []
    for p_idx, page in enumerate(adoc):
        page_txt = page.get_text()
        if cover_re.search(page_txt[:350]) and not corr_re.search(page_txt) and not explicit_re.search(page_txt):
            continue
        for rect, raw_line in _page_lines_simple(page):
            line = re.sub(r"\s+", " ", raw_line).strip()
            if line:
                items.append((p_idx, rect, line))

    questions = []
    expected = 1
    for idx, (p_idx, rect, line) in enumerate(items):
        qm = q_re.match(line)
        if not qm or rect.x0 >= 135 or DIR_LINE.search(line):
            continue
        n = int(qm.group(1))
        rest = qm.group(2).strip()
        if n == expected and not corr_re.match(rest):
            questions.append((n, idx))
            expected += 1

    key = {}
    for qi, (n, start_idx) in enumerate(questions):
        end_idx = questions[qi + 1][1] if qi + 1 < len(questions) else len(items)
        segment = items[start_idx:end_idx]
        explicit = next((m.group(1).upper() for _, _, ln in segment if (m := explicit_re.search(ln))), None)
        if explicit:
            key[str(n)] = explicit
            continue
        choices = []
        hits = []
        for p_idx, rect, ln in segment[1:]:
            cm = choice_re.match(ln)
            if cm and rect.x0 >= 36:
                choices.append((p_idx, (rect.y0 + rect.y1) / 2, next(g for g in cm.groups() if g).upper()))
            if corr_re.search(ln):
                hits.append((p_idx, (rect.y0 + rect.y1) / 2))
        if hits and choices:
            hp, hcy = hits[0]
            same_page = [c for c in choices if c[0] == hp] or choices
            best = min(same_page, key=lambda c: abs(c[1] - hcy))
            key[str(n)] = best[2]
    return dict(sorted(key.items(), key=lambda kv: int(kv[0])))


def _count_correct_markers(doc) -> int:
    return sum(
        len(re.findall(r"\(\s*correct\s*\)|Correct\s+answer\s*:\s*[A-J]\b", p.get_text(), re.I))
        for p in doc
    )


def _make_clean_exam_pdf(src: Path, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with pdf.open(src) as doc:
        for page in doc:
            hits = list(page.search_for("(correct)"))
            for m in re.finditer(r"Correct\s+answer\s*:\s*[A-J]\b", page.get_text(), re.I):
                hits.extend(page.search_for(m.group(0)))
            for block in page.get_text("dict")["blocks"]:
                if block["type"] != 0:
                    continue
                for line in block["lines"]:
                    for span in line["spans"]:
                        if re.search(r"\(\s*correct\s*\)|Correct\s+answer\s*:\s*[A-J]\b", span["text"], re.I):
                            hits.append(pdf.Rect(span["bbox"]))
            for rect in hits:
                clip = pdf.Rect(rect.x0 - 0.5, rect.y0 + 0.5, rect.x1 + 0.5, rect.y1 - 0.5)
                if clip.height > 1 and clip.width > 1:
                    page.add_redact_annot(clip, fill=(1, 1, 1))
            if hits:
                page.apply_redactions(images=pdf.PDF_REDACT_IMAGE_NONE, graphics=pdf.PDF_REDACT_LINE_ART_NONE)
        doc.save(dest, deflate=True, garbage=4)
    return dest


def extract_answer_key(exam_id: str, exam_doc, ans_path: Path | None, sol_path: Path | None) -> tuple[dict[str, str], str | None]:
    if exam_id in VERIFIED_IMAGE_KEYS:
        return dict(VERIFIED_IMAGE_KEYS[exam_id]), "answers-pdf-scan"
    exam_ver = _extract_exam_version(exam_doc)
    if ans_path and ans_path.exists():
        with pdf.open(ans_path) as adoc:
            pages = [p.get_text() for p in adoc]
            full = "\n".join(pages).strip()
            if len(full) >= 15:
                if "√" in full and len(adoc) > 2:
                    k = _parse_checkmark_exam_key(pages)
                    if k:
                        return k, "answers-pdf"
                if re.search(r"\(\s*correct\s*\)|Correct\s+answer\s*:\s*[A-J]\b", full, re.I):
                    k = _parse_annotated_booklet_key(adoc)
                    if len(k) >= 3:
                        return k, "answers-pdf"
                k = _parse_key_text(full, exam_ver)
                if len(k) >= 3:
                    return k, "answers-pdf"
    p1 = exam_doc[0].get_text()
    m_inline = re.search(r"Answer\s*Key\s*:(.*?)(?:\n\s*1\.\s+|\Z)", p1, re.S | re.I)
    if m_inline:
        k = _parse_key_text(m_inline.group(1), exam_ver)
        if len(k) >= 3:
            return k, "exam-pdf"
    if _count_correct_markers(exam_doc) >= 5:
        k = _parse_annotated_booklet_key(exam_doc)
        if len(k) >= 5:
            return k, "exam-pdf"
    if sol_path and sol_path.exists():
        with pdf.open(sol_path) as sdoc:
            s1 = sdoc[0].get_text()
            if re.search(r"ANSWERS\s+(?:FOR|TO)|Answer\s*Key", s1, re.I):
                k = _parse_key_text(s1[:1200], exam_ver)
                if len(k) >= 3:
                    return k, "solutions-pdf"
    return {}, None


def _is_cover_page(page_text: str) -> bool:
    has_cover = bool(re.search(
        r"scantron|recitation|PUID|TA['’]s Name|Exam Policies|EXAM INSTRUCTIONS|#2 pencil",
        page_text, re.I,
    ))
    has_choices = bool(re.search(r"(?:^|\n)\s*(?:⃝\s*A|\(A\)|A[.)])(?=\s|$|[^a-zA-Z])", page_text))
    return has_cover and not has_choices


def _page_lines_simple(page) -> list[tuple[pdf.Rect, str]]:
    out = []
    for blk in page.get_text("dict")["blocks"]:
        if blk["type"] != 0:
            continue
        for line in blk["lines"]:
            t = re.sub(r"[\x00-\x1f\x7f]+", " ", "".join(s["text"] for s in line["spans"])).strip()
            rect = pdf.Rect(line["bbox"])
            if t and not (rect.y0 > page.rect.height * .89 and (t.isdigit() or re.fullmatch(r"Page\s+\d+", t, re.I))):
                out.append((rect, t))
    out.sort(key=lambda item: (item[0].y0, item[0].x0))
    return out


def extract_problems(doc, exam: dict, answer_key: dict[str, str], slug: str) -> tuple[bool, list[dict]]:
    text_pages = sum(1 for p in doc if len(p.get_text().strip()) > 40)
    has_text = text_pages >= max(1, int(len(doc) * 0.5))
    if not has_text:
        return False, []

    start_pi = 0
    while start_pi < min(3, len(doc) - 1) and _is_cover_page(doc[start_pi].get_text()):
        # Free-response exams put DIRECTIONS and Question 1 on Page 1 with no "1." on later pages.
        if start_pi == 0 and any(
            r.x0 < 145 and not DIR_LINE.search(t) and (m := Q_START.match(t)) and int(m.group(1)) == 1
            for r, t in _page_lines_simple(doc[0])
        ) and not any(
            r.x0 < 145 and not DIR_LINE.search(t) and (m := Q_START.match(t)) and int(m.group(1)) == 1
            for pi in range(1, min(4, len(doc)))
            for r, t in _page_lines_simple(doc[pi])
        ):
            break
        start_pi += 1

    # Gather candidate numbered headings in order across question pages
    candidates = []
    page_lines_cache = {}
    for pi in range(start_pi, len(doc)):
        pg = doc[pi]
        lines = _page_lines_simple(pg)
        page_lines_cache[pi] = lines
        for rect, text in lines:
            if rect.x0 < 145:
                if pi == start_pi and DIR_LINE.search(text):
                    continue
                m = Q_START.match(text)
                if not m and exam["id"] == "16600fe-s2004" and text.startswith("8 By "):
                    m = re.match(r"^(8)\s+", text)
                if m:
                    num = int(m.group(1))
                    if 1 <= num <= 45:
                        candidates.append((pi, num, rect.x0, rect.y0, text))

    # Build clean monotonic sequence 1, 2, 3, ...
    selected = []
    # Find index of best "1." (prefer one whose page has choices if multiple 1s)
    ones = [i for i, c in enumerate(candidates) if c[1] == 1]
    if not ones:
        return True, []
    start_idx = ones[0]
    for i in ones:
        pi = candidates[i][0]
        if any(CHOICE_LINE.match(t) for _, t in page_lines_cache[pi]):
            start_idx = i
            break

    expected = 1
    idx = start_idx
    while idx < len(candidates):
        pi, num, x0, y0, txt = candidates[idx]
        if num == expected:
            selected.append((pi, num, y0))
            expected += 1
            idx += 1
            continue
        # Check if expected was skipped in PDF text and expected+1 is next
        if num == expected + 1:
            ahead = [j for j in range(idx + 1, min(len(candidates), idx + 6)) if candidates[j][1] == expected]
            if not ahead:
                selected.append((pi, num, y0))
                expected = num + 1
        idx += 1

    if not selected:
        return True, []

    problems = []
    for k, (pi, num, top) in enumerate(selected):
        pg = doc[pi]
        w, h = pg.rect.width, pg.rect.height
        bottom = h * 0.97
        if k + 1 < len(selected) and selected[k + 1][0] == pi:
            bottom = max(top + 12, selected[k + 1][2] - 5)
        region = pdf.Rect(0, max(0, top - 6), w, min(h, bottom))
        lines = [(r, t) for r, t in page_lines_cache[pi] if region.contains((r.tl + r.br) / 2)]

        # Quick graphic detection inside region
        has_img = any(region.intersects(pdf.Rect(info["bbox"])) for info in pg.get_image_info()
                      if info["width"] > 32 and info["height"] > 32)
        has_draw = False
        if not has_img:
            try:
                has_draw = any(region.intersects(r) for r in pg.cluster_drawings(x_tolerance=6, y_tolerance=6)
                               if r.width >= 35 and r.height >= 17)
            except Exception:
                has_draw = False

        # Extract basic choices text for metadata
        choices = []
        seen_c = set()
        for r, t in lines:
            if r.x0 >= 36:
                matches = list(INLINE_CHOICE.finditer(t))
                if not matches:
                    continue
                if matches[0].start() != 0 and not t[:matches[0].start()].isspace():
                    continue
                for idx_m, cm in enumerate(matches):
                    lbl = next(g for g in cm.groups() if g).upper()
                    end_pos = matches[idx_m + 1].start() if idx_m + 1 < len(matches) else len(t)
                    opt_txt = t[cm.end():end_pos].strip()
                    if lbl not in seen_c:
                        seen_c.add(lbl)
                        choices.append({"label": lbl, "text": opt_txt})

        q_type = "multiple-choice" if len(choices) >= 4 else "free-response"
        prompt_text = "\n".join(t for r, t in lines if not (r.x0 >= 36 and CHOICE_LINE.match(t)))
        crop_box = [0, round(h - region.y1, 2), round(w, 2), round(h - region.y0, 2)]
        problems.append({
            "id": f"{exam['id']}-p{num:02d}",
            "examId": exam["id"],
            "examLabel": exam["label"],
            "term": exam["term"],
            "year": exam["year"],
            "examType": exam["examType"],
            "problemNumber": num,
            "questionType": q_type,
            "hasGraphic": bool(has_img or has_draw),
            "page": pi + 1,
            "pageWidth": round(w, 2),
            "pageHeight": round(h, 2),
            "cropBox": crop_box,
            "problemPdf": None,
            "examPdf": exam["examPdf"],
            "promptText": prompt_text,
            "choices": choices,
            "correctAnswer": answer_key.get(str(num)),
        })
    return True, problems


def process_course(course: str, root: Path, skip_download: bool = False, workers: int = 8) -> dict:
    slug = course.lower()
    course_dir = ARCHIVE_ROOT / slug
    if skip_download and (course_dir / "download_index.json").exists():
        entries = json.loads((course_dir / "download_index.json").read_text(encoding="utf-8"))
    else:
        entries = parse_archive_html(course)
        tasks = []
        for entry in entries:
            exam_name = Path(urllib.parse.urlparse(entry["examSourceUrl"]).path).name
            entry["examPdf"] = f"assets/exams/{slug}/raw/{exam_name}"
            tasks.append((entry["examSourceUrl"], root / entry["examPdf"]))
            if entry["ansSourceUrl"]:
                ans_name = Path(urllib.parse.urlparse(entry["ansSourceUrl"]).path).name
                entry["answersPdf"] = f"assets/exams/{slug}/answers/{ans_name}"
                tasks.append((entry["ansSourceUrl"], root / entry["answersPdf"]))
            else:
                entry["answersPdf"] = None
            if entry["solSourceUrl"]:
                sol_name = Path(urllib.parse.urlparse(entry["solSourceUrl"]).path).name
                entry["solutionsPdf"] = f"assets/exams/{slug}/solutions/{sol_name}"
                tasks.append((entry["solSourceUrl"], root / entry["solutionsPdf"]))
            else:
                entry["solutionsPdf"] = None
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            list(pool.map(lambda item: download_file(*item), tasks))
        course_dir.mkdir(parents=True, exist_ok=True)
        (course_dir / "download_index.json").write_text(
            json.dumps(entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )

    exams_out = []
    problems_out = []
    keys_found = 0
    digital_count = 0
    for entry in entries:
        exam_pdf_rel = entry["examPdf"]
        answers_pdf_rel = entry["answersPdf"]
        solutions_pdf_rel = entry["solutionsPdf"]
        exam_path = root / exam_pdf_rel
        ans_path = (root / answers_pdf_rel) if answers_pdf_rel else None
        sol_path = (root / solutions_pdf_rel) if solutions_pdf_rel else None

        with pdf.open(exam_path) as doc:
            raw_correct = _count_correct_markers(doc)
        if raw_correct >= 5:
            sol_correct = 0
            if sol_path and sol_path.exists():
                with pdf.open(sol_path) as sdoc:
                    sol_correct = _count_correct_markers(sdoc)
            if sol_path and sol_path.exists() and sol_correct == 0:
                answers_pdf_rel = answers_pdf_rel or exam_pdf_rel
                exam_pdf_rel = solutions_pdf_rel
                solutions_pdf_rel = None
                ans_path = root / answers_pdf_rel
                exam_path = root / exam_pdf_rel
                sol_path = None
            else:
                clean_rel = f"assets/exams/{slug}/clean/{exam_path.name}"
                _make_clean_exam_pdf(exam_path, root / clean_rel)
                with pdf.open(exam_path) as orig_doc:
                    answer_key, provenance = extract_answer_key(entry["id"], orig_doc, ans_path, sol_path)
                exam_pdf_rel = clean_rel
                exam_path = root / clean_rel

        with pdf.open(exam_path) as doc:
            if raw_correct < 5 or (answers_pdf_rel and ans_path and ans_path.exists()):
                answer_key, provenance = extract_answer_key(entry["id"], doc, ans_path, sol_path)
            if answer_key:
                keys_found += 1
            entry_for_extract = {**entry, "examPdf": exam_pdf_rel}
            has_text, problems = extract_problems(doc, entry_for_extract, answer_key, slug)
            if has_text:
                digital_count += 1
            exam_rec = {
                "id": entry["id"],
                "course": course,
                "label": entry["label"],
                "term": entry["term"],
                "year": entry["year"],
                "examType": entry["examType"],
                "hasTextLayer": has_text,
                "pageCount": len(doc),
                "problemCount": len(problems),
                "examPdf": exam_pdf_rel,
                "answersPdf": answers_pdf_rel,
                "solutionsPdf": solutions_pdf_rel,
                "answerKey": answer_key,
                **({"answerKeyProvenance": provenance} if provenance else {}),
                "sourceUrl": entry["examSourceUrl"],
                "answersSourceUrl": entry["ansSourceUrl"],
                "solutionsSourceUrl": entry["solSourceUrl"],
                "problems": [
                    {
                        "id": p["id"],
                        "problemNumber": p["problemNumber"],
                        "page": p["page"],
                        "cropBox": p["cropBox"],
                        "questionType": p["questionType"],
                        "correctAnswer": p["correctAnswer"],
                    }
                    for p in problems
                ],
            }
            exams_out.append(exam_rec)
            problems_out.extend(problems)

    (course_dir / "exams.json").write_text(json.dumps(exams_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (course_dir / "problems.json").write_text(json.dumps(problems_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    info = COURSE_INFO[course]
    (course_dir / "README.md").write_text(
        f"# {course[:2]} {course[2:]} Past Exam Archive (Purdue University)\n\n"
        f"Archive of **{len(exams_out)}** Purdue {course} ({info['title']}) past exams from "
        f"`{BASE_URL}oldexams.php?course={course}`.\n\n"
        f"- `raw/` — All {len(exams_out)} original exam PDFs.\n"
        f"- `answers/` — Official Purdue answer keys.\n"
        f"- `solutions/` — Official worked solutions where published.\n"
        f"- `exams.json`, `problems.json`, `reader.json` — Extracted manifests and question-by-question reader index ({len(problems_out)} extracted problems across {digital_count} text-layer exams; scanned PDFs run in full-exam PDF + answer sheet mode).\n",
        encoding="utf-8",
    )
    return {
        "course": course,
        "exams": len(exams_out),
        "digital": digital_count,
        "scanned": len(exams_out) - digital_count,
        "keys_found": keys_found,
        "problems": len(problems_out),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--courses", nargs="+", default=["MA26100", "MA16100", "MA16200"])
    parser.add_argument("--skip-download", action="store_true")
    parser.add_argument("--workers", type=int, default=8)
    args = parser.parse_args()
    root = Path.cwd()
    for course in args.courses:
        print(json.dumps(process_course(course.upper(), root, skip_download=args.skip_download, workers=args.workers)))


if __name__ == "__main__":
    main()
