// Expand only rectangular grids. Do not infer missing cells or flatten merged amount columns.
export function htmlRows($, table) {
  const records = $(table).find("tr").toArray();
  if (records.length > 1000 || $(table).find("table").length) return [];
  const grid = records.map(() => []);
  let headers = 0;
  for (const [i, row] of records.entries()) {
    const cells = $(row).children("th,td").toArray();
    const header =
      i === 0 || (i === headers && cells.every((cell) => cell.name === "th"));
    if (header) headers++;
    let x = 0;
    for (const cell of cells) {
      while (grid[i][x] !== undefined) x++;
      const width = Number($(cell).attr("colspan") ?? 1),
        height = Number($(cell).attr("rowspan") ?? 1);
      if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1 ||
        x + width > 64 ||
        i + height > records.length ||
        (!header && width !== 1)
      )
        return [];
      const value = $(cell).text().replace(/\s+/g, " ").trim();
      if (!value || value.includes(" | ") || value.includes(" = ")) return [];
      for (let y = i; y < i + height; y++)
        for (let k = x; k < x + width; k++) {
          if (grid[y][k] !== undefined) return [];
          grid[y][k] = value;
        }
      x += width;
    }
  }
  if (
    !grid.length ||
    grid.some(
      (line) =>
        line.length !== grid[0].length || Array.from(line).some((v) => !v),
    )
  )
    return [];
  const labels = grid[0].map((_, x) =>
    [...new Set(grid.slice(0, headers).map((line) => line[x]))].join(" / "),
  );
  if (new Set(labels).size !== labels.length) return [];
  return grid
    .slice(headers)
    .map((line) =>
      line.map((value, x) => labels[x] + " = " + value).join(" | "),
    );
}

// Preserve page order and split widely separated text runs only if they align with a recognized header.
export function pdfLines(items) {
  const lines = [];
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const y = Math.round(item.transform[5]);
    let line = lines.at(-1);
    if (!line || Math.abs(line.y - y) > 2) {
      line = { y, cells: [] };
      lines.push(line);
    }
    const x = item.transform[4],
      last = line.cells.at(-1);
    if (last && x - last.end < 14 && x >= last.x) {
      last.value += " " + item.str.trim();
      last.end = x + item.width;
    } else line.cells.push({ x, end: x + item.width, value: item.str.trim() });
  }
  let header;
  return lines.map(({ cells }) => {
    const plain = cells.map((c) => c.value).join(" ");
    if (
      cells.length >= 2 &&
      cells.every((c) =>
        /^(product|segment|condition|monthly fee|annual fee|interest rate p\.a\.|effective from|valid until|tenure|category)$/i.test(
          c.value,
        ),
      )
    ) {
      header = cells;
      return plain;
    }
    if (
      header &&
      cells.length === header.length &&
      cells.every((c, i) => Math.abs(c.x - header[i].x) < 4)
    ) {
      return cells.map((c, i) => header[i].value + " = " + c.value).join(" | ");
    }
    header = null;
    return plain;
  });
}
