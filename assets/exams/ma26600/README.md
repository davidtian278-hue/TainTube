# MA 26600 Past Exam Archive (Purdue University)

Structured archive of all **30** Purdue MA 26600 (Ordinary Differential Equations) past exams from `https://www.math.purdue.edu/academic/courses/oldexams.php?course=MA26600`, packaged for future UI integration across three study modes without modifying the website UI yet.

## Directory Layout

- `raw/` — All **30** original exam PDFs (`26600fe-f2008.pdf` through `26600fe-s2024.pdf`, including Exam 1, Exam 2, and Final exams).
- `answers/` — All **16** official Purdue answer key PDFs published on the archive page.
- `problems-pdf/` — **443** individual single-problem cropped vector PDFs (`<examId>-p<NN>.pdf`), clipped tightly to each problem's bounding box (`re W n`) for clean rendering and custom stitching.
- `by-concept/` — **28** pre-stitched minimal PDF packets sorted by MA 26600 concept (`<conceptId>.pdf`), each with compact problem headers and an answer key appended at the end.
- `exams.json` — Master manifest of all 30 exams (`id`, `label`, `term`, `year`, `examType`, `hasTextLayer`, `pageCount`, `problemCount`, `examPdf`, `answersPdf`, `answerKey`, `problems[]`).
- `problems.json` — Flat array of all **443** extracted problems with `promptText`, `choices`, `correctAnswer`, `page`, `cropBox` (`[x0, y0, x1, y1]`), `problemPdf`, `hasGraphic`, `primaryConceptId`, `conceptIds`, and `unit`.
- `concepts.json` — Concept index aligned with the topic IDs in `js/concepts/differential-equations.js`, mapping each concept to its `stitchedPdf` and ordered `problemIds[]`.

## Integration Guide for Future Modes

1. **Minimal PDF Exam Mode (Scrollable PDF + Answer Selection + Highlight & Cross-Out)**
   - Load `exams.json` and render `examPdf` from `raw/` using PDF.js.
   - Overlay a minimal canvas/SVG annotation layer per page for freehand highlighting and crossing out choices (`A`–`E`), plus a synchronized answer-bubble strip using `answerKey` and each problem's `page` + `cropBox` coordinates.
   - Note: `26600fe-s2015` and `26600fe-s2019` have `hasTextLayer: false` (scanned image PDFs); they still work in full-exam PDF mode with `answerKey` (`1`–`20`), while the other 28 exams have full vector text + `problems-pdf/` slices.

2. **Problem-by-Problem Mode (Single Question + Clickable Answer Boxes + Next Button)**
   - Iterate `exam.problems` or filter `problems.json` (e.g., `questionType === "multiple-choice"`).
   - Render either `problem.problemPdf` (preserves exact LaTeX math, matrices, slope fields, and phase portraits with zero formatting loss) or `promptText` alongside clickable `choices` boxes (`A`–`E`), checking selections against `correctAnswer`.

3. **Concept Practice & Custom Stitched PDF Mode**
   - Filter `concepts.json` / `problems.json` by `primaryConceptId` or `conceptIds` (matching `js/concepts/differential-equations.js`).
   - Serve the pre-built `by-concept/<conceptId>.pdf` directly, or let the user pick specific concepts/problems and stitch `problems-pdf/<id>.pdf` pages client-side (e.g., via `pdf-lib`) into a custom minimal PDF packet.
