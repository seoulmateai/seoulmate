import { z } from "zod";

// feed_comments.body CHECK (1–500) 와 같은 한도
export const feedCommentSchema = z
  .string()
  .trim()
  .min(1, "Write a comment first.")
  .max(500, "Comment must be 500 characters or fewer.");
