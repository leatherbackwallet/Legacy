import { z } from "zod";
import { LIVING_STATUSES, VISIBILITY_LEVELS } from "@/constants/domain";

export const personFormSchema = z.object({
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  family_name: z.string().optional(),
  preferred_name: z.string().optional(),
  maiden_name: z.string().optional(),
  nickname: z.string().optional(),
  gender: z.string().optional(),
  pronouns: z.string().optional(),
  living_status: z.enum(LIVING_STATUSES),
  birth_date: z.string().optional(),
  death_date: z.string().optional(),
  birth_place: z.string().optional(),
  death_place: z.string().optional(),
  phone_number: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  short_bio: z.string().optional(),
  visibility_level: z.enum(VISIBILITY_LEVELS),
  primary_branch_id: z.string().optional(),
});

export type PersonFormValues = z.infer<typeof personFormSchema>;
