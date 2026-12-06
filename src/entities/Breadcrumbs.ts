/**
 * Trail of positions a leader has actually walked. A follower that walks the
 * trail instead of a straight line can never get wedged behind walls the
 * leader went around.
 */
export class Breadcrumbs {
  private points: Array<{ x: number; y: number }> = [];

  constructor(
    private readonly spacing = 10,
    private readonly maxPoints = 48,
    /** A jump larger than this (teleport / respawn) invalidates the trail. */
    private readonly breakDistance = 48,
  ) {}

  public record(x: number, y: number): void {
    const last = this.points[this.points.length - 1];
    if (last) {
      const d = Math.hypot(x - last.x, y - last.y);
      if (d > this.breakDistance) {
        this.points = [];
      } else if (d < this.spacing) {
        return;
      }
    }
    this.points.push({ x, y });
    if (this.points.length > this.maxPoints) this.points.shift();
  }

  public clear(): void {
    this.points = [];
  }

  /**
   * Next waypoint for a follower at (fx, fy). Skips ahead to the newest point
   * the follower is already close to, so loops in the trail get cut short.
   * Returns null when the trail is empty (follower should head for the leader).
   */
  public next(fx: number, fy: number, reach = 9): { x: number; y: number } | null {
    for (let i = this.points.length - 1; i >= 0; i--) {
      const p = this.points[i];
      if (Math.hypot(fx - p.x, fy - p.y) <= reach) {
        this.points.splice(0, i + 1);
        break;
      }
    }
    return this.points[0] ?? null;
  }

  /** A walkable spot just behind the leader (for "catch up" teleports). */
  public behindLeader(stepsBack = 3): { x: number; y: number } | null {
    if (this.points.length === 0) return null;
    return this.points[Math.max(0, this.points.length - 1 - stepsBack)];
  }
}
