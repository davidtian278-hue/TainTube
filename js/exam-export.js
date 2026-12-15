import {
  PDFDocument, StandardFonts, LineCapStyle, LineJoinStyle, rgb, pushGraphicsState, popGraphicsState,
  setStrokingColor, setLineWidth, setLineCap, setLineJoin, moveTo, lineTo, stroke as paintStroke
} from "../assets/vendor/pdf-lib/pdf-lib.esm.min.js";

const inkColors = {
  default: "#214737",
  graphite: "#222222",
  black: "#080808",
  blue: "#215db4",
  red: "#b3323b",
  purple: "#7037a6",
  orange: "#af520a",
  // White ink needs contrast on the original paper in the downloaded PDF.
  white: "#102e55"
};

function drawInk(page, strokes, toPdfPoint) {
  for (const drawing of strokes) {
    const points = (drawing.points ?? drawing).map(toPdfPoint);
    if (!points.length) continue;
    const width = drawing.width ?? 2.8;
    const hex = /^#[0-9a-f]{6}$/i.test(drawing.color) ? drawing.color : inkColors[drawing.color] ?? inkColors.default;
    const color = rgb(...hex.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255));
    const [first, ...rest] = points;
    if (!rest.length) {
      const [x, y] = first;
      page.drawCircle({ x, y, size: width / 2, color });
      continue;
    }
    page.pushOperators(pushGraphicsState(), setStrokingColor(color), setLineWidth(width),
      setLineCap(LineCapStyle.Round), setLineJoin(LineJoinStyle.Round), moveTo(...first),
      ...rest.map(point => lineTo(...point)), paintStroke(), popGraphicsState());
  }
}

async function addResults(document, title, results, keyKind) {
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const grades = results.filter(row => row.grade);
  const correct = grades.filter(row => row.grade === "Correct").length;
  const score = grades.length ? correct + " / " + grades.length + " correct" : "Submitted for review";
  const columns = [48, 145, 292, 450];
  const perPage = 33;
  for (let offset = 0; offset < Math.max(1, results.length); offset += perPage) {
    const page = document.addPage([612, 792]);
    page.drawText("Submitted answers", { x: 48, y: 736, size: 20, font: bold });
    page.drawText(title + "  |  " + score, { x: 48, y: 710, size: 11, font });
    if (keyKind === "unofficial") {
      page.drawText("The unofficial answer key may contain errors.", { x: 48, y: 690, size: 10, font });
    }
    if (!results.length) continue;
    ["Question", "Your answer", "Correct answer", "Result"].forEach((label, i) =>
      page.drawText(label, { x: columns[i], y: 663, size: 10, font: bold }));
    results.slice(offset, offset + perPage).forEach((row, i) => {
      [String(row.number), row.answer || "-", row.correct || "-", row.grade || "Ungraded"].forEach((value, column) =>
        page.drawText(value, { x: columns[column], y: 642 - i * 18, size: 10, font }));
    });
  }
}

export async function exportExamPdf({ source, signal, title, drawings, scrapPages, scrapSize, loadPage, results, keyKind }) {
  const response = await fetch(source, { signal });
  if (!response.ok) throw new Error("Could not load the original exam PDF.");
  const document = await PDFDocument.load(await response.arrayBuffer());
  const pages = document.getPages();
  for (const [index, page] of pages.entries()) {
    const strokes = drawings[index + 1];
    if (!strokes?.length) continue;
    const pdfPage = await loadPage(index + 1);
    const viewport = pdfPage.getViewport({ scale: 1 });
    drawInk(page, strokes, ([x, y]) => viewport.convertToPdfPoint(x, y));
  }
  const [width, height] = scrapSize;
  for (let i = 1; i <= scrapPages; i++) {
    const page = document.addPage([width, height]);
    drawInk(page, drawings[pages.length + i] ?? [], ([x, y]) => [x, height - y]);
  }
  await addResults(document, title, results, keyKind);
  return document.save();
}
