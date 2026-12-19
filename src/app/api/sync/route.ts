import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthorized } from "@/lib/sync/auth";
import { fetchFeed, listSchoolsToSync, syncSchools } from "@/lib/sync/run";
import { supabaseEventStore } from "@/lib/ics/sync";

// Downloading and saving a few hundred events takes seconds; this is a generous ceiling.
export const maxDuration = 60;

/**
 * Syncs every school's athletics calendar. Called once a day by a GitHub Actions workflow with
 * `Authorization: Bearer <SYNC_SECRET>`. POST only, so link previews and crawlers can't trigger it.
 *
 * 200: every school synced. 500: at least one failed (so the workflow run turns red).
 */
export async function POST(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"), process.env.SYNC_SECRET)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = createAdminClient();
    const schools = await listSchoolsToSync(db);
    const results = await syncSchools(schools, { store: supabaseEventStore(db), fetchFeed });
    const ok = results.every((r) => r.ok);
    if (!ok) console.error("Sync finished with errors", results);
    return Response.json({ ok, results }, { status: ok ? 200 : 500 });
  } catch (error) {
    console.error("Sync failed", error);
    return Response.json({ ok: false, error: "Sync failed; see server logs" }, { status: 500 });
  }
}
