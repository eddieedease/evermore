/** Tiny helpers to carve tile layouts from rectangles instead of hand-counted ASCII rows. */
export class GridBuilder {
  private readonly cells: string[][];

  constructor(
    public readonly cols: number,
    public readonly rows: number,
    fill: string,
  ) {
    this.cells = Array.from({ length: rows }, () => Array<string>(cols).fill(fill));
  }

  /** Fill an inclusive rectangle. */
  public rect(x1: number, y1: number, x2: number, y2: number, ch: string): this {
    for (let y = Math.max(0, y1); y <= Math.min(this.rows - 1, y2); y++) {
      for (let x = Math.max(0, x1); x <= Math.min(this.cols - 1, x2); x++) {
        this.cells[y][x] = ch;
      }
    }
    return this;
  }

  public set(x: number, y: number, ch: string): this {
    if (y >= 0 && y < this.rows && x >= 0 && x < this.cols) this.cells[y][x] = ch;
    return this;
  }

  public border(ch: string): this {
    this.rect(0, 0, this.cols - 1, 0, ch);
    this.rect(0, this.rows - 1, this.cols - 1, this.rows - 1, ch);
    this.rect(0, 0, 0, this.rows - 1, ch);
    this.rect(this.cols - 1, 0, this.cols - 1, this.rows - 1, ch);
    return this;
  }

  public build(): string[] {
    return this.cells.map((r) => r.join(''));
  }
}
