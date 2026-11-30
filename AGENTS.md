# Agent Guidelines

## Scope

- The main application is in the `mobile/` directory and uses Expo, React Native, TypeScript, and Expo Router.
- Check for local guidelines in the relevant directories before changing files. Guidelines in `.agents/skills/` apply only when the corresponding skill is relevant.
- Understand existing code patterns and style, then make the smallest changes needed to fulfill the request.
- Preserve existing user changes. Do not remove, overwrite, or clean up unrelated changes.

## Implementation and Validation

- Follow the naming, structure, and implementation patterns used in the relevant file or module.
- Add or update tests for behavior changes. Do not weaken or remove tests to make changes appear to pass.
- Run relevant checks from `mobile/`, such as `npm test` or `npm run audit`, when prerequisites are available and the checks are appropriate for the change.
- Do not claim a check passed if it was not run; report any skipped checks and the reasons for skipping them.
- Do not add dependencies or change configuration beyond what the task requires.

## Commit Rules

- Use the **Conventional Commits** format:

  ```text
  <type>[optional scope][!]: <description>
  ```

- Use an appropriate type, including `feat`, `fix`, `docs`, `style` (formatting without behavior changes), `refactor`, `perf`, `test`, `build`, `ci`, `chore`, and `revert`.
- Use a concise scope when it helps clarify the area of change, such as `feat(auth): add OTP login` or `fix(api): handle empty response`.
- Write a concise, specific description in imperative form, do not end it with a period, and prefer English to stay consistent with the project's commit history.
- For breaking changes, add `!` after the type or scope and explain the impact with a `BREAKING CHANGE:` footer.
- Add a body or footer only when needed to explain the reason, impact, or issue reference.
- Do not create commits, amend, rebase, or otherwise rewrite Git history unless the user explicitly requests it.
- If a commit is requested, inspect the status and diff first; stage only files related to the task. Do not include other existing working-tree changes.
- Before committing, review the staged changes and run `git diff --cached --check`. Use a commit message that follows the format above.