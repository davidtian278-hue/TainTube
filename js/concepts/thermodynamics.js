(function () {
  const units = [
    ["Systems, Energy & the First Law", [
      ["systems", "Systems, Boundaries & Properties",
        "Start by drawing a boundary around what you want to study. A closed system keeps the same mass, while a control volume allows mass to cross its boundary.",
        "A sealed piston-cylinder is a closed system. A turbine with steam entering and leaving is usually easier to treat as a control volume."],
      ["state-properties", "Specific Volume, Pressure & Temperature",
        "Specific volume is volume per unit mass, so it is the reciprocal of density. Use absolute pressure and absolute temperature in equations like the ideal gas law.",
        "Absolute pressure equals gauge pressure plus atmospheric pressure. A gauge reading of zero still means the system is at atmospheric pressure."],
      ["problem-solving", "Setting Up a Thermodynamics Problem",
        "Draw the system, mark the mass and energy transfers, and write down what you know about each state. Pick the balance equation before making simplifications.",
        "For an insulated, sealed tank, there is no mass flow or heat transfer. Electrical work can still cross the boundary through a wire."],
      ["mechanical-work", "Mechanical Energy, Work & Power",
        "Kinetic energy comes from motion, and potential energy comes from elevation. Work transfers energy when a force acts through a displacement. Power is the rate of doing work.",
        "A rotating shaft delivers power equal to torque times angular speed. Use radians per second for angular speed."],
      ["work-modes", "Boundary, Electrical, Spring & Shaft Work",
        "Boundary work happens when the system changes volume. For a quasi-equilibrium piston process, it is the area under the pressure–volume curve.",
        "A rigid tank has zero moving boundary work. A resistor can still supply electrical work, and a paddle wheel can supply shaft work."],
      ["closed-first-law", "Heat, Work & the Closed-System First Law",
        "For a closed system, ΔE = Q − W when heat into the system and work done by the system are positive. E includes internal, kinetic, and potential energy.",
        "In the notes’ insulated tank with a resistor, heat transfer and changes in kinetic and potential energy are zero. Electrical work into the tank raises its internal energy."]
    ]],
    ["Properties & Ideal Gases", [
      ["property-charts", "Property Charts & Phase Diagrams",
        "The saturation dome separates liquid, liquid–vapor mixture, and vapor regions. In the mixture region, saturated liquid and saturated vapor exist together.",
        "At a given saturation pressure, boiling happens at the corresponding saturation temperature. The mixture can change its vapor fraction while that temperature stays fixed."],
      ["property-tables", "Property Tables & Quality",
        "Choose a property table based on the phase. In a saturated mixture, quality x is the fraction of mass that is vapor.",
        "For specific volume, internal energy, or enthalpy, use property = saturated liquid value + x × (saturated vapor value − saturated liquid value)."],
      ["internal-energy-enthalpy", "Internal Energy, Enthalpy & Energy Balance",
        "Internal energy accounts for microscopic energy in the system. Enthalpy combines internal energy and the pressure–volume term, h = u + Pv.",
        "Use the difference in internal energy for a closed tank with no mass flow. For a flowing stream, enthalpy accounts for both internal energy and flow work."],
      ["specific-heats", "Specific Heats & Incompressible Substances",
        "Specific heat relates a temperature change to a change in internal energy or enthalpy. For an incompressible model, specific volume is constant and cₚ ≈ cᵥ.",
        "If c is constant, Δu ≈ cΔT for an incompressible substance. A pressure change can still affect enthalpy through the vΔP term."],
      ["ideal-gas", "Ideal Gas Model & Properties",
        "The ideal gas law is Pv = RT on a per-mass basis. For an ideal gas, internal energy and enthalpy depend only on temperature.",
        "When the gas is ideal, cₚ − cᵥ = R. During an isothermal process, Δu and Δh are zero even if pressure and volume change."],
      ["polytropic", "Ideal Gas Tables & Polytropic Processes",
        "Ideal gas tables handle specific heats that vary with temperature. A polytropic process follows PVⁿ = constant and describes a path between two states.",
        "For an ideal gas, n = 1 gives an isothermal path. Use logarithmic boundary work for that case because the usual power-law expression divides by 1 − n."]
    ]],
    ["Mass Flow, Devices & Energy Balances", [
      ["mass-balance", "Conservation of Mass",
        "Mass inside a control volume changes by the difference between the rates entering and leaving. At steady state, total mass inflow equals total mass outflow.",
        "For a uniform stream crossing an area A, mass flow rate is density times normal speed times area."],
      ["flow-first-law", "First Law with Mass Flow",
        "A flowing stream carries enthalpy along with kinetic and potential energy. Include these terms for each inlet and outlet in the control-volume energy balance.",
        "At steady state, a one-inlet, one-outlet heater with no shaft work and negligible speed and elevation changes needs a heat input rate of ṁ(h₂ − h₁)."],
      ["flow-devices", "Nozzles, Diffusers, Turbines & Compressors",
        "A nozzle speeds up a stream, and a diffuser slows it down. A turbine delivers shaft work, while a compressor uses shaft work to raise pressure.",
        "For an adiabatic turbine at steady state with negligible kinetic and potential energy changes, the work output per kilogram is h₁ − h₂."],
      ["valves-exchangers", "Throttling, Mixing & Heat Exchangers",
        "A throttling valve drops pressure at nearly constant enthalpy under the usual steady, adiabatic assumptions. Mixers and heat exchangers are analyzed with mass and energy balances.",
        "For an insulated heat exchanger enclosing both streams, the energy lost by the hot stream equals the energy gained by the cold stream when changes in speed and elevation are negligible."],
      ["system-integration", "Combining Thermodynamic Devices",
        "Work through a system one component at a time, then check the balance across the whole system. An outlet state from one device may be the next device’s inlet state.",
        "If a turbine drives a compressor on the same shaft, subtract compressor power from turbine power to find the net shaft output."],
      ["cycle-energy", "Energy Analysis of Cycles",
        "At the end of a cycle, the system returns to its starting state. Net heat and net work are equal because the stored energy has no net change.",
        "If a power cycle takes in 500 kJ of heat and rejects 300 kJ, it produces 200 kJ of net work and has a thermal efficiency of 40%."],
      ["transient-balances", "Transient Mass & Energy Balances",
        "In a transient process, mass or energy can build up inside the control volume. Keep the accumulation terms when you write the balances.",
        "When a rigid, insulated tank fills through one inlet, the entering stream carries enthalpy. The tank stores that energy as internal energy when changes in kinetic and potential energy are negligible."]
    ]],
    ["The Second Law & Carnot Limits", [
      ["second-law", "The Second Law & Irreversibility",
        "The second law tells you which direction a process can go. Friction, mixing, and heat transfer across a temperature difference all generate entropy.",
        "Heat flows on its own from a warmer body to a cooler one. A refrigerator requires work to move heat in the opposite direction."],
      ["cycle-performance", "Heat Engines, Refrigerators & Heat Pumps",
        "A heat engine produces work. A refrigerator uses work to remove heat from a cold space, while a heat pump uses work to deliver heat to a warm space.",
        "Compare engine work output with heat input for efficiency. For a refrigerator or heat pump, divide the desired heat transfer by work input to get COP."],
      ["performance-limits", "Maximum Cycle Performance",
        "A reversible device sets the best possible performance between two reservoirs at fixed temperatures. Use absolute temperatures in the formulas.",
        "Between 600 K and 300 K, the maximum heat-engine efficiency is 1 − 300/600 = 50%."],
      ["carnot-clausius", "The Carnot Cycle & Clausius Inequality",
        "A Carnot cycle has two reversible isothermal processes and two reversible adiabatic processes. The cyclic integral of δQ/T is at most zero.",
        "The integral equals zero for a reversible cycle and is negative for an irreversible cycle. T is the absolute boundary temperature where the heat crosses."]
    ]],
    ["Entropy & Entropy Balances", [
      ["entropy-property", "Entropy as a Property",
        "Entropy is a property of a state, so its change depends on where the process starts and ends. Heat transfer and mass flow can carry entropy, and irreversibilities generate it.",
        "For an internally reversible path, the entropy change of a closed system equals the integral of δQ/T along that path."],
      ["tds", "T–ds Relations & Incompressible Substances",
        "The T–ds relations connect changes in entropy to other properties. For an incompressible substance with constant specific heat, Δs = c ln(T₂/T₁).",
        "The notes derive this from T ds = du + P dv using dv = 0 and du = c dT."],
      ["ideal-gas-entropy", "Entropy Changes of Ideal Gases",
        "An ideal gas’s entropy can change when temperature or pressure changes. With constant cₚ, use Δs = cₚ ln(T₂/T₁) − R ln(P₂/P₁).",
        "In an isothermal expansion, pressure falls, so the pressure term gives a positive entropy change."],
      ["closed-entropy", "Closed-System Entropy Balance",
        "For a closed system, entropy change equals entropy transferred with heat plus entropy generated inside the system.",
        "In an adiabatic closed system, any increase in entropy comes from generation. If the process is also internally reversible, the entropy stays constant."],
      ["flow-entropy", "Entropy Increase & Control-Volume Balance",
        "A control volume can exchange entropy with heat and flowing mass. Entropy generation is always nonnegative, even when the entropy stored in the control volume falls.",
        "For a steady, adiabatic, one-inlet, one-outlet device, the entropy generation rate equals ṁ(s₂ − s₁)."],
      ["entropy-practice", "Using the Energy and Entropy Balances Together",
        "Use the first law to account for energy and the second law to check whether the result is possible. Write down the temperatures where heat crosses the boundary.",
        "In an insulated mixer at steady state, use mass and energy balances to get the outlet state. Then subtract incoming entropy flow from outgoing entropy flow to find entropy generation."]
    ]],
    ["Isentropic Processes & Device Efficiency", [
      ["isentropic", "Isentropic Processes",
        "An isentropic process has constant entropy. An internally reversible adiabatic process is one way to get that result.",
        "For an ideal gas with constant specific heats, an isentropic process follows Pvᵏ = constant, where k = cₚ/cᵥ."],
      ["device-efficiencies", "Isentropic Efficiencies",
        "Compare a real turbine or compressor with an isentropic device that has the same inlet state and exit pressure.",
        "A turbine’s efficiency is actual work output divided by isentropic work output. A compressor’s efficiency is isentropic work input divided by actual work input."],
      ["reversible-flow", "Work & Heat in Reversible Flow",
        "For internally reversible flow, heat transfer per unit mass is δq = T ds. The pressure change is related to shaft work through the integral of v dP.",
        "For an internally reversible pump with negligible changes in speed or elevation, the work input per kilogram is approximately v(P₂ − P₁) for a liquid."]
    ]],
    ["Vapor Power, Refrigeration & Heat Pumps", [
      ["rankine", "The Rankine Cycle",
        "The basic Rankine cycle pumps liquid water, adds heat in a boiler, expands steam through a turbine, and rejects heat in a condenser.",
        "Subtract pump work input from turbine work output to get net work. The back work ratio is pump work input divided by turbine work output."],
      ["rankine-improvements", "Rankine Cycle Improvements",
        "Superheating and reheating can increase turbine work and reduce moisture near the turbine exit. Regeneration warms the feedwater before it enters the boiler.",
        "A regenerative heater uses steam taken from the turbine to preheat the feedwater, so the boiler needs less heat for that part of the temperature rise."],
      ["vapor-refrigeration", "Vapor-Compression Refrigeration",
        "The refrigerant evaporates on the cold side, is compressed, condenses on the warm side, and goes through a throttling valve.",
        "The useful cooling is the heat absorbed in the evaporator. Divide it by compressor work input to get the refrigerator COP."],
      ["heat-pumps", "Heat Pumps",
        "A heat pump uses the same basic cycle as a refrigerator. Its useful output is the heat delivered on the warm side.",
        "For the same cycle, heat pump COP is one greater than refrigerator COP because the warm side receives both the heat taken from the cold side and the work input."]
    ]],
    ["Gas Power Cycles", [
      ["otto", "Four-Stroke Engine & the Otto Cycle",
        "An air-standard cycle models the working fluid as air and treats combustion as heat addition. In the ideal Otto cycle, heat is added at constant volume.",
        "The ideal Otto cycle models a spark-ignition engine. A higher compression ratio raises the ideal efficiency when specific heats are held constant."],
      ["diesel-dual", "Diesel & Dual Cycles",
        "The ideal Diesel cycle adds heat at constant pressure. The dual cycle splits heat addition between a constant-volume part and a constant-pressure part.",
        "The compression ratio compares the largest cylinder volume with the smallest. The Diesel cutoff ratio compares the volumes at the end and start of heat addition."],
      ["brayton", "The Brayton Cycle",
        "The ideal Brayton cycle models a gas turbine. It compresses the gas, adds heat at constant pressure, expands through a turbine, and rejects heat at constant pressure.",
        "In an open gas turbine, fresh air enters the compressor and exhaust leaves the turbine. In the air-standard cycle, heat rejection stands in for replacing that exhaust with fresh air."],
      ["brayton-improvements", "Brayton Cycle Improvements",
        "A regenerator uses hot turbine exhaust to preheat compressed air when the exhaust is hotter than the compressor outlet. Intercooling can reduce compressor work, and reheat can increase turbine work.",
        "Compare net work and heat input together when checking efficiency. A change that increases net work can also require more heat input."]
    ]]
  ];

  units.forEach(([unit, topics], unitIndex) => {
    topics.forEach(([id, title, summary, example], topicIndex) => {
      const concept = {
        id: "thermo-" + id, title, subject: "Thermodynamics", topic: unit,
        section: `${unitIndex + 1}.${topicIndex + 1}`,
        category: "engineering", status: "notes", summary, notes: [example]
      };
      if (id === "otto") {
        concept.status = "interactive";
        concept.mount = ({ stage }) => {
          const engine = window.createFourStrokeEngine();
          stage.replaceChildren(engine.element);
          return engine.pause;
        };
      }
      window.ConceptFramework.register(concept);
    });
  });
})();
