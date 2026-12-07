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
- Deployment failed with npm ENOENT (no `package.json`) because the project has no build step; fixed by adding a minimal `package.json` with a no-op build command so the deployment pipeline succeeds without altering the static site. If deployment errors recur, first check pipeline assumptions vs. the static-file structure.

## Open questions & assumptions

- User's name and actual content of each page not yet known.
- Whether the intro animation should play on every visit or once per visitor is unconfirmed.
- User may report visual mismatches ("looks different than expected") — details pending.
- Whether the added `package.json` causes issues in local preview is unconfirmed; user has not yet retried deployment.