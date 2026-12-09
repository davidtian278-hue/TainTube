(function () {
  const ink = "#242424";
  const accent = "#28649c";
  const light = "#b8b8b8";
  const G = 80000; // Steel shear modulus, MPa
  const L = 1000; // Shaft length, mm
  const exaggeration = 6;

  function line(c, x, y, u, v, color, width = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }

  function label(c, x, y, text, size = 13) {
    c.fillStyle = ink;
    c.font = window.ConceptFramework.canvasFont(size);
    c.textAlign = "center";
    c.fillText(text, x, y);
  }

  function shaft(c, radius, twist, boreRatio) {
    const start = 30, end = 249, y = 96;
    const depth = radius * 0.33;
    label(c, 140, 20, "Shaft twist", 15);
    for (let offset = -48; offset < 55; offset += 9) {
      line(c, start - 8, y + offset + 6, start, y + offset, light);
    }
    line(c, start, y - 52, start, y + 55, ink, 2);
    c.fillStyle = "#f4f5f6";
    c.fillRect(start, y - radius, end - start, 2 * radius);
    for (let strand = -5; strand <= 5; strand++) {
      c.beginPath();
      let visible = false;
      for (let i = 0; i <= 64; i++) {
        const t = i / 64;
        const a = strand * Math.PI / 5 + t * twist;
        if (Math.cos(a) <= 0) { visible = false; continue; }
        const x = start + t * (end - start) - depth * Math.cos(a);
        const v = y + radius * Math.sin(a);
        if (x < start) continue;
        if (visible) c.lineTo(x, v);
        else c.moveTo(x, v);
        visible = true;
      }
      c.strokeStyle = strand === 0 ? accent : light;
      c.lineWidth = strand === 0 ? 2.5 : 1;
      c.stroke();
    }
    for (const side of [-1, 1]) line(c, start, y + side * radius, end, y + side * radius, ink);
    function face(scale, fill) {
      c.beginPath();
      c.ellipse(end, y, depth * scale, radius * scale, 0, 0, 2 * Math.PI);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = ink;
      c.lineWidth = 1;
      c.stroke();
    }
    face(1, "#e5ebf0");
    if (boreRatio) face(boreRatio, "white");
    line(c, end - depth * boreRatio * Math.cos(twist), y + radius * boreRatio * Math.sin(twist),
      end - depth * Math.cos(twist), y + radius * Math.sin(twist), accent, 2.5);
    label(c, 140, 171, "Fixed at left · twist shown at 6×");
  }

  function arrow(c, x, y, dx, dy) {
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const u = dx / length, v = dy / length;
    const tipX = x + dx, tipY = y + dy;
    const head = Math.min(5, length * 0.34);
    line(c, x, y, tipX, tipY, accent, 1.6);
    for (const side of [-1, 1]) {
      line(c, tipX, tipY, tipX - head * (u + side * v * 0.6),
        tipY - head * (v - side * u * 0.6), accent, 1.6);
    }
  }

  function section(c, ratio, stress, torque, angle) {
    const x = 126, y = 96, radius = 53;
    const rise = 58 * torque / 500;
    label(c, 140, 20, "Shear stress at the free end", 15);
    const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(1, "rgba(40,100,156," + Math.min(1, stress / 110) + ")");
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    if (ratio) {
      c.moveTo(x + radius * ratio, y);
      c.arc(x, y, radius * ratio, 0, Math.PI * 2, true);
    }
    c.fillStyle = gradient;
    c.fill("evenodd");
    c.lineWidth = 1;
    c.strokeStyle = ink;
    c.stroke();
    line(c, x, y, x + radius, y, light);
    if (rise) {
      line(c, x + radius * ratio, y - rise * ratio, x + radius, y - rise, accent);
      for (let i = 0; i <= 4; i++) {
        const r = ratio + (1 - ratio) * i / 4;
        arrow(c, x + radius * r, y, 0, -rise * r);
      }
      for (const r of [ratio, 1]) {
        if (!r) continue;
        arrow(c, x, y - radius * r, -rise * r, 0);
        arrow(c, x - radius * r, y, 0, rise * r);
        arrow(c, x, y + radius * r, rise * r, 0);
      }
    }
    label(c, x + radius + 21, y - rise, "τ(r)");
    label(c, 140, 170, "Surface stress   " + stress.toFixed(1) + " MPa");
    label(c, 140, 185, "Angle of twist   " + angle.toFixed(2) + "°");
  }

  window.ConceptFramework.register({
    id: "torsion-circular-shafts", subject: "Statics", topic: "Stress & Bending",
    title: "Torsion of Circular Shafts", category: "engineering", status: "interactive",
    worksheet: "assets/worksheets/statics-7-3-practice-worksheet.pdf",
    summary: "An applied torque twists the shaft, turning one cross section relative to the next. For the same angle of twist, a point farther from the center moves through a longer arc. That extra movement produces more shear strain, so in the elastic range, shear stress increases linearly with radius and is greatest at the outer surface.",
    formula: "\\begin{gathered}\\tau(\\rho)=\\frac{T\\rho}{J} \\qquad \\phi=\\frac{TL}{GJ}\\\\[6pt] J_{\\rm solid}=\\frac{\\pi d_o^4}{32} \\qquad J_{\\rm hollow}=\\frac{\\pi(d_o^4-d_i^4)}{32}\\end{gathered}",
    formulaText: "τ(ρ) = Tρ/J     φ = TL/(GJ)     Solid: J = πdₒ⁴/32     Hollow: J = π(dₒ⁴ − dᵢ⁴)/32",
    controls: [
      { id: "section", type: "select", label: "Cross section", value: "Solid", options: ["Solid", "Hollow"] },
      { id: "torque", label: "Applied torque", type: "range", min: -500, max: 500, step: 10, value: 300, unit: "N·m" },
      { id: "diameter", label: "Outer diameter", type: "range", min: 30, max: 80, step: 5, value: 45, unit: "mm" }
    ],
    notes: ["In the formulas for the polar moment of inertia J, dₒ is the outer diameter and dᵢ is the inner diameter. Here the hollow shaft’s inner diameter is 60% of its outer diameter. Removing the core reduces J, so the same torque produces more twist and higher surface stress. The model assumes a uniform, linearly elastic steel shaft 1 m long with shear modulus G = 80 GPa."],
    mount(ctx) {
      const stage = ctx.createCanvas(w => w < 540 ? 410 : 218);
      stage.canvas.setAttribute("role", "img");
      const c = stage.ctx;
      function render() {
        const { diameter, torque } = ctx.state;
        const ratio = ctx.state.section === "Hollow" ? 0.6 : 0;
        const J = Math.PI * diameter ** 4 * (1 - ratio ** 4) / 32;
        const T = torque * 1000;
        const stress = Math.abs(T) * diameter / (2 * J);
        const phi = T * L / (G * J);
        const degrees = phi * 180 / Math.PI;
        const w = stage.width, stacked = w < 540;
        const panel = stacked ? w : w / 2;
        const scale = Math.min(panel / 280, 1);
        const radius = 46 * diameter / 80;
        c.clearRect(0, 0, w, stage.height);
        function panelAt(x, y, draw) {
          c.save();
          c.translate(x + (panel - 280 * scale) / 2, y + 8);
          c.scale(scale, scale);
          draw();
          c.restore();
        }
        panelAt(0, 0, () => shaft(c, radius, phi * exaggeration, ratio));
        panelAt(stacked ? 0 : panel, stacked ? 201 : 0, () =>
          section(c, ratio, stress, torque, degrees));
        stage.canvas.setAttribute("aria-label", ctx.state.section + " shaft at " + torque + " N·m. Maximum shear stress " + stress.toFixed(1) + " MPa. Angle of twist " + degrees.toFixed(2) + " degrees.");
      }
      stage.onResize(render);
      ctx.onUpdate(render);
      render();
    }
  });
})();
