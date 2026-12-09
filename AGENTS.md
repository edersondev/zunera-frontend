# Frontend Agent Instructions

## Release Tags

Before creating a frontend Git tag:

1. Run `npm audit --legacy-peer-deps` in this repository.
2. If audit finds vulnerabilities, run `npm audit fix --legacy-peer-deps`. Resolve any remaining findings and rerun the full audit. Do not create a tag unless the full audit reports **0 vulnerabilities**.
3. If files changed, review the diff and run relevant checks, including the unit suite, build, and non-rewriting lint. Run focused browser checks when runtime behavior changed.
4. Rerun `npm audit --legacy-peer-deps` after all fixes and checks. A production-only audit result is not enough for the tag gate.
5. If files changed, commit and push the release changes as the **last preparation actions**. Complete all audits and checks before commit and push.
6. Create an annotated tag on the pushed commit and push the tag.
