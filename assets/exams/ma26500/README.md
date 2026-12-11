# MA 26500 Past Exam Archive (Purdue University)

Structured archive of all **29** Purdue MA 26500 (Linear Algebra) past exams from `https://www.math.purdue.edu/academic/courses/oldexams.php?course=MA26500`, packaged for future UI integration across three study modes without modifying the website UI yet.

## Directory Layout

- `raw/` — All **29** original exam PDFs (`26500fe-s2007.pdf` through `26500fe-s2024.pdf`, including Exam 1, Exam 2, and Final exams).
- `answers/` — All **29** official Purdue answer key PDFs published on the archive page.
- `solutions/` — Official worked solutions PDF where published (`sol-26500fe-s2007.pdf`).
- `problems-pdf/` — **495** individual single-problem cropped vector PDFs (`<examId>-p<NN>.pdf`), clipped tightly to each problem's bounding box (`re W n`) for clean rendering and custom stitching.
- `by-concept/` — Pre-stitched minimal PDF packets sorted by MA 26500 concept (`<conceptId>.pdf`), each with compact problem headers and an answer key appended at the end.
- `exams.json` — Master manifest of all 29 exams (`id`, `label`, `term`, `year`, `examType`, `hasTextLayer`, `pageCount`, `problemCount`, `examPdf`, `answersPdf`, `solutionsPdf`, `answerKey`, `problems[]`).
- `problems.json` — Flat array of all **495** extracted problems with `promptText`, `choices`, `correctAnswer`, `page`, `cropBox` (`[x0, y0, x1, y1]`), `problemPdf`, `hasGraphic`, `primaryConceptId`, `conceptIds`, and `unit`.
- `concepts.json` — Concept index aligned with the topic IDs in `js/concepts/linear-algebra.js`, mapping each concept to its `stitchedPdf` and ordered `problemIds[]`.

## Notes for Future Integration

- **Scanned PDFs**: `26500fe-f2011`, `26500e1-f2022`, and `26500e2-f2022` have `hasTextLayer: false` (image-based PDFs) and are included with their full `raw/` PDFs and parsed `answerKey` for full-exam PDF mode. `ans-26500fe-s2023.pdf` is an image-based answer sheet (`answersPdf` is still linked).
- **Three Study Modes**:
  1. **Minimal PDF Mode**: Render `examPdf` from `raw/` via PDF.js with highlight/cross-out overlays and answer selection using `answerKey` + problem `page`/`cropBox`.
  2. **Problem-by-Problem Mode**: Render `problemPdf` (preserves exact matrices, vectors, and diagrams) alongside clickable `choices` boxes (`A`–`E`) checked against `correctAnswer`.
  3. **Concept Practice / Stitched PDFs**: Serve `by-concept/<conceptId>.pdf` directly, or stitch selected `problems-pdf/<id>.pdf` pages client-side (e.g., via `pdf-lib`).
