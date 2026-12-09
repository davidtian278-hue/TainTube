/**
 * Registry of Engineering & Mathematics concepts organized by subject and topic.
 * Interactive modules (like Pure Bending & Neutral Axis) are registered in their
 * own files under js/concepts/ and loaded before this file.
 */
(function () {
  const { register } = window.ConceptFramework;

  // --- Statics: Stress & Bending ---

  register({
    id: "pin-shear-stress",
    subject: "Statics",
    topic: "Stress & Bending",
    title: "Shear Stress & Pin Design",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-7-2-practice-worksheet.pdf",
    summary:
      "Pin connections transmit forces across cross sections in single or double shear, sizing the minimum pin diameter from allowable shear stress.",
    formula: "\\tau_{\\text{avg}} = \\frac{V}{A} \\qquad A = \\frac{\\pi d^2}{4}",
    notes: [
      "In double shear, two cross-sectional planes share the applied load so each plane carries half the total force."
    ]
  });

  register({
    id: "composite-second-moment-of-area",
    subject: "Statics",
    topic: "Stress & Bending",
    title: "Composite Second Moment of Area",
    category: "mathematics",
    status: "planned",
    worksheet: "assets/worksheets/statics-8-2-practice-worksheet.pdf",
    summary:
      "The centroid and second moment of area of built-up shapes or cutouts are computed from simple sub-shapes using negative areas and the parallel-axis theorem.",
    formula: "I_x = \\sum \\left(\\bar{I}_x + A d_y^2\\right)",
    notes: [
      "Placing material farther from the neutral axis increases $I$ quadratically through the $A d^2$ term, dramatically improving bending resistance."
    ]
  });

  // --- Statics: Beam Diagrams ---

  register({
    id: "internal-force-resultants",
    subject: "Statics",
    topic: "Beam Diagrams",
    title: "Internal Force & Moment Resultants",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-6-1-practice-worksheet.pdf",
    summary:
      "Cutting a structural member exposes the internal axial, shear, bending, and torsional resultants transmitted across its cross section.",
    formula: "\\sum \\mathbf{F} = \\mathbf{0}, \\qquad \\sum \\mathbf{M} = \\mathbf{0}",
    notes: [
      "External loads do not stay at the surface—internal resultants transfer those loads through the member to the supports."
    ]
  });

  // --- Statics: Trusses & Frames ---

  register({
    id: "trusses-method-of-joints",
    subject: "Statics",
    topic: "Trusses & Frames",
    title: "Trusses: Method of Joints & Zero-Force Members",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-5-1-practice-worksheet.pdf",
    summary:
      "Pin-connected two-force truss members carry purely axial tension or compression; joint equilibrium and geometry immediately reveal zero-force members.",
    formula: "\\sum F_x = 0, \\qquad \\sum F_y = 0",
    notes: [
      "At an unloaded two-member joint that is not collinear, both members carry zero force.",
      "At an unloaded three-member joint with two collinear members, the third member carries zero force."
    ]
  });

  register({
    id: "trusses-method-of-sections",
    subject: "Statics",
    topic: "Trusses & Frames",
    title: "Trusses: Method of Sections",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-5-2-practice-worksheet.pdf",
    summary:
      "Passing an imaginary cut through a truss exposes internal member forces so specific members can be solved directly using rigid-body equilibrium.",
    formula: "\\sum \\mathbf{F} = \\mathbf{0}, \\qquad \\sum \\mathbf{M}_P = \\mathbf{0}",
    notes: [
      "Choosing moment centers where two unknown member lines of action intersect isolates the third member force in a single equation."
    ]
  });

  register({
    id: "frames-multi-force-members",
    subject: "Statics",
    topic: "Trusses & Frames",
    title: "Frames & Multi-Force Members",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-5-3-practice-worksheet.pdf",
    summary:
      "Unlike trusses, frames contain multi-force members and pulleys analyzed by separating bodies with equal-and-opposite internal pin reactions.",
    notes: [
      "Disassembling connected members into separate free-body diagrams exposes internal pin forces that cancel in the assembled whole."
    ]
  });

  // --- Statics: Friction ---

  register({
    id: "static-friction-impending-motion",
    subject: "Statics",
    topic: "Friction",
    title: "Static Friction & Impending Motion",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-4-1-practice-worksheet.pdf",
    summary:
      "Static friction adjusts only as much as needed to prevent sliding, reaching its upper limit μ_s·N strictly at impending slip.",
    formula: "f_s \\le \\mu_s N",
    notes: [
      "Always determine the expected direction of relative motion before assigning friction directions, and never assume $f_s = \\mu_s N$ unless slip is impending."
    ]
  });

  register({
    id: "slipping-vs-tipping",
    subject: "Statics",
    topic: "Friction",
    title: "Slipping vs. Tipping",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-4-2-practice-worksheet.pdf",
    summary:
      "A rigid body under lateral loading can fail either by sliding across its support or rotating about an edge; whichever requires the smaller applied force governs.",
    notes: [
      "At impending tipping, the normal reaction concentrates at the pivoting corner edge rather than staying centered under the body."
    ]
  });

  register({
    id: "belt-pulley-friction",
    subject: "Statics",
    topic: "Friction",
    title: "Belt & Pulley Friction",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-4-3-practice-worksheet.pdf",
    summary:
      "Friction along a wrapped cable creates an exponential ratio between tight-side and slack-side tensions governed by friction coefficient and contact wrap angle.",
    formula: "\\frac{T_2}{T_1} = e^{\\mu_s \\beta}",
    notes: [
      "Because the wrap angle $\\beta$ enters exponentially, adding extra turns around a capstan or drum multiplies holding capacity dramatically."
    ]
  });

  register({
    id: "wedge-friction",
    subject: "Statics",
    topic: "Friction",
    title: "Wedge Friction",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-4-4-practice-worksheet.pdf",
    summary:
      "A wedge converts a smaller transverse push into large lifting or clamping forces, with motion controlled by friction along multiple contact planes."
  });

  // --- Statics: Loads & Fluids ---

  register({
    id: "distributed-load-resultants",
    subject: "Statics",
    topic: "Loads & Fluids",
    title: "Equivalent Resultants of Distributed Loads",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-3-1-practice-worksheet.pdf",
    summary:
      "A continuous load distributed over a length or area can be replaced for external equilibrium by one resultant force equal to the diagram area acting at its centroid.",
    formula: "F_R = \\int w(x)\\,dx \\qquad \\bar{x} = \\frac{\\int x\\,w(x)\\,dx}{F_R}"
  });

  register({
    id: "centroids-composite-integration",
    subject: "Statics",
    topic: "Loads & Fluids",
    title: "Centroids by Composite Areas & Integration",
    category: "mathematics",
    status: "planned",
    worksheet: "assets/worksheets/statics-3-2-practice-worksheet.pdf",
    summary:
      "Locating the geometric center of complex shapes by summing simpler positive and negative regions or integrating first moments of area.",
    formula: "\\bar{x} = \\frac{\\sum x_i A_i}{\\sum A_i}"
  });

  register({
    id: "buoyancy-archimedes",
    subject: "Statics",
    topic: "Loads & Fluids",
    title: "Buoyancy & Archimedes' Principle",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-3-3-practice-worksheet.pdf",
    summary:
      "Submerged or floating objects experience an upward buoyant force equal to the weight of the displaced fluid, balanced against weight and support reactions.",
    formula: "F_B = \\rho g V_{\\text{displaced}}"
  });

  register({
    id: "hydrostatic-pressure-gates",
    subject: "Statics",
    topic: "Loads & Fluids",
    title: "Hydrostatic Pressure on Submerged Surfaces",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-3-4-practice-worksheet.pdf",
    summary:
      "Fluid pressure grows linearly with depth, producing a distributed load whose resultant magnitude and center of pressure govern gate reactions and moments.",
    formula: "p(h) = \\rho g h"
  });

  // --- Statics: Vectors & Equilibrium ---

  register({
    id: "force-vectors-3d",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "3D Force Vectors & Unit Direction",
    category: "mathematics",
    status: "worksheet",
    summary:
      "A force along a cable can be represented in Cartesian form by multiplying the force magnitude by the unit vector along the cable.",
    formula: "\\hat{\\mathbf{u}} = \\frac{\\mathbf{r}}{\\lVert\\mathbf{r}\\rVert} \\qquad \\mathbf{F} = \\lVert\\mathbf{F}\\rVert\\,\\hat{\\mathbf{u}}",
    formulaText: "û = r / ‖r‖     F = ‖F‖ û",
    worksheet: "assets/worksheets/statics-1-1-practice-worksheet.pdf",
    worksheetTopics: [
      "Finding a position vector from two points",
      "Finding cable length and a unit direction vector",
      "Writing a cable force in Cartesian components"
    ],
    solutionPdf: "assets/worksheets/statics-1-1-worked-solution.pdf",
    solutionVideo: "assets/videos/statics-1-1-worked-solution.mp4",
    solutionVideoPoster: "assets/videos/statics-1-1-worked-solution-preview.webp"
  });

  register({
    id: "vector-projections-dot-product",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "Vector Projections & Dot Products",
    category: "mathematics",
    status: "planned",
    worksheet: "assets/worksheets/statics-1-2-practice-worksheet.pdf",
    summary:
      "Projecting a force vector onto an axis unit vector isolates the exact component acting parallel or perpendicular to a cable or member.",
    formula: "\\mathbf{F}_{\\parallel} = (\\mathbf{F} \\cdot \\mathbf{u})\\,\\mathbf{u}"
  });

  register({
    id: "particle-equilibrium",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "2D & 3D Particle Equilibrium",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-1-3-practice-worksheet.pdf",
    summary:
      "A particle or concurrent cable junction stays stationary only when the vector sum of all normal and tension forces balances to zero in every coordinate direction.",
    formula: "\\sum F_x = 0, \\quad \\sum F_y = 0, \\quad \\sum F_z = 0"
  });

  register({
    id: "moment-of-force-3d",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "Moment of a Force (r × F)",
    category: "mathematics",
    status: "planned",
    worksheet: "assets/worksheets/statics-2-1-practice-worksheet.pdf",
    summary:
      "A force creates a rotational tendency about a point or axis based on both its magnitude and the perpendicular lever arm from the reference point.",
    formula: "\\mathbf{M} = \\mathbf{r} \\times \\mathbf{F} \\qquad M_{\\text{axis}} = \\mathbf{u} \\cdot (\\mathbf{r} \\times \\mathbf{F})"
  });

  register({
    id: "equivalent-force-couple-systems",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "Resultant Force & Equivalent Moment Systems",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-2-2-practice-worksheet.pdf",
    summary:
      "Multiple forces and couples acting on a rigid body can be reduced to a single resultant force and a single resultant moment at a chosen reference point."
  });

  register({
    id: "rigid-body-equilibrium-supports",
    subject: "Statics",
    topic: "Vectors & Equilibrium",
    title: "Rigid-Body Equilibrium & Support Reactions",
    category: "engineering",
    status: "planned",
    worksheet: "assets/worksheets/statics-2-3-practice-worksheet.pdf",
    summary:
      "Rollers, pins, cables, and fixed supports constrain different translations and rotations; choosing moment axes strategically eliminates unknown reactions.",
    formula: "\\sum \\mathbf{F} = \\mathbf{0} \\quad \\text{and} \\quad \\sum \\mathbf{M} = \\mathbf{0}"
  });
})();
