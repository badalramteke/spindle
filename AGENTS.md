# Project Rules & AI Pre-Flight Checklist (`AGENTS.md`)

> **Strict AI Rule:** When requirements are unclear, stop and ask for clarification. Do not invent features, database fields, APIs, user roles, env variables, or business rules.

---

## Mandatory Pre-Flight Read (Before Any Planning or Coding)

Whenever asked to implement a phase or feature, **read all required files first** (do not rely on memory or read only one file):

1. `README.md` *(if present)* and [Files/Problem_Statement.md](./Files/Problem_Statement.md)
2. [Files/PROJECT_SPEC.md](./Files/PROJECT_SPEC.md) — product scope, workflows, MVP exclusions, and business rules
3. [Files/TECH_STACK.md](./Files/TECH_STACK.md) — approved stack, hosting, and free-tier constraints
4. [Files/DATABASE_SCHEMA.md](./Files/DATABASE_SCHEMA.md) — exact tables, columns, enums, and RLS rules
5. [Files/API_CONTRACT.md](./Files/API_CONTRACT.md) — exact endpoints, inputs, outputs, and error format
6. [Files/BUILD_PHASES.md](./Files/BUILD_PHASES.md) — phase scope and Exit Criteria
7. [Files/ACCEPTANCE_CRITERIA.md](./Files/ACCEPTANCE_CRITERIA.md) — feature completion checklist
8. [.env.example](./.env.example) — exact environment variable names

---

## Strict Engineering Rules

1. **Do not implement future phases.** Work strictly on the single phase requested.
2. **Do not change the selected tech stack.** Follow [Files/TECH_STACK.md](./Files/TECH_STACK.md).
3. **Do not invent database tables or rename fields.** Update [Files/DATABASE_SCHEMA.md](./Files/DATABASE_SCHEMA.md) first (with user approval) if a change is truly needed.
4. **Do not invent API endpoints or fields.** Update [Files/API_CONTRACT.md](./Files/API_CONTRACT.md) first (with user approval) if a change is truly needed.
5. **If something is unclear, ask before coding.** Never guess missing requirements or design decisions.
6. **Follow the existing design and spec files.** Enforce all business rules in [Files/PROJECT_SPEC.md](./Files/PROJECT_SPEC.md) and security rules in [Files/API_CONTRACT.md](./Files/API_CONTRACT.md).
7. **Show the files you plan to change before making changes.**
8. **After coding, run tests/checks and report failures honestly.** Do not mark a phase complete until its Exit Criteria and matching [Files/ACCEPTANCE_CRITERIA.md](./Files/ACCEPTANCE_CRITERIA.md) checks pass.
9. **Update `Files/ACCEPTANCE_CRITERIA.md` only if behavior changes** (and only after confirming the behavior change with the user).
10. **Never place real secrets in Markdown files or commit them to GitHub.** Use only variables listed in [.env.example](./.env.example).
