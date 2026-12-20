# METIVRYX

AI-powered website optimization and technology consulting. Domains: metivryx.com, metivryx.ai.

**Current stage:** Neural Core prototype, waiting for review (delivery gate 2). The full website has not been built yet.

## What's here
| Path | What it is |
|---|---|
| `CLAUDE.md` | Shared build rules for Claude and ChatGPT |
| `docs/METIVRYX-DESIGN.md` | Design and Neural Core specification |
| `docs/ARCHITECTURE.md` | Recommended stack, performance and security plan |
| `docs/Web-Audit.md` | Audit and verification workbook (master template) |
| `docs/CHANGELOG.md` | What changed and who approved it |
| `prototype/neural-core/` | Standalone Neural Core prototype (`index.html` + `neural-core.js`, no build step) |

Logo concepts stay in Google Drive (`Brand/`) until a vector master exists.

## Run the prototype locally
```
cd prototype/neural-core
python3 -m http.server 8000   # then open http://localhost:8000
```

## Rules
- `main` is production. Work on `preview` or feature branches and open a pull request.
- Nothing is deployed to production without Jason's approval.
- Update `docs/CHANGELOG.md` and the specs when a decision is approved.
