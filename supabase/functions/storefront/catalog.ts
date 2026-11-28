import { offers as catalog } from "./catalog.js";

export type Offer = { title: string; once?: number; monthly?: number; weekly?: number; stages: string[]; ship?: boolean };
export const offers: Record<string, Offer> = catalog;
