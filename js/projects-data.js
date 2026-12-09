/**
 * Projects list.
 * Add, remove, or edit objects in this array to update the Projects tab.
 */
window.SITE_PROJECTS = [
  {
    title: "Arcaea Score Tracker & B50 Generator",
    meta: "Python · Discord bot",
    description:
      "A Discord bot that uses Gemini to read Arcaea result screenshots, logs scores in Google Sheets, and creates a shareable image of your best 50 plays.",
    links: [
      { label: "GitHub", url: "https://github.com/davidtian278-hue/Arcaea-B30-Generator" }
    ]
  },
  {
    title: "Little Blazer Engine Model (Motion and Physics)",
    meta: "Siemens NX · CAD",
    description: "I originally modeled the Little Blazer Engine in Siemens NX for a class. After learning more about engines in thermodynamics, I got interested in how this one works and came back to model its motion and the forces that drive it.",
    model: "assets/models/lbe-assembly.js",
    cameraOrbit: "43deg 70deg 88%",
    initialAngle: 298
  },
  {
    title: "Butterfly Valve",
    meta: "Siemens NX · CAD",
    description: "A butterfly valve assembly modeled in Siemens NX.",
    model: "assets/models/butterfly-valve.js"
  }
];
