import {
  PDFDocument, StandardFonts, LineCapStyle, LineJoinStyle, degrees, rgb, pushGraphicsState, popGraphicsState,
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

function markAnswer(page, answer, viewport, font) {
  const point = (x, y) => viewport.convertToPdfPoint(x, y);
  const color = rgb(.13, .28, .22);
  if (answer.marker) {
    const [left, top, right, bottom] = answer.marker;
    const [x, y] = point((left + right) / 2, (top + bottom) / 2);
    const [x0, y0] = point(left, top);
    const [x1, y1] = point(right, bottom);
    page.drawEllipse({
      x, y,
      xScale: Math.abs(x1 - x0) / 2 + 2,
      yScale: Math.abs(y1 - y0) / 2 + 2,
      borderColor: color,
      borderWidth: 1.4
    });
  } else if (answer.region) {
    // Some scans have a question location without individual choice locations.
    const [x, y] = point(8, Math.min(viewport.height - 9, answer.region[1] + 8));
    const [nextX, nextY] = point(9, Math.min(viewport.height - 9, answer.region[1] + 8));
    const label = answer.number + ": " + answer.answer;
    const size = 9;
    const rotate = degrees(Math.atan2(nextY - y, nextX - x) * 180 / Math.PI);
    const width = font.widthOfTextAtSize(label, size);
    page.drawRectangle({ x, y, width: width + 4, height: size + 2, color: rgb(1, 1, 1), rotate });
    page.drawText(label, { x, y, font, size, color, rotate });
  }
}

async function addAnswers(document, title, answers) {
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const alphabet = new Set(font.getCharacterSet());
  const canvas = window.document.createElement("canvas");
  const width = 414;
  const lineHeight = 16;
  canvas.width = width * 3;
  canvas.height = lineHeight * 3;
  const context = canvas.getContext("2d");
  context.scale(3, 3);
  context.font = "11px Arial, sans-serif";
  const pageHeader = () => {
    const page = document.addPage([612, 792]);
    page.drawText("Saved answers", { x: 48, y: 736, size: 20, font: bold });
    page.drawText(title, { x: 48, y: 710, size: 11, font });
    page.drawText("Question", { x: 48, y: 678, size: 10, font: bold });
    page.drawText("Your answer", { x: 145, y: 678, size: 10, font: bold });
    return page;
  };
  let page = pageHeader();
  let y = 654;
  for (const { number, answer } of answers) {
    const lines = [];
    for (const paragraph of answer.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
      let line = "";
      for (const symbol of paragraph) {
        if (context.measureText(line + symbol).width > width - 2) {
          const space = line.lastIndexOf(" ");
          lines.push(space > 0 ? line.slice(0, space) : line);
          line = space > 0 ? line.slice(space + 1) : "";
        }
        line += symbol;
      }
      lines.push(line);
    }
    for (const [index, line] of lines.entries()) {
      const newPage = y < 48;
      if (newPage) {
        page = pageHeader();
        y = 654;
      }
      if (!index || newPage) page.drawText(String(number), { x: 48, y, size: 11, font });
      if ([...line].every(symbol => alphabet.has(symbol.codePointAt(0)))) {
        page.drawText(line, { x: 145, y, size: 11, font });
      } else {
        // Preserve symbols outside Helvetica's character set, such as Greek letters.
        context.clearRect(0, 0, width, lineHeight);
        context.fillText(line, 0, 12);
        const image = await document.embedPng(canvas.toDataURL("image/png"));
        page.drawImage(image, { x: 145, y: y - 4, width, height: lineHeight });
      }
      y -= lineHeight;
    }
    y -= 4;
  }
}

async function addQuestionWork(document, title, questionWork) {
  const font = await document.embedFont(StandardFonts.Helvetica);
  const headingFont = await document.embedFont(StandardFonts.HelveticaBold);
  for (const work of questionWork) {
    const page = document.addPage([612, 792]);
    page.drawText("Question " + work.label + " - handwritten work", { x: 48, y: 742, size: 16, font: headingFont });
    const source = work.page ? title + " / Original PDF page " + work.page : title;
    page.drawText(source, { x: 48, y: 721, size: 11, font });
    const aspect = work.aspect > 0 ? work.aspect : 516 / 650;
    const width = Math.min(516, 650 * aspect);
    const height = width / aspect;
    const left = (612 - width) / 2;
    page.drawRectangle({ x: left, y: 699 - height, width, height, borderWidth: .5, borderColor: rgb(.85, .85, .85) });
    drawInk(page, work.strokes, ([x, y]) => [left + x / 1000 * width, 699 - y / 1000 * height]);
  }
}

export async function exportExamPdf({ source, signal, title, drawings, questionWork = [], scrapPages, scrapSize, loadPage, answers }) {
  const response = await fetch(source, { signal });
  if (!response.ok) throw new Error("Could not load the original exam PDF.");
  const document = await PDFDocument.load(await response.arrayBuffer());
  const pages = document.getPages();
  const marksByPage = new Map();
  for (const answer of answers) {
    if (!answer.page || (!answer.marker && !answer.region)) continue;
    if (!marksByPage.has(answer.page)) marksByPage.set(answer.page, []);
    marksByPage.get(answer.page).push(answer);
  }
  const markFont = marksByPage.size ? await document.embedFont(StandardFonts.HelveticaBold) : undefined;
  for (const [index, page] of pages.entries()) {
    const strokes = drawings[index + 1];
    const marks = marksByPage.get(index + 1) ?? [];
    if (!strokes?.length && !marks.length) continue;
    const pdfPage = await loadPage(index + 1);
    const viewport = pdfPage.getViewport({ scale: 1 });
    drawInk(page, strokes ?? [], ([x, y]) => viewport.convertToPdfPoint(x, y));
    for (const answer of marks) markAnswer(page, answer, viewport, markFont);
  }
  const [width, height] = scrapSize;
  const orderedScraps = scrapPages.map((afterPage, i) => ({ afterPage, number: pages.length + i + 1 }))
    .sort((a, b) => a.afterPage - b.afterPage || a.number - b.number);
  orderedScraps.forEach(({ afterPage, number }, offset) => {
    const page = document.insertPage(afterPage + offset, [width, height]);
    drawInk(page, drawings[number] ?? [], ([x, y]) => [x, height - y]);
  });
  if (answers.length) await addAnswers(document, title, answers);
  if (questionWork.length) await addQuestionWork(document, title, questionWork);
  return document.save();
}
