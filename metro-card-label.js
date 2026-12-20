(function () {
  const normalize = station => station.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
  const catalogAccents = new Map(Object.entries({
    "арбатская": "#e6a3d8",
    "бауманская": "#b6c66a",
    "белорусская": "#f2cb72",
    "выставочная": "#87c09e",
    "деловой центр": "#74b9fb",
    "динамо": "#ffae6e",
    "кантемировская": "#be91f5",
    "крылатское": "#b5d7ee",
    "курская": "#f38894",
    "маяковская": "#e79774",
    "медведково": "#90afe8",
    "новослободская": "#cca487",
    "новые черемушки": "#ffc39f",
    "павелецкая": "#caa0fa",
    "планерная": "#d2a3b2",
    "проспект мира": "#79ddec",
    "пушкинская": "#ed91dc",
    "савеловская": "#a7e6bf",
    "сокол": "#aabde9",
    "текстильщики": "#ecab79",
    "технопарк": "#97d97d",
    "тульская": "#f3a6bf",
    "чистые пруды": "#ff8c77",
    "чкаловская": "#82d7cf",
    "шоссе энтузиастов": "#dfd491"
  }));

  const stations = new Set((window.MosMetroStationNames || []).map(normalize));
  const byStation = new Map([...stations].map((station, index) => {
    const hue = (24 + index * 137) % 360;
    return [station, `hsl(${hue} 78% 72%)`];
  }));

  window.MosMetroCardLabel = function (station) {
    if (!station) return "";
    const badge = document.createElement("span");
    badge.className = "ms-card-metro";
    const key = normalize(station);
    const color = catalogAccents.get(key) || byStation.get(key);
    if (color) badge.style.setProperty("--ms-station-accent", color);
    const icon = document.createElement("span");
    icon.className = "ms-card-metro-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "М";
    const prefix = document.createElement("span");
    prefix.className = "ms-visually-hidden";
    prefix.textContent = "Метро ";
    const name = document.createElement("span");
    name.textContent = station;
    badge.append(icon, prefix, name);
    return badge.outerHTML;
  };

  window.MosListingSummary = function (area, price, unit, metroMin) {
    return `<dl class="ms-listing-summary">
      <div><dt>Площадь</dt><dd>${area} м²</dd></div>
      <div><dt>${unit === "час" ? "За час" : "В месяц"}</dt><dd>${price}</dd></div>
      <div><dt>До метро</dt><dd>${Number.isFinite(metroMin) ? metroMin + " мин" : "—"}</dd></div>
    </dl>`;
  };
})();
