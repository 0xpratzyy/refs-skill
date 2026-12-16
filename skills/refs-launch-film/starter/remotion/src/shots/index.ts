// Your shots. Every shot without an entry here renders the labelled placeholder.
// To replace shot 1: copy ExampleShot.tsx to Shot1.tsx, build it, then register it:
//   import { Shot1 } from "./Shot1";
//   export const SHOTS = { 1: Shot1 };
// A shot with internal cuts renders once per picture: use props.part (index, count, startS, endS) to tell them apart.
import type React from "react";
import type { ShotProps } from "../components/types";

export const SHOTS: Record<number, React.FC<ShotProps>> = {};
