(() => {
  const gamma = 1.4;
  const gasConstant = 287;
  const cv = gasConstant / (gamma - 1);
  const ambientPressure = 101325;
  const intakeTemperature = 300;
  const bore = 0.080;
  const stroke = 0.080;
  const rod = 0.130;
  const pistonArea = Math.PI * (bore / 2) ** 2;
  const displacement = pistonArea * stroke;
  const radians = Math.PI / 180;
  const strokes = [
    ["Intake", "The intake valve opens. The descending piston draws a fresh charge into the cylinder.", "#d8eeed"],
    ["Compression", "Both valves close. The rising piston squeezes the trapped charge, raising its pressure and temperature.", "#f4e5b9"],
    ["Power", "The spark starts combustion near the top. The expanding gas pushes the piston down and turns the crank.", "#f5c3a1"],
    ["Exhaust", "The exhaust valve opens. The rising piston pushes out the burned gas.", "#e3e4e7"]
  ];

  function buildCycle(ratio, heat, rpm) {
    const clearance = displacement / (ratio - 1);
    const fullVolume = clearance + displacement;
    const mass = ambientPressure * fullVolume / (gasConstant * intakeTemperature);
    const t2 = intakeTemperature * ratio ** (gamma - 1);
    const t3 = t2 + heat / cv;
    const p3 = mass * gasConstant * t3 / clearance;
    const efficiency = 1 - ratio ** (1 - gamma);
    const work = mass * heat * efficiency;
    const expansion = (volume) => p3 * (clearance / volume) ** gamma;
    const compression = (volume) => ambientPressure * (fullVolume / volume) ** gamma;

    function state(angle) {
      const phase = Math.min(3, Math.floor(angle / 180));
      const theta = angle * radians;
      const a = stroke / 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      const reach = Math.sqrt(rod ** 2 - (a * sin) ** 2);
      const travel = a * (1 - cos) + rod - reach;
      const volume = clearance + pistonArea * travel;
      const pressure = phase === 1 ? compression(volume)
        : phase === 2 ? expansion(volume)
        : ambientPressure;
      const travelPerRad = a * sin + a ** 2 * sin * cos / reach;
      const torque = pressure === ambientPressure ? 0 : (pressure - ambientPressure) * pistonArea * travelPerRad;
      return { phase, travel, theta, volume, pressure, torque };
    }

    return {
      clearance, fullVolume, p3, efficiency, work, expansion, compression, state,
      meanTorque: work / (4 * Math.PI),
      power: work * rpm / 120
    };
  }

  const engineDiagram = `
    <svg class="otto-engine" viewBox="0 0 360 465" role="img"
      aria-label="Animated cutaway showing the piston, connecting rod, crank, intake valve and exhaust valve">
      <path class="otto-intake-port" d="M 45 59 H 132 V 83" />
      <path class="otto-exhaust-port" d="M 315 59 H 228 V 83" />
      <text x="44" y="42">Intake valve</text>
      <text x="316" y="42" text-anchor="end">Exhaust valve</text>
      <rect data-gas x="108" y="85" width="144" />
      <path class="otto-cylinder" d="M 108 275 V 83 H 119 M 145 83 H 215 M 241 83 H 252 V 275" />
      <path class="otto-cylinder-fin" d="M 99 106 h-12 m12 19 h-12 m12 19 h-12 m12 19 h-12 m12 19 h-12
        M 261 106 h12 m-12 19 h12 m-12 19 h12 m-12 19 h12 m-12 19 h12" />
      <g data-inlet class="otto-valve"><path d="M132 65 V 81 M122 82 H142" /></g>
      <g data-outlet class="otto-valve"><path d="M228 65 V 81 M218 82 H238" /></g>
      <path class="otto-plug" d="M 176 61 H 184 V 83 H 176 Z" />
      <path data-spark class="otto-spark" d="M 183 86 l-7 9 h7 l-5 9 14-13 h-9 l5-5 Z" />
      <circle data-crank class="otto-crank" cx="180" r="60" />
      <line data-rod class="otto-rod" />
      <circle data-pin class="otto-pin" r="7" />
      <g data-piston>
        <rect class="otto-piston" x="109" width="142" height="38" rx="2" />
        <path class="otto-rings" d="M 113 7 H 247 M 113 13 H 247" />
        <circle class="otto-pin" cx="180" cy="24" r="7" />
      </g>
      <circle data-main-pin class="otto-pin" cx="180" r="8" />
    </svg>`;

  const plotTemplate = (id, label, unit, xUnit) => `
    <figure class="otto-plot" data-chart="${id}">
      <figcaption><strong>${label}</strong><span data-chart-value></span></figcaption>
      <svg viewBox="0 0 430 193" role="img" aria-label="${label}">
        <path class="otto-plot-grid" d="M51 24 H409 M51 56.25 H409 M51 88.5 H409 M51 120.75 H409"/>
        <path class="otto-plot-axis" d="M51 19 V153 H411"/>
        <text x="50" y="14">${unit}</text>
        <text data-scale-top x="46" y="28" text-anchor="end"></text>
        <text data-scale-mid x="46" y="92" text-anchor="end"></text>
        <text data-scale-bottom x="46" y="157" text-anchor="end"></text>
        <text x="51" y="171" text-anchor="middle">0</text>
        <text data-scale-right x="409" y="171" text-anchor="end"></text>
        <text x="230" y="188" text-anchor="middle">${xUnit}</text>
        <path data-loop-fill class="otto-loop-fill"/>
        <path data-baseline class="otto-plot-baseline"/>
        <path data-curve class="otto-plot-curve"/>
        <path data-guide class="otto-plot-guide"/>
        <circle data-dot class="otto-plot-dot" r="4"/>
      </svg>
    </figure>`;

  function configurePlot(element, xMax, yMin, yMax, unit) {
    const x = (value) => 51 + 358 * value / xMax;
    const y = (value) => 153 - 129 * (value - yMin) / (yMax - yMin);
    element.querySelector("[data-scale-top]").textContent = yMax;
    element.querySelector("[data-scale-mid]").textContent = Number(((yMin + yMax) / 2).toFixed(1));
    element.querySelector("[data-scale-bottom]").textContent = yMin;
    element.querySelector("[data-scale-right]").textContent = xMax;
    const curve = element.querySelector("[data-curve]");
    const fill = element.querySelector("[data-loop-fill]");
    const baseline = element.querySelector("[data-baseline]");
    const guide = element.querySelector("[data-guide]");
    const dot = element.querySelector("[data-dot]");
    const reading = element.querySelector("[data-chart-value]");
    const path = (points) => points.map(([a, b], i) =>
      `${i ? "L" : "M"}${x(a).toFixed(2)} ${y(b).toFixed(2)}`
    ).join(" ");

    return {
      draw(points, datum, closed = false) {
        curve.setAttribute("d", path(points) + (closed ? " Z" : ""));
        fill.setAttribute("d", closed ? path(points) + " Z" : "");
        baseline.setAttribute("d", path(datum));
      },
      mark(horizontal, vertical) {
        dot.setAttribute("cx", x(horizontal));
        dot.setAttribute("cy", y(vertical));
        guide.setAttribute("d", `M${x(horizontal)} 153 V${y(vertical)}`);
        reading.textContent = `${(Math.abs(vertical) < 0.005 ? 0 : vertical).toFixed(2)} ${unit}`;
      }
    };
  }

  window.createFourStrokeEngine = () => {
    const project = document.createElement("div");
    project.className = "otto-project-body";
    project.innerHTML = `
      <div class="otto-motion">
        ${engineDiagram}
        <div class="otto-transport">
          <button type="button" data-play>Play cycle</button>
          <label>Crank angle <input type="range" min="0" max="720" value="0" data-angle></label>
          <span data-angle-value>0°</span>
        </div>
        <div class="otto-strokes" aria-label="Jump to a stroke">
          ${strokes.map(([name], index) => `<button type="button" data-stroke="${index}">${name}</button>`).join("")}
        </div>
        <p class="otto-stroke-note" data-stroke-note></p>
      </div>
      <div class="otto-analysis">
        <div class="otto-inputs">
          <label>Compression ratio <output data-ratio-value></output><input type="range" min="6" max="14" step="0.5" value="10" data-ratio></label>
          <label>Heat input <output data-heat-value></output><input type="range" min="300" max="1200" step="25" value="900" data-heat></label>
          <label>Engine speed <output data-rpm-value></output><input type="range" min="900" max="6000" step="100" value="3000" data-rpm></label>
        </div>
        <dl class="otto-results">
          <div><dt>Ideal efficiency</dt><dd data-efficiency></dd></div>
          <div><dt>Work per cycle</dt><dd data-work></dd></div>
          <div><dt>Mean torque</dt><dd data-mean-torque></dd></div>
          <div><dt>Ideal power</dt><dd data-power></dd></div>
        </dl>
        ${plotTemplate("pv", "Pressure–volume loop", "MPa", "Cylinder volume (cm³)")}
        ${plotTemplate("torque", "Gas torque", "N·m", "Crank angle (°)")}
        <p class="otto-explanation">Compression takes work from the crank. The hot gas gives back more during expansion. The area inside the pressure–volume loop is the net work per cycle. Raising the compression ratio increases ideal efficiency. At a fixed ratio, adding heat increases work per cycle, and raising RPM increases power by running more cycles per second.</p>
        <p class="otto-explanation">This ideal model uses an 80 mm bore and 80 mm stroke. Heat is added instantly at the top of the power stroke. Intake and exhaust are at atmospheric pressure, and the calculation leaves out friction. Playback stays slow at every RPM. <a href="https://web.mit.edu/16.unified/www/FALL/thermodynamics/notes/node26.html">MIT’s Otto-cycle notes</a></p>
      </div>`;

    const find = (name) => project.querySelector(`[data-${name}]`);
    const play = find("play");
    const slider = find("angle");
    const ratioInput = find("ratio");
    const heatInput = find("heat");
    const rpmInput = find("rpm");
    const gas = find("gas");
    const inlet = find("inlet");
    const outlet = find("outlet");
    const spark = find("spark");
    const piston = find("piston");
    const rodLine = find("rod");
    const crank = find("crank");
    const pin = find("pin");
    const mainPin = find("main-pin");
    const strokeNote = find("stroke-note");
    const strokeButtons = Array.from(project.querySelectorAll("[data-stroke]"));
    let angle = 0;
    let cycle;
    let pvPlot;
    let torquePlot;
    let activeStroke;
    let frame;
    let lastTime;

    function render() {
      const current = cycle.state(angle);
      const pixelsPerMeter = 1500;
      const tdc = 83 + cycle.clearance / pistonArea * pixelsPerMeter;
      const pistonTop = tdc + current.travel * pixelsPerMeter;
      const crankY = tdc + 24 + (rod + stroke / 2) * pixelsPerMeter;
      const pinX = 180 + Math.sin(current.theta) * 60;
      const pinY = crankY - Math.cos(current.theta) * 60;
      piston.setAttribute("transform", `translate(0 ${pistonTop})`);
      gas.setAttribute("height", pistonTop - 85);
      gas.setAttribute("fill", strokes[current.phase][2]);
      inlet.setAttribute("transform", `translate(0 ${current.phase === 0 ? 6 : 0})`);
      outlet.setAttribute("transform", `translate(0 ${current.phase === 3 ? 6 : 0})`);
      spark.style.visibility = angle >= 360 && angle < 370 ? "visible" : "hidden";
      crank.setAttribute("cy", crankY);
      mainPin.setAttribute("cy", crankY);
      pin.setAttribute("cx", pinX);
      pin.setAttribute("cy", pinY);
      rodLine.setAttribute("x1", 180);
      rodLine.setAttribute("y1", pistonTop + 24);
      rodLine.setAttribute("x2", pinX);
      rodLine.setAttribute("y2", pinY);
      if (activeStroke !== current.phase) {
        activeStroke = current.phase;
        strokeButtons.forEach((button, index) => button.setAttribute("aria-pressed", index === activeStroke));
        strokeNote.textContent = strokes[activeStroke][1];
      }
      const degree = Math.round(angle);
      slider.value = degree;
      find("angle-value").textContent = `${degree}°`;
      pvPlot.mark(current.volume * 1e6, current.pressure * 1e-6);
      torquePlot.mark(angle, current.torque);
    }

    function recalculate() {
      const ratio = Number(ratioInput.value);
      const heat = Number(heatInput.value);
      const rpm = Number(rpmInput.value);
      cycle = buildCycle(ratio, heat * 1000, rpm);
      find("ratio-value").textContent = `${ratio}:1`;
      find("heat-value").textContent = `${heat} kJ/kg`;
      find("rpm-value").textContent = `${rpm.toLocaleString()} rpm`;
      find("efficiency").textContent = `${(cycle.efficiency * 100).toFixed(1)}%`;
      find("work").textContent = `${cycle.work.toFixed(0)} J`;
      find("mean-torque").textContent = `${cycle.meanTorque.toFixed(1)} N·m`;
      find("power").textContent = `${(cycle.power / 1000).toFixed(1)} kW`;

      const volumes = Array.from({ length: 91 }, (_, i) => cycle.clearance + displacement * i / 90);
      const pvPoints = [
        ...volumes.map((volume) => [volume * 1e6, cycle.expansion(volume) / 1e6]),
        ...volumes.slice().reverse().map((volume) => [volume * 1e6, cycle.compression(volume) / 1e6])
      ];
      const maxVolume = Math.ceil(cycle.fullVolume * 1e6 / 50) * 50;
      pvPlot = configurePlot(project.querySelector('[data-chart="pv"]'), maxVolume, 0, Math.ceil(cycle.p3 / 1e6), "MPa");
      pvPlot.draw(pvPoints, [
        [cycle.clearance * 1e6, ambientPressure / 1e6],
        [cycle.fullVolume * 1e6, ambientPressure / 1e6]
      ], true);

      const torquePoints = Array.from({ length: 361 }, (_, i) => [2 * i, cycle.state(2 * i).torque]);
      const torques = torquePoints.map(([, torque]) => torque);
      const torqueMin = Math.floor(Math.min(...torques) / 20) * 20;
      const torqueMax = Math.ceil(Math.max(...torques) / 20) * 20;
      torquePlot = configurePlot(project.querySelector('[data-chart="torque"]'), 720, torqueMin, torqueMax, "N·m");
      torquePlot.draw(torquePoints, [[0, 0], [720, 0]]);
      render();
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = undefined;
      lastTime = undefined;
      play.textContent = "Play cycle";
    }

    function step(now) {
      angle = (angle + (now - (lastTime ?? now)) * 0.09) % 720;
      lastTime = now;
      render();
      frame = requestAnimationFrame(step);
    }

    function seek(degree) {
      pause();
      angle = degree;
      render();
    }

    play.addEventListener("click", () => {
      if (frame !== undefined) {
        pause();
      } else {
        if (angle === 720) angle = 0;
        play.textContent = "Pause cycle";
        frame = requestAnimationFrame(step);
      }
    });
    slider.addEventListener("input", () => seek(Number(slider.value)));
    strokeButtons.forEach((button, index) => button.addEventListener("click", () => seek(index * 180 + 90)));
    [ratioInput, heatInput, rpmInput].forEach((input) => input.addEventListener("input", recalculate));
    recalculate();
    return { element: project, pause };
  };
})();
