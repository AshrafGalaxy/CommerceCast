# Agent Rules and Guidelines

## Development & Best Practices
- **Frontend & Framework Constraints**: Pay extremely close attention to Next.js App Router rules. 
  - Never mix Server Component configs (e.g. `export const dynamic = 'force-dynamic'`) with Client Components (`'use client'`). Doing so breaks Fast Refresh.
  - Be highly vigilant about unescaped quotes (e.g. `It's` instead of `"It's"`) inside TSX files, as this can cause parsing errors and crash the Turbopack / PostCSS loaders.
  - **Smooth Scrolling**: Never apply `scroll-behavior: smooth` or `@apply scroll-smooth` on the `<html>` element via CSS. Next.js App Router detects this and emits a browser warning because it conflicts with the router's own scroll restoration. Instead, always add `data-scroll-behavior="smooth"` to the `<html>` element in `layout.tsx`.
  - **Iconography & Visual Assets**: Never use simple, generic, or unstyled icons (e.g. unstyled stars, generic sparkles, or default icons). Every icon and visual element must be top-tier, luxury SaaS quality — encased in bespoke micro-containers, glassmorphic pills, or subtle gradient fills that elevate the product's perceived value and aesthetic elegance.
  - **Global Border-Radius Design System**: Maintain one consistent Precision Sharp SaaS radius scale across the entire app:
    - Interactive controls (buttons, inputs, sidebar items, icon toggles, icon pods): `rounded-md` (`6px`).
    - Cards, modals, dialogs, and outer showcase panels: `rounded-lg` (`8px`).
    - Reserve `rounded-full` strictly for micro status dots, badges, and avatars; avoid `rounded-xl`, `rounded-2xl`, and `rounded-3xl`.
  - Never repeat mistakes related to dependencies, frameworks, Next.js, or frontend rendering environments.

## Git & Version Control
- **Commit Granularity**: Make a commit (and push) after each distinct type of change or logical feature. Do not stack too many changes together in a single commit. After any type of change in the code, the commit should be made to the repository.
- **Commit Tagline (40–60 Characters)**: The top commit subject line MUST be **40 to 60 characters** (never over 60), crisp, generalized, and in Conventional Commits format (`<type>(<scope>): <summary>`). Always include a short standard scope from this list: `ui`, `auth`, `api`, `ml`, `data`, `deps`, `ci`, `cfg`, `git`, `docs` (never long page names like `dashboard` or `landing`). NEVER put specific file names, font names, dependency version numbers, issue numbers, or process jargon in the top tagline—put all specific details inside the commit body. Avoid vague or unclear phrasing.
- **Commit Details Template**: Every commit should include a structured multi-line body under the 40–60 character tagline:
  ```text
  <type>(<scope>): <crisp 40-60 character summary>

  Summary:
  <Concise explanation of why and what changed>

  Changes:
  - <Specific change 1>
  - <Specific change 2>

  Verification:
  - <Checks/tests run and their result>

  Closes #<issue_number>
  ```
- **GitHub Issues Workflow & Format**:
  - Follow the full SDLC cycle for every change: **Propose & Approve → Create Issue (with labels) → Implement & Verify → Commit & Push → Closing Comment → Close Issue**.
  - Always ask the user before creating any new GitHub issue.
  - Only create genuinely useful, actionable issues (never vague `chore: clean up...` issues).
  - Always attach appropriate **labels/tags** when creating an issue (e.g., `bug`, `enhancement`, `documentation`).
  - New issues should be placed in **To Do** (not Backlog) on the GitHub Project board when project permissions are available.
  - Format issue bodies cleanly via `--body-file -` (heredoc) so markdown and newlines never break into literal escape symbols, keeping the structure simple and straightforward:
    ```markdown
    ### Problem
    - <Clear bullet describing the bug or gap>

    ### Tasks
    - [ ] <Actionable step 1>
    - [ ] <Actionable step 2>
    ```
  - **Closing Comments**: Whenever closing an issue, post a structured closing comment (`gh issue comment <id> --body-file -`) documenting what was implemented, which files changed, verification results, and the commit hash(es) for project history.
- **Local Dev/Test Scripts**: NEVER commit local testing or running scripts (e.g. `run.ps1`, `dev.ps1`, `scripts/dev.js`, `scripts/verify.js`, or custom runner scripts) to GitHub. Keep them strictly in `.gitignore` and preserve them for local developer use only.
