(() => {
  const format = (value) => value.toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });

  function createTorquePlot(seek) {
    const section = document.createElement("section");
    section.className = "engine-plot engine-torque";
    section.innerHTML = `
      <h3>Estimated crank torque</h3>
      <p class="engine-plot-value"></p>
      <svg viewBox="0 0 360 118" role="img" aria-label="Estimated crank torque in millinewton meters versus crank angle">
        <line class="engine-gridline" x1="38" y1="17" x2="340" y2="17" />
        <line class="engine-gridline" x1="38" y1="55" x2="340" y2="55" />
        <path class="engine-axis" d="M 38 17 V 93 H 340" />
        <text class="engine-plot-max" x="32" y="21" text-anchor="end"></text>
        <text x="32" y="97" text-anchor="end">0</text>
        <text x="38" y="111" text-anchor="middle">0°</text>
        <text x="189" y="111" text-anchor="middle">180°</text>
        <text x="340" y="111" text-anchor="middle">360°</text>
        <path class="engine-curve" />
        <line class="engine-cursor" y1="17" y2="93" />
        <circle class="engine-marker" r="3.5" />
      </svg>`;
    const svg = section.querySelector("svg");
    let values;
    let peak;
    let scaleMax;
    const x = (angle) => 38 + angle / 360 * 302;
    const y = (value) => 93 - value / scaleMax * 76;
    function setValues(samples) {
      values = samples;
      peak = Math.max(...values);
      scaleMax = Math.max(1, Math.ceil(peak));
      section.querySelector(".engine-plot-max").textContent = scaleMax;
      section.querySelector(".engine-curve").setAttribute("d", values.map((value, angle) =>
        `${angle ? "L" : "M"} ${x(angle).toFixed(2)} ${y(value).toFixed(2)}`
      ).join(" "));
    }
    const cursor = section.querySelector(".engine-cursor");
    const marker = section.querySelector(".engine-marker");
    const reading = section.querySelector(".engine-plot-value");
    svg.addEventListener("click", (event) => {
      const point = new DOMPoint(event.clientX, event.clientY)
        .matrixTransform(svg.getScreenCTM().inverse());
      const angle = Math.round((point.x - 38) / 302 * 360);
      seek(Math.max(0, Math.min(360, angle)));
    });

    return {
      element: section,
      setValues,
      update(angle) {
        const value = values[angle];
        reading.textContent = `${format(value)} mN·m · Peak ${format(peak)} mN·m`;
        cursor.setAttribute("x1", x(angle));
        cursor.setAttribute("x2", x(angle));
        marker.setAttribute("cx", x(angle));
        marker.setAttribute("cy", y(value));
      }
    };
  }

  window.createEngineAnalysis = ({ pistonTravel, springLengths, seek }) => {
    const longestSpring = Math.max(...springLengths);
    const compression = springLengths.map((length) => longestSpring - length);
    const maxCompression = Math.max(...compression);
    const maxPistonTravel = Math.max(...pistonTravel);
    const bore = 12.7;
    const pistonArea = Math.PI * (bore / 2) ** 2;
    const torquePerKilopascal = pistonTravel.map((_, angle) => {
      const travelDifference = pistonTravel[(angle + 2) % 360] - pistonTravel[(angle + 358) % 360];
      const travelPerRadian = travelDifference / (4 * Math.PI / 180);
      return pistonArea / 1000 * Math.max(0, travelPerRadian);
    });
    const torque = createTorquePlot(seek);

    const panel = document.createElement("details");
    panel.className = "engine-analysis";
    panel.innerHTML = `
      <summary>Motion analysis</summary>
      <div class="engine-purpose">
        <h3>What the engine does</h3>
        <p>The Little Blazer shows how heat and air pressure can turn a crankshaft. The cam opens the valve so the piston can draw in hot gas from an external flame. After the valve closes, the gas cools and its pressure drops. Outside air pressure pushes the piston back, and the connecting rod turns the crankshaft.</p>
        <p>The cooling fins help the gas lose heat, and the flywheel stores energy to keep the crank turning between power strokes. <a href="https://craftsmanshipmuseum.com/exhibit/fire-eater-vacuum-or-atmospheric-engine/">More on Duclos’s atmospheric engine</a></p>
      </div>
      <div class="engine-torque-estimate">
        <p class="engine-angle"></p>
        <dl class="engine-readings">
          <div><dt>Piston travel</dt><dd data-piston-reading></dd></div>
          <div><dt>Spring compression</dt><dd data-compression-reading></dd></div>
        </dl>
        <div class="engine-force-inputs">
          <label>Pressure drop (kPa)<input type="number" name="pressure" min="0" max="101.3" step="any" inputmode="decimal" value="30"></label>
        </div>
        <p class="engine-torque-error" hidden>Enter a pressure drop from 0 to 101.3 kPa.</p>
        <p>Assumes a 12.7 mm bore and constant pressure drop on the return stroke. Friction, inertia, and valve loads are omitted.</p>
      </div>
      <div class="engine-force">
        <h3>Spring force estimate</h3>
        <div class="engine-force-inputs">
          <label>Stiffness (N/mm)<input type="number" name="stiffness" min="0" step="any" inputmode="decimal"></label>
          <label>Preload (N)<input type="number" name="preload" min="0" step="any" inputmode="decimal" value="0"></label>
        </div>
        <p class="engine-force-reading"></p>
        <p>Force = preload + stiffness × compression. Preload is the force when the spring is longest.</p>
      </div>`;
    const torqueSection = panel.querySelector(".engine-torque-estimate");
    torqueSection.prepend(torque.element);

    const angleReading = panel.querySelector(".engine-angle");
    const pistonReading = panel.querySelector("[data-piston-reading]");
    const compressionReading = panel.querySelector("[data-compression-reading]");
    const pressure = panel.querySelector("[name=pressure]");
    const torqueError = panel.querySelector(".engine-torque-error");
    const stiffness = panel.querySelector("[name=stiffness]");
    const preload = panel.querySelector("[name=preload]");
    const force = panel.querySelector(".engine-force-reading");
    let angle = 0;
    let lastDrawnAngle = -1;

    function updateTorque() {
      const valid = pressure.validity.valid && Number.isFinite(pressure.valueAsNumber);
      torque.element.hidden = !valid;
      torqueError.hidden = valid;
      if (valid) {
        torque.setValues(torquePerKilopascal.map((factor) => factor * pressure.valueAsNumber));
        torque.update(angle);
      }
    }

    function updateForce() {
      const k = stiffness.valueAsNumber;
      const initialForce = preload.valueAsNumber;
      let text = "Enter a spring stiffness to estimate the force.";
      if (k > 0 && initialForce >= 0) {
        const currentForce = initialForce + k * compression[angle];
        const peakForce = initialForce + k * maxCompression;
        if (Number.isFinite(peakForce)) {
          text = `${format(currentForce)} N at ${angle}° · Peak ${format(peakForce)} N`;
        }
      }
      if (force.textContent !== text) force.textContent = text;
    }

    function refresh() {
      if (angle === lastDrawnAngle) return;
      lastDrawnAngle = angle;
      angleReading.textContent = `Crank angle ${angle}°`;
      pistonReading.textContent = `${format(pistonTravel[angle])} mm · Peak ${format(maxPistonTravel)} mm`;
      compressionReading.textContent = `${format(compression[angle])} mm · Peak ${format(maxCompression)} mm`;
      if (!torque.element.hidden) torque.update(angle);
      updateForce();
    }

    stiffness.addEventListener("input", updateForce);
    preload.addEventListener("input", updateForce);
    pressure.addEventListener("input", updateTorque);
    panel.addEventListener("toggle", () => {
      if (panel.open) refresh();
    });
    updateTorque();
    refresh();

    return {
      element: panel,
      update(nextAngle) {
        angle = nextAngle;
        if (panel.open) refresh();
      }
    };
  };
})();
