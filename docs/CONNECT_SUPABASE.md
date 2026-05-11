# Connect Family Tree to Supabase and GitHub Pages

This guide walks through wiring the app in this repository to your Supabase project and publishing the static frontend to GitHub Pages.

## Prerequisites

- A GitHub account and a repository containing this project.
- A Supabase account at [https://supabase.com](https://supabase.com).

## Part 1 — Create the Supabase project

1. In the Supabase dashboard, choose **New project**.
2. Pick a strong database password and region close to your users.
3. Wait until the project finishes provisioning.

## Part 2 — Run database migrations

**Order is mandatory.** If you run `03` or `04` before `00`, you will see errors like `relation "public.persons" does not exist`. Always start with **`20250511000000_init.sql`** and wait until it finishes successfully before opening the next file.

1. Install the [Supabase CLI](https://supabase.com/docs/guides/cli) if you want to push migrations from your machine, **or** use the **SQL Editor** in the dashboard.
2. Open the SQL editor and paste the contents of these files **in this exact order** (new query for each file, run to completion — do not skip `00`):
   - [supabase/migrations/20250511000000_init.sql](../supabase/migrations/20250511000000_init.sql)
   - [supabase/migrations/20250511000001_storage_avatars.sql](../supabase/migrations/20250511000001_storage_avatars.sql)
   - [supabase/migrations/20250511000002_owner_superuser_rls.sql](../supabase/migrations/20250511000002_owner_superuser_rls.sql) — aligns RLS with “owner = only deleter / only invite manager”; safe to run after `00` even if `00` already included similar policies (script is idempotent).
   - [supabase/migrations/20250511000003_family_branches.sql](../supabase/migrations/20250511000003_family_branches.sql) — named **family lines** inside one workspace, optional branch-scoped editors, `persons.primary_branch_id`, and updated `create_family_with_owner` (creates a default “Main line”).
   - [supabase/migrations/20250511000004_family_name_and_branch_rls_links.sql](../supabase/migrations/20250511000004_family_name_and_branch_rls_links.sql) — `persons.family_name` (clan/house, separate from `last_name`) and branch-aware RLS on **couple** and **child-parent** links.
3. If the app errors with **could not find … `create_family_with_owner`**, either migration `00` (or `03`, which replaces that RPC) did not run successfully, or the API schema cache is stale — see **Troubleshooting** below.

### Troubleshooting

| Symptom | What to do |
|--------|--------------|
| `relation "public.persons" does not exist` | You ran a later migration before `00`. In SQL Editor, run **`20250511000000_init.sql`** in full first. Check **Table editor** for a `persons` table. |
| `Missing function public.person_branch_allowed` | Run **`20250511000003_family_branches.sql`** before `04`. |
| `could not find … create_family_with_owner … schema cache` | After `00` and `03` succeed, reload the API: in SQL Editor run `select pg_notify('pgrst', 'reload schema');` then wait ~30 seconds and retry the app. Confirm **Database → Functions** lists `create_family_with_owner`. |
| Wrong Supabase project | `.env` `VITE_SUPABASE_URL` must match the project where you ran the SQL (check the project ref in the dashboard URL). |

These scripts create:

- Core tables (`families`, `family_members`, `persons`, `couple_relationships`, `child_parent_relationships`, `media`, `events`, `notes`, `sources`, `audit_logs`, `invitations`).
- Row Level Security: **owner** can delete people/relationship rows, manage invites, and change family membership; **editor+** can insert/update tree data; **contributor** can add people; all members can read per policy.
- RPC functions `create_family_with_owner(text)` and `accept_invitation(text)` for safe bootstrapping and invite acceptance.
- Storage bucket `avatars` with policies keyed on the first path segment (`family_id`).

## Part 3 — Authentication settings

1. In Supabase: **Authentication → URL configuration**.
2. Set **Site URL** to your production origin (for GitHub Pages, e.g. `https://YOUR_USER.github.io/YOUR_REPO/` — include trailing slash only if you use it consistently).
3. Under **Redirect URLs**, add:
   - `http://localhost:5173/**` (Vite default dev server).
   - Your GitHub Pages URL with `/**` if Supabase allows wildcards, or exact paths you use after login (e.g. `https://YOUR_USER.github.io/YOUR_REPO/`).

If you use email confirmation, ensure templates and redirect URLs match your deployed origin.

## Part 4 — API keys for the Vite app

1. Go to **Project Settings → API**.
2. Copy **Project URL** and the **anon public** key (not the service role key).

## Part 5 — Local environment

1. In the project root, copy `.env.example` to `.env`.
2. Set:

   ```bash
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```

3. Run `npm install` then `npm run dev` and open the URL shown in the terminal.
4. Sign up, complete **Create your family workspace**, then add people and relationships.

## Part 6 — GitHub Pages deployment

1. In `vite.config.ts`, set `base` to your repo path if the site is not at the domain root, for example:

   ```ts
   base: "/YOUR_REPO_NAME/",
   ```

2. Build: `npm run build` — output is in `dist/`.
3. Publish `dist/` to GitHub Pages (Actions workflow, `gh-pages` branch, or any static host). SPA deep links require a **404 fallback to `index.html`** for client-side routes; GitHub Pages needs a `404.html` copy of `index.html` or a small [SPA redirect snippet](https://github.com/rafgraph/spa-github-pages) in your workflow.

4. In Supabase Auth URL settings, ensure the **Site URL** and **Redirect URLs** include your real GitHub Pages origin.

## Part 7 — Smoke checklist

- [ ] Sign up / sign in works from production URL.
- [ ] `create_family_with_owner` creates a row in `families` and `family_members` with role `owner`.
- [ ] Persons, couples, and child-parent rows respect RLS for your user.
- [ ] Profile photo upload works (bucket `avatars`, path starts with `family_id`).
- [ ] Invites: admin creates invite, copy link, second account accepts via `/invite/:token`.
- [ ] Activity tab shows `audit_logs` rows after edits.

## Troubleshooting

- **RLS errors on insert**: Confirm your user appears in `family_members` for that `family_id` and that your role meets the policy (e.g. `editor` for updates).
- **Storage upload failed**: Confirm bucket `avatars` exists and storage policies ran; path must start with a `family_id` you belong to.
- **Invite accept fails**: Token expired, already accepted, or user already in family (unique `family_id, user_id`).

For schema changes after go-live, add new numbered migration files under `supabase/migrations/` and apply them in order.
