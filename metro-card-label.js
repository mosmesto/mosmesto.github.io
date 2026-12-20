(function () {
  const lines = [
    ["#e84b4e", ["Чистые пруды"]],
    ["#53ae72", ["Белорусская", "Динамо", "Кантемировская", "Маяковская", "Павелецкая", "Сокол", "Технопарк"]],
    ["#409cdb", ["Арбатская", "Бауманская", "Крылатское", "Курская"]],
    ["#40c4e7", ["Выставочная", "Деловой центр"]],
    ["#b77a51", ["Новослободская"]],
    ["#ff953c", ["Медведково", "Новые Черёмушки", "Проспект Мира"]],
    ["#a95fca", ["Планерная", "Пушкинская", "Текстильщики"]],
    ["#e6bb37", ["Шоссе Энтузиастов"]],
    ["#aeb4c0", ["Савёловская", "Тульская"]],
    ["#a9cc43", ["Трубная", "Чкаловская"]],
  ];
  const byStation = new Map(lines.flatMap(([color, stations]) => stations.map(station => [station, color])));

  window.MosMetroCardLabel = function (station) {
    if (!station) return "";
    const badge = document.createElement("span");
    badge.className = "ms-card-metro";
    const color = byStation.get(station);
    if (color) badge.style.setProperty("--ms-metro-line", color);
    badge.textContent = station;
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
