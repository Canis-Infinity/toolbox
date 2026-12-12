import { z } from "zod";
export const pageSelectionSchema = z
  .array(
    z.object({
      file: z.number().int().min(0).max(19),
      page: z.number().int().min(1).max(1000),
      rotation: z.union([
        z.literal(0),
        z.literal(90),
        z.literal(180),
        z.literal(270),
      ]),
      splitAfter: z.boolean().optional(),
    }),
  )
  .min(1)
  .max(1000);
export type PageSelection = {
  file: number;
  page: number;
  rotation: number;
  splitAfter?: boolean;
};
export type ConversionOptions = {
  kind: string;
  target?: string;
  action?: string;
  pages?: string;
  passwords?: string[];
  selection?: PageSelection[];
};
