# Project memory

## Product intent & audience

- Personal portfolio website for the user (Nicholas Vuong), presented as a static HTML site (no install/build needed). GitHub repo: `Nicholas-Vuong/Interactive-Portfolio`, which mirrors the local project.
- Pages: home, experience, projects, skills, contact, and a "hangar" page (playful/extras page).
- Audience: presumably recruiters/visitors viewing the user's profile.

## Brand personality & voice

- Playful, tech-flavored personality: animated voxel robot battlefield intro, "Skip intro" button, "hangar" page naming — sci-fi/robotics theme woven into navigation and copy.
- "NV" voxel logo (red N, blue V) is the brand mark: appears in every page header and the intro animation; the browser-tab favicon has been updated to match the same voxel NV mark (replacing an older cube design).

## Visual design & UX direction

- Home page features an animated voxel robot battlefield scene with a "Skip intro" control, the user's name, and navigation.
- Logo style: voxel/blocky letterforms on dark background; red "N" + blue "V". Keep favicon consistent with header logo.
- Site runs entirely from static files; preview works without setup.

## Decisions, constraints & rationale

- Built as plain HTML pages rather than a framework — keeps it lightweight and instantly previewable; preserve this when making changes.
- Deployment pipeline requires an output directory. Fixed previously via minimal `package.json` (no-op build) plus a build step that copies all site files into `dist/`; relative links let pages work from any published location. `dist` is a packaged copy only — source files are untouched.
- For the NV logo change, only the favicon needed updating (header logo already voxel NV); the publishable copy was rebuilt with the new icon.
- If deployment fails again, first check pipeline assumptions (build command, output dir) vs. the static-file structure rather than restructuring the site.

## Open questions & assumptions

- Whether the current site content (beyond branding) matches what the user wants — the repo/local match was verified, but per-page content hasn't been reviewed with the user.
- Whether the intro animation should play on every visit or once per visitor is unconfirmed.
- User previously mentioned possible visual mismatches ("looks different than expected") — details pending; may relate to logo/branding.
- Whether the latest deployment (with updated favicon in `dist`) succeeds on the user's retry is unconfirmed; pipeline output directory name may evolve.
- User may still want a full logo redesign (different colors/shape beyond the voxel style) — offered but not requested.