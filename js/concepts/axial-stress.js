(function () {
  const ink = "#242424", muted = "#656565", guide = "#cecece";
  const blue = "#28649c", rust = "#a3402f";
  const yieldStress = 250; // MPa, equal in tension and compression
  const area = d => Math.PI * d * d / 4;
  const yieldLoad = d => yieldStress * area(d) / 1000; // kN

  function text(c, x, y, value, size = 13, color = ink, align = "center") {
    c.font = window.ConceptFramework.canvasFont(size);
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y);
  }

  function line(c, x1, y1, x2, y2, color, weight = 1) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = weight;
    c.stroke();
  }

  function drawBar(c, diameter, load, stress) {
    const y = 100, r = diameter * 0.92, left = 65, right = 215;
    const direction = Math.sign(load);
    const color = load < 0 ? rust : blue;
    text(c, 140, 23, load === 0 ? "Unloaded bar" : load > 0 ? "Bar in tension" : "Bar in compression", 16);
    c.beginPath();
    c.moveTo(left, y - r);
    c.lineTo(right, y - r);
    c.ellipse(right, y, r / 3, r, 0, -Math.PI / 2, Math.PI / 2);
    c.lineTo(left, y + r);
    c.ellipse(left, y, r / 3, r, 0, Math.PI / 2, 3 * Math.PI / 2);
    c.closePath();
    c.fillStyle = "#f4f4f2";
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.3;
    c.stroke();
    c.beginPath();
    c.ellipse(right, y, r / 3, r, 0, 0, 2 * Math.PI);
    c.fillStyle = "#e4e4df";
    c.fill();
    c.stroke();

    if (direction) {
      for (const side of [-1, 1]) {
        const end = side < 0 ? left : right;
        const near = end + side * (r / 3 + 3);
        const far = near + side * (17 + Math.abs(load) / 7);
        const tip = direction > 0 ? far : near;
        line(c, near, y, far, y, color, 2);
        for (const v of [-4, 4]) line(c, tip, y, tip - direction * side * 7, y + v, color, 2);
      }
    }
    text(c, 140, 152, "Diameter  " + diameter + " mm", 13, muted);
    text(c, 140, 187, "σ = " + stress.toFixed(1) + " MPa", 17);
    text(c, 140, 209, "Cross-sectional area  " + area(diameter).toFixed(1) + " mm²", 12, muted);
  }

  function drawYieldMap(c, diameter, load) {
    const force = Math.abs(load), capacity = yieldLoad(diameter);
    const x = d => 40 + (d - 10) * 10.7;
    const y = f => 153 - f * 0.55;
    text(c, 140, 23, "First yield", 16);
    text(c, 40, 44, "Load magnitude (kN)", 12, muted, "left");

    // The shaded region contains loads above the first-yield capacity.
    c.beginPath();
    c.moveTo(x(10), y(180));
    c.lineTo(x(30), y(180));
    for (let d = 30; d >= 10; d -= 0.25) c.lineTo(x(d), y(yieldLoad(d)));
    c.closePath();
    c.fillStyle = "#f7eae5";
    c.fill();
    for (const f of [0, 90, 180]) {
      line(c, x(10), y(f), x(30), y(f), guide);
      text(c, 34, y(f) + 4, String(f), 11, muted, "right");
    }
    c.beginPath();
    for (let d = 10; d <= 30; d += 0.25) {
      if (d === 10) c.moveTo(x(d), y(yieldLoad(d)));
      else c.lineTo(x(d), y(yieldLoad(d)));
    }
    c.strokeStyle = rust;
    c.lineWidth = 1.7;
    c.stroke();
    text(c, 48, 74, "Above yield", 11, rust, "left");
    for (const d of [10, 20, 30]) text(c, x(d), 168, String(d), 11, muted);
    text(c, 147, 185, "Diameter (mm)", 12, muted);
    c.beginPath();
    c.arc(x(diameter), y(force), 4.5, 0, 2 * Math.PI);
    c.fillStyle = ink;
    c.fill();
    c.strokeStyle = "white";
    c.lineWidth = 1;
    c.stroke();
    const fs = force ? (capacity / force).toFixed(2) : "∞";
    text(c, 140, 211, "Yield load  " + capacity.toFixed(1) + " kN    ·    FS  " + fs, 13);
  }

  const tensileCurves = [
    {
      name: "Mild steel",
      description: "A very typical stress–strain curve. Once the steel starts to yield, it keeps stretching at nearly constant stress. Then strain hardening kicks in, and it takes more stress to keep stretching it. Eventually, the steel thins in one spot and breaks.",
      elastic: [[35, 142], [56, 89]],
      plateauEnd: [92, 89],
      plastic: [[92, 89], [112, 89], [148, 29], [183, 29]],
      necking: [[183, 29], [218, 29], [240, 43], [258, 62]]
    },
    {
      name: "Rubber",
      description: "Rubber can stretch well beyond its original length and still spring back. It gets harder to stretch as you pull it farther, and eventually it snaps.",
      elastic: [[35, 142], [112, 126], [204, 142], [238, 35]]
    },
    {
      name: "Glass",
      description: "Glass stretches a little when you pull on it. Then it breaks with almost no permanent stretching.",
      elastic: [[35, 142], [83, 39]]
    }
  ];

  function drawTensileCurve(c, material) {
    line(c, 35, 142, 269, 142, muted);
    line(c, 35, 142, 35, 18, muted);
    text(c, 152, 164, "Strain", 12, muted);
    text(c, 8, 15, "Stress", 12, muted, "left");

    if (material.plateauEnd) line(c, ...material.elastic.at(-1), ...material.plateauEnd, rust, 2.5);
    const segments = [[material.elastic, blue], [material.plastic, rust], [material.necking, muted]];
    for (const [points, color] of segments) {
      if (!points) continue;
      c.beginPath();
      c.moveTo(...points[0]);
      if (points.length === 2) c.lineTo(...points[1]);
      else c.bezierCurveTo(...points[1], ...points[2], ...points[3]);
      c.strokeStyle = color;
      c.lineWidth = 2.5;
      c.stroke();
    }
    const [x, y] = (material.necking || material.elastic).at(-1);
    const nearRight = x > 220;
    c.beginPath();
    c.arc(x, y, 3, 0, 2 * Math.PI);
    c.fillStyle = ink;
    c.fill();
    text(c, x + (nearRight ? 6 : 11), y + 17, "Fracture", 11, ink, nearRight ? "right" : "left");
  }

  function mountTensileCurves(notes) {
    const section = document.createElement("section");
    section.className = "tensile-curves";
    const heading = document.createElement("h2");
    heading.id = "concept-stress-strain";
    heading.textContent = "Stress–strain curves in tension";
    const intro = document.createElement("p");
    intro.textContent = "Elastic means the material returns to its original length when you release the load. Plastic means some of the stretch stays. Each sketch uses its own scale.";
    const key = document.createElement("p");
    key.className = "tensile-curve-key";
    for (const [color, region] of [[blue, "Elastic"], [rust, "Plastic before necking"], [muted, "Necking"]]) {
      const item = document.createElement("span");
      item.style.setProperty("--curve-color", color);
      item.textContent = region;
      key.append(item);
    }
    const grid = document.createElement("div");
    grid.className = "tensile-curve-grid";
    for (const material of tensileCurves) {
      const figure = document.createElement("figure");
      const title = document.createElement("h3");
      title.textContent = material.name;
      const canvas = document.createElement("canvas");
      canvas.width = 560;
      canvas.height = 344;
      canvas.setAttribute("aria-hidden", "true");
      const c = canvas.getContext("2d");
      if (c) {
        c.scale(2, 2);
        drawTensileCurve(c, material);
      }
      const caption = document.createElement("figcaption");
      caption.textContent = material.description;
      figure.append(title, canvas, caption);
      grid.append(figure);
    }
    section.append(heading, intro, key, grid);
    notes.append(section);
  }

  window.ConceptFramework.register({
    id: "axial-stress-yielding", subject: "Statics", topic: "Stress & Bending",
    title: "Axial Normal Stress, Yielding & Factor of Safety", category: "engineering", status: "interactive",
    worksheet: "assets/worksheets/statics-7-1-practice-worksheet.pdf",
    summary: "Pulling or pushing along a bar creates axial normal stress. Pulling stretches the bar, and pushing shortens it. The same force causes more stress in a thinner bar. Once the stress reaches the material’s yield strength, some of that change in length is permanent.",
    formula: "\\sigma = \\frac{F}{A} \\qquad A=\\frac{\\pi d^2}{4} \\qquad \\mathrm{FS}=\\frac{\\sigma_y}{|\\sigma|}",
    formulaText: "σ = F/A     A = πd²/4     FS = σᵧ/|σ|",
    controls: [
      { id: "load", label: "Axial load", type: "range", min: -180, max: 180, step: 1, value: 50, unit: "kN" },
      { id: "diameter", label: "Bar diameter", type: "range", min: 10, max: 30, step: 1, value: 20, unit: "mm" }
    ],
    notes: [
      "Say a steel rod is under 125 MPa of tension and starts to yield at 250 MPa. The factor of safety against yielding is 2 because the stress would have to double before the rod starts to yield.",
      "Engineers use this margin because real loads can be higher than expected and material strength can vary. How much margin they need depends on what the part is used for.",
      "The bar in this visual yields at 250 MPa in tension or compression. The stress calculation uses the bar’s original cross-sectional area."
    ],
    mountNotes: mountTensileCurves,
    mount(ctx) {
      const stage = ctx.createCanvas(w => w < 540 ? 446 : 232);
      stage.canvas.setAttribute("role", "img");
      function render() {
        const { load, diameter } = ctx.state;
        const stress = load * 1000 / area(diameter);
        const stacked = stage.width < 540;
        const width = stacked ? stage.width : stage.width / 2;
        const scale = Math.min(1, width / 280);
        const c = stage.ctx;
        c.clearRect(0, 0, stage.width, stage.height);
        c.save();
        c.translate((width - 280 * scale) / 2, 4);
        c.scale(scale, scale);
        drawBar(c, diameter, load, stress);
        c.translate(stacked ? 0 : width / scale, stacked ? 221 / scale : 0);
        drawYieldMap(c, diameter, load);
        c.restore();
        const fs = load ? (yieldLoad(diameter) / Math.abs(load)).toFixed(2) : "infinite";
        stage.canvas.setAttribute("aria-label", diameter + " mm bar under " + load + " kN. Axial stress " + stress.toFixed(1) + " MPa. Yield load " + yieldLoad(diameter).toFixed(1) + " kN. Factor of safety " + fs + ".");
      }
      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
