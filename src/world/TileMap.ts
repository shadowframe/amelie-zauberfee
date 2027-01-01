export type TilePlacer = (x: number, z: number) => void;

/** Place non-empty cells around the map centre; columns run +X, rows +Z. */
export function placeTiles(rows: readonly string[], size: number, legend: Readonly<Record<string, TilePlacer>>): void {
  const width = rows[0]?.length ?? 0;
  if (!width || rows.some(row => row.length !== width)) {
    throw new Error('Die Kachelkarte muss nichtleer und rechteckig sein.');
  }
  const centerX = (width - 1) / 2;
  const centerZ = (rows.length - 1) / 2;
  for (const [row, line] of rows.entries()) {
    for (let column = 0; column < width; column += 1) {
      const symbol = line[column]!;
      if (symbol === '.') continue;
      if (!Object.hasOwn(legend, symbol)) {
        throw new Error(`Unbekanntes Kartenzeichen ${JSON.stringify(symbol)} in Zeile ${row + 1}, Spalte ${column + 1}.`);
      }
      legend[symbol]!((column - centerX) * size, (row - centerZ) * size);
    }
  }
}
