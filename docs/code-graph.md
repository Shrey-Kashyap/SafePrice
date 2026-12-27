# SafePrice code graph

## Before a change

Use Node 24, Git and [uv](https://docs.astral.sh/uv/). From the project root run:

```sh
npm run impact -- reviewHint "SKU not found in catalogue"
npm run impact -- initTabs "view-pricing" "future-plan" "Coming soon"
npm run impact -- seoHead "Explore sample files" "guide-link-grid"
```

The first argument is a function, module or other graph entity. The command runs the pinned Graphify CLI through uvx, refreshes graphify-out/graph.json and queries the first argument. It also lists matching tracked files and line numbers for each argument, tests first. New untracked files need a separate review. Code-only extraction disables model backends. Keep generated files local. No credentials are required to build the graph.

A lookup can miss dynamic selectors, generated HTML or text-only dependencies. Review the files it finds, follow callers, and search old and new labels. Never infer safety from an empty result. A tool failure returns nonzero even when literal matches are available.

## Inspect a CI graph

Open Actions → SafePrice code graph → the run for the PR revision or main commit → Artifacts. Download the ZIP, extract it and open graph.html locally. GRAPH_REPORT.md summarizes communities. graph.json supports graph queries. references.json contains a tracked file inventory, literal relationships for SQL tables, DOM IDs and simple link/button labels, plus line numbers for the example lookups. Repeated definitions in a file can indicate duplicate controls. Literal matches are candidates for review. Binary files, docs and unsupported languages may appear only in the inventory. SQL parsing in Graphify can be incomplete, so review migrations directly. Pull request artifacts represent the tested merge checkout. Retention is 14 days. Rebuild for a different commit or local edits.

To reproduce the full artifact locally in an isolated Python 3.12 environment:

```sh
python -m pip install -r scripts/graphify-requirements.txt
node scripts/impact.mjs --ci reviewHint "Explore sample files" "future-plan"
graphify explain reviewHint
graphify path render reviewHint
```

## Regression checklist

- A pricing removal touches navigation, DOM lookups, template composition, mobile layout, build assertions and browser tests. Keep positive coverage for the controls that stay.
- A duplicated link can break keyboard and browser navigation even if every destination is valid. Check accessible names on the rendered page. Avoid selecting the first duplicate just to pass.
- Run the affected tests and all relevant CI suites. For UI changes include real Chromium and the built HTML. When a job fails, check the rerun of previously cancelled jobs before reporting success.
