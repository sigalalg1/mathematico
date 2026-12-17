export interface Grade {
  id: number;
  enabled: boolean;
}

export interface Topic {
  id: string;
  gradeId: number;
  enabled: boolean;
  /**
   * Keeps the topic (and its route and code) in place while taking it out of
   * the student-facing list — used for units that have no activities to open
   * yet, which would otherwise lead to an empty screen. A `false` `enabled`
   * still lists the topic as a greyed-out "coming soon" teaser.
   */
  hidden?: boolean;
  path?: string;
}

export interface Game {
  id: string;
  enabled: boolean;
  path?: string;
  nameKey: string;
  /** Name to show where the activity stands alone (topic picker, last activity), when nameKey is only a label inside a hub. */
  displayNameKey?: string;
  descriptionKey: string;
  icon: string;
  /** Licensing: forces this activity to stay free regardless of its position in the topic. */
  free?: boolean;
}
