const GEOJSON_URL = "https://raw.githubusercontent.com/arthurito15/Donn-es-spatiales-avec-D3.js/refs/heads/main/departement.geojson";
const CSV_FILE = "https://raw.githubusercontent.com/arthurito15/Donn-es-spatiales-avec-D3.js/refs/heads/main/donnes%20dechetsAll.csv";
const COL_DEPT = "C_DEPT";

const years = [2009, 2011, 2013, 2015, 2017, 2019, 2021];

const width = 700;
const height = 650;

const svg = d3.select("#map")
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`)
  .attr("width", width)
  .attr("height", height);

// 1. projection
const projection = d3.geoConicConformal()
  .center([2.454071, 46.279229])
  .scale(2800)
  .translate([width / 2, height / 2]);

const path = d3.geoPath().projection(projection);

const color = d3.scaleSequential(d3.interpolateYlOrRd);
const tooltip = d3.select("#tooltip");

let json; // geojson + valeurs

// code département sur 2 caractères (1 -> "01")
function codeDept(v) {
  return String(v).trim().padStart(2, "0");
}

// "1358,45" -> 1358.45
function toNumber(v) {
  return parseFloat(String(v).replace(",", "."));
}

Promise.all([
  d3.json(GEOJSON_URL),
  d3.text(CSV_FILE)
]).then(([geo, text]) => {
  json = geo;

  // on enlève un éventuel BOM puis on lit le CSV
  const data = d3.csvParse(text.replace(/^\uFEFF/, ""));

  // 2. on garde seulement les DEEE
  const cleanData = data.filter(row => row.L_TYP_REG_DECHET === "DEEE");

  // 6. pour chaque département : un tableau de valeurs (une par année)
  json.features.forEach(feature => {
    const rows = cleanData.filter(row =>
      codeDept(row[COL_DEPT]) === feature.properties.code
    );

    feature.properties.values = years.map(year => {
      const r = rows.filter(row => +row.ANNEE === year);
      if (r.length === 0) return null;
      return d3.sum(r, row => toNumber(row.TONNAGE_T));
    });
  });

  // 4. échelle de couleurs : min et max sur toutes les années
  const allValues = json.features
    .flatMap(f => f.properties.values)
    .filter(v => v !== null && !isNaN(v));

  color.domain([d3.min(allValues), d3.max(allValues)]);

  drawLegend();

  // 7. premier affichage
  drawMap(2009);
});

// 7. dessin de la carte pour une année
function drawMap(year) {
  year = +year;
  const index = years.indexOf(year);

  d3.select("#day").html(year);

  svg.selectAll("path")
    .data(json.features)
    .join("path")
    .attr("class", "departement")
    .attr("d", path)
    .style("fill", d => {
      const value = d.properties.values[index];
      return value === null ? "#ccc" : color(value);
    })
    // 5. tooltip (d3 v7 : event, d)
    .on("mouseover", (event, d) => {
      const value = d.properties.values[index];
      tooltip
        .style("display", "block")
        .html(`<b>${d.properties.nom}</b><br>${
          value === null ? "pas de donnée" : value.toLocaleString("fr-FR") + " t"
        }`);
    })
    .on("mousemove", event => {
      tooltip
        .style("left", (event.pageX + 12) + "px")
        .style("top", (event.pageY - 28) + "px");
    })
    .on("mouseout", () => tooltip.style("display", "none"));
}

// légende (dégradé + axe)
function drawLegend() {
  const [min, max] = color.domain();
  const lw = 200, lh = 12, x0 = 20, y0 = height - 40;

  const grad = svg.append("defs")
    .append("linearGradient")
    .attr("id", "grad");

  d3.range(0, 1.01, 0.1).forEach(t => {
    grad.append("stop")
      .attr("offset", `${t * 100}%`)
      .attr("stop-color", color(min + t * (max - min)));
  });

  svg.append("rect")
    .attr("x", x0).attr("y", y0)
    .attr("width", lw).attr("height", lh)
    .style("fill", "url(#grad)");

  const legendScale = d3.scaleLinear().domain([min, max]).range([0, lw]);

  svg.append("g")
    .attr("transform", `translate(${x0},${y0 + lh})`)
    .call(d3.axisBottom(legendScale).ticks(4).tickFormat(d3.format(".0f")));

  svg.append("text")
    .attr("class", "legend-label")
    .attr("x", x0).attr("y", y0 - 6)
    .text("Tonnes de DEEE");
}

// 9. slider
d3.select("#slider").on("input", function () {
  drawMap(2009 + 2 * this.value);
});
