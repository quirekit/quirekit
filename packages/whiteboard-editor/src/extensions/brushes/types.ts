/** Scene contact centre and the symmetric matrix of squared nib radii. */
export interface NibContact {
  /** Contact centre along the paper's horizontal axis. */
  x: number;
  /** Contact centre along the paper's vertical axis. */
  y: number;
  /** Horizontal component of the contact ellipse. */
  xx: number;
  /** Off-diagonal component, preserving the projected angle. */
  xy: number;
  /** Vertical component of the contact ellipse. */
  yy: number;
}
