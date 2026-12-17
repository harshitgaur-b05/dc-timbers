import { revalidatePath } from "next/cache";

/** Purge cached public pages after an admin change so edits show up immediately. */
export function revalidateSite() {
  revalidatePath("/", "layout");
}
