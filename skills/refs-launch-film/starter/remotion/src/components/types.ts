import type { FilmPlan, PartPlan, ShotPlan } from "../lib/plan";

/** What every shot component gets. useCurrentFrame() inside it counts from the part's first frame. */
export type ShotProps = { plan: FilmPlan; shot: ShotPlan; part: PartPlan };
