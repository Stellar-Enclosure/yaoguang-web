# yaoguang-web

[English](README.md) | [中文](README.zh-CN.md)

React knowledge-base and Wiki workspace for Stellar Enclosure's Yaoguang platform. All first-party modules start at **0.0.1**.

## Pages and capabilities

| Route | Function |
|---|---|
| `/knowledge` | Browse/create knowledge bases and open workspaces visible to the current user. |
| `/knowledge/:kbId` | Configure a knowledge base and members, upload/manage document revisions, inspect/retry jobs, request reindexing and ask questions with cited evidence. |
| `/knowledge/:kbId/wiki/:pageId` | Read/edit Wiki pages, inspect revisions and evidence/relationships, publish and unpublish according to capabilities. |

Page entry points are in [src/app/App.tsx](src/app/App.tsx), [knowledge features](src/features/knowledge/) and [Wiki features](src/features/wiki/). [Knowledge](src/api/knowledge.ts) and [Wiki](src/api/wiki.ts) clients retain the existing `/api/v1/yuheng/admin` API prefix while calling [yaoguang-service](https://github.com/Stellar-Enclosure/yaoguang-service).

The workspace uses a dedicated PUBLIC registration with S256 PKCE, a Yaoguang Resource Bearer, and the existing `yuheng:knowledge:*` capabilities. Access is checked by capability and knowledge-base membership. Yuheng gateway/MCP/LLM administration is owned by [yuheng-web](https://github.com/Stellar-Enclosure/yuheng-web); this repository currently implements the knowledge/Wiki portion of Yaoguang's broader roadmap.


## HTTPS authorization configuration

Set `VITE_YAOGUANG_OAUTH_CONFIG` at build time. The JSON object contains `webOrigin`, `activeResource` (the approved default Yaoguang registration ID), and `workspaces.yaoguang` (the approved tenant registrations). Each registration binds the `id`, `clientId`, `tenantId`, tenant `issuer`, authorization and token endpoints, `jwksUri`, `resource`, `apiBaseUrl`, `scopes`, `browserBound`, and exact `redirectUri` with an optional `popupRedirectUri`. Resource and API base stay fixed across registrations for one workspace. Optional `workspaces.yuheng` requires its own Resource and same-realm registration for any authorized selection.

Set `VITE_BASE_PATH` to the application prefix. For a non-root build, set `APP_BASE_PATH` to the same prefix in the static container. Serve the exact `/auth/oidc/callback/<id>` and optional `/auth/oidc/popup/<id>` callbacks and `/auth/standalone/<id>` through the SPA fallback under that prefix. Allow the approved browser origin on the issuer and Resource APIs as required by CORS. Set `VITE_PERMISSION_NAMESPACE` and `VITE_PERMISSION_ENVIRONMENT` to the deployed catalog scope. Bearer grants stay in memory. Local logout clears the grants and pending requests. SSO logout also opens the issuer's confirmation page.

## Build and test

Requires Node 24 and npm 11. After the SDKs are published:

```bash
npm ci
npm run build
npm test -- --run
```

For the initial release before npm publication, clone `web-sdk` next to this repository:

```bash
node ../web-sdk/scripts/verify-consumers.mjs \
  --workspace "$(cd .. && pwd)" \
  --cache "$HOME/.npm" \
  --output "$(cd ../web-sdk && pwd)/dist/npm-release" \
  --consumer yaoguang-web --phase verify --online true
```

The verifier uses actual pack checksums and official registry addresses in the committed lock, then validates offline installation. It never publishes packages.

## Knowledge workspace

Owns `/knowledge`, `/knowledge/:kbId`, and `/knowledge/:kbId/wiki/:pageId`. Authentication is scoped to the Yaoguang Resource. Existing `yuheng:knowledge:*` capabilities and API paths remain. Vite development port is 18145; no server starts automatically.

## Application delivery (no package publication)

This repository is a frontend application, not a library. Its `package.json` remains `private: true`; do not publish it to npm or Maven Central. Publish only the reusable packages owned by [web-sdk](https://github.com/Stellar-Enclosure/web-sdk#publish-to-npmjs).

```bash
npm ci
npm test
npm run build
```

Deploy the resulting `dist/` directory as static application assets. Before the first SDK publication, use the Build section's local consumer verification instead of `npm ci` against the public registry. These commands do not start a server.

## Compatibility and publication

Java packages/classes, Bean names, configuration keys, OAuth/RPC identities, APIs, and database ownership are retained. Existing SQL and DDL history are copied byte for byte. Artifact/build versions and necessary build paths change. A successful build does not imply application startup or live infrastructure acceptance.

Git pushes run validation only. Central and npm publication are separate user actions. CI defaults to initial source bootstrap; after publication set `STELLAR_USE_SOURCE_BOOTSTRAP=false` to consume published artifacts directly. Private organizations may supply the Actions secret `STELLAR_ENCLOSURE_READ_TOKEN` with repository read access.

Original MIT/LGPL licenses and author attribution are preserved.

## Permission manifest builds and controlled delivery

`npm run build` uses the explicit SDK tool checkout to prepare the digest-pinned RBAC contract, scan and validate all declared modules, typecheck, and build Vite assets. It writes a FULL manifest and artifact record under `.generated/permissions/`, and embeds matching build identifiers in `dist/permission-build.json`. A failed build removes its current success evidence. The frontend owns its APP/MENU/PAGE/COMPONENT/BUTTON declarations; API and FIELD entries reference backend definitions. Form writes require the current identity snapshot, matching field catalog, backend `inputBinding`, and the field's write expression.

For local source verification, provide absolute reviewed paths. The current `permission-toolchain.local.lock.json` has mode `LOCAL_UNCOMMITTED`; it permits offline validation and rejects online registration and distribution. `PAC_CONTRACT_ARTIFACT` must name the exact JAR whose SHA-256 is recorded by that lock. These variables contain paths and build metadata only.

```sh
export PAC_SDK_DIR=/absolute/path/to/web-sdk
export PAC_TOOLCHAIN_LOCK="$PWD/permission-toolchain.local.lock.json"
export PAC_CONTRACT_ARTIFACT=/absolute/path/to/reviewed-permission-contract.jar
npm ci --offline --ignore-scripts
npm run typecheck
npm test -- --run --testTimeout=15000
npm run build
python3 scripts/permission-ci.test.py
node "$PAC_SDK_DIR/scripts/permissions/ci.mjs" --phase validate \
  --lock "$PAC_TOOLCHAIN_LOCK" --manifest .generated/permissions/manifest-v1.json \
  --evidence .generated/permissions/artifact-record.json --artifact dist \
  --output-dir .generated/permission-ci
```

Install the same reviewed SDK tarballs into the npm cache before `npm ci --offline`; use `web-sdk/scripts/verify-consumers.mjs --phase prepare` and then `--phase verify` for the six-consumer lock/integrity check. An npm cache or an offline source build is not npm registry publication.

CI requires a real `permission-toolchain.lock.json` in `PINNED_COMMIT` mode, a clean SDK checkout at its exact commit, and a digest-matching RC artifact. No immutable toolchain pin or target account is fabricated in this working tree. Configure the non-secret `permission-targets.json` with the exact scope, producer, issuer, client and allowed service scopes before enabling delivery. Namespace/environment build settings must match the deployed authorization snapshot.

The normal GitHub/GitLab pipelines perform offline checks and package artifact evidence. Pull requests receive no registration credential. The separate protected delivery phase explicitly chooses `register` or `activate`; registration uses one stable operation ID, and pending/unknown outcomes remain exit code 6 and must be queried with that same ID. Registration does not grant roles or activate a version. Activation consumes the exact successful build plus fresh trusted deployment/readiness evidence and the complete producer selection with existing qualification IDs. The server independently rechecks scope, ownership, revisions and qualification. Keep credentials in protected owner-only files; do not place them in command arguments, manifests, reports or source.

Local unit/build evidence does not prove PostgreSQL migrations, browser/SSO behavior, deployed artifact readiness, real CI runs, or remote registration/activation. Those require the separately prepared environment. None of these commands starts an application, database, container or browser.

GitLab activation additionally requires protected `PERMISSION_DEPLOYMENT_JOB_NAME` (the exact name of a separate successful deployment job) and `PERMISSION_GITLAB_READ_TOKEN_FILE` (an absolute owner-only file containing a `read_api` token). Deployment evidence includes `gitlab: {projectId, pipelineId, jobId}` using decimal strings from the current project. The adapter reads that job and successful pipeline from the configured GitLab API, checks the current protected ref/commit and fresh readiness, and compares the original `permission-deployment.json` job artifact with the local proof. The API must share the `CI_SERVER_URL` HTTPS origin; artifact CDN redirects never receive the API token. These external variables and deployment jobs still require environment configuration and verification.

## RAG retrieval and evaluation

The retrieval lab and assistant verify current tenant page and action permissions from my-data-scope before mounting. The general knowledge read capability alone does not grant RAG execution. Missing permissions and authorization query failures are shown with retry. The retrieval lab at `/retrieval` sends Hybrid, Vector or Keyword queries to the existing workspace API. Final-score, vector-similarity and reranker thresholds have separate controls. Optional query rewriting and reranking are configured per text request. Reranking selects AUTO, LOCAL or CLOUD without sending a provider alias; the response shows the effective backend, elapsed time and any skip or fallback reason. Server-side knowledge-base policy controls cloud access. Retrieval results show raw fusion scores, final scores, the executed channels and any degradation reported by the service. Image queries retain their existing multimodal contract.

Expand Retrieval evaluation to run a JSON dataset containing `question` and `expectedDocumentIds` against all three search modes with the current knowledge-base and folder scope. Document IDs must be strings. Optional caseId, reference and category annotations are accepted and preserved in exported rows. The browser reports document-level recall, precision, MRR and nDCG, records failed calls separately and exports the completed rows as JSON. Stop cancels the in-flight request. Authentication or permission loss stops the run. These measurements require user-supplied ground truth and live retrieval responses.
