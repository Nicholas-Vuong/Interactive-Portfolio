# Project memory

## Product intent & audience

- Personal portfolio website for the user, presented as a static HTML site (no install/build needed).
- Pages: home, experience, projects, skills, contact, and a "hangar" page (likely a playful/extras page).
- Audience: presumably recruiters/visitors viewing the user's profile.

## Brand personality & voice

- Playful, tech-flavored personality: animated voxel robot battlefield intro, "Skip intro" button, "hangar" page naming — sci-fi/robotics theme woven into navigation and copy.

## Visual design & UX direction

- Home page features an animated voxel robot battlefield scene with a "Skip intro" control, the user's name, and navigation.
- Intro animation precedes the home page; skipping should be easy and discoverable.
- Site runs entirely from static files; preview works without setup.

## Decisions, constraints & rationale

- Built as plain HTML pages rather than a framework — keeps it lightweight and instantly previewable; preserve this when making changes.
- Deployment pipeline requires an output directory to publish. Fixed in two stages: first a minimal `package.json` with a no-op build command (npm ENOENT), then a build step that copies all site files into a `dist/` folder for the publisher.
- All six pages, styles, scripts, resume PDF, and site icon are verified present in `dist`; pages use relative links so they work from any published location. Source files are untouched — `dist` is just a packaged copy.
- If deployment fails again, first check pipeline assumptions (build command, output dir) vs. the static-file structure rather than restructuring the site.

## Open questions & assumptions

- User's name and actual content of each page not yet known.
- Whether the intro animation should play on every visit or once per visitor is unconfirmed.
- User may report visual mismatches ("looks different than expected") — details pending.
- Whether the fixed deployment (with `dist` output) succeeds on user's retry is unconfirmed; pipeline may evolve its expected output directory name.