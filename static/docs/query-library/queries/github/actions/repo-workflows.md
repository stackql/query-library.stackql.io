---
title: GitHub Actions workflows in a repository
description: Lists the GitHub Actions workflows in a repository with id, name, state and file path; the lookup that turns a workflow name into the id or file name that run history queries take.
verb: select
status: stable
providers: [github]
services: [actions]
tags: [github, actions, ci, workflows, inventory]
keywords: [workflow list, workflow id, workflow file, disabled workflows, ci pipelines, actions inventory]
intent_keywords:
  - list github actions workflows in a repo
  - what workflows does this repository have
  - find the workflow id for a github action
  - which workflows are disabled in my repo
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: owner
    type: identifier
    required: true
    description: Repository owner (organization or user)
    example: stackql
  - name: repo
    type: identifier
    required: true
    description: Repository name
    example: stackql
outputs:
  - name: id
    type: integer
    description: Numeric workflow id
  - name: name
    type: string
    description: Workflow display name from the workflow file
  - name: state
    type: string
    description: active, deleted, disabled_fork, disabled_inactivity or disabled_manually
  - name: path
    type: string
    description: Workflow file path, or a dynamic/ path for GitHub-managed workflows
  - name: created_at
    type: string
    description: Creation timestamp
  - name: updated_at
    type: string
    description: Last update timestamp
  - name: html_url
    type: string
    description: Link to the workflow file on GitHub
cost:
  fan_out: none
  expensive: false
  notes: Paginated transparently
related:
  - github/actions/workflow-run-history
  - github/repos/org-repos-list
author: Jeffrey Aven
author_company: StackQL Studios
last_verified: "2026-12-10"
---

Lists every GitHub Actions workflow registered in a repository, one row per
workflow. Use it to find the numeric id or file name of a workflow before
querying its run history, and to spot workflows that are no longer running
because they have been disabled.

## Query

```sql
SELECT
id,
name,
state,
path,
created_at,
updated_at,
html_url
FROM github.actions.workflows
WHERE owner = '{{owner}}'
AND repo = '{{repo}}';
```

## Variation: workflows that are not active

state is not an API filter, so this predicate is applied client-side after
the list is fetched:

```sql
SELECT
id,
name,
state,
path
FROM github.actions.workflows
WHERE owner = '{{owner}}'
AND repo = '{{repo}}'
AND state != 'active';
```

## Notes

The list method unpacks the workflows array from the API response, so id,
name, state and path are top-level columns. There is no workflows column to
explode, and the json_each(workflows) form found in older examples fails with
"no such column: workflows". Either the id or the file name at the end of path
(build.yml for .github/workflows/build.yml) is accepted as the workflow_id of
github/actions/workflow-run-history. Rows whose path starts with dynamic/ are
GitHub-managed workflows such as CodeQL, Dependabot and Copilot that have no
file in the repository; reference those by numeric id. state is one of active,
deleted, disabled_fork, disabled_inactivity or disabled_manually. GitHub
documents that anyone with read access to the repository can use this
endpoint, and that OAuth app tokens and personal access tokens (classic) need
the repo scope to use it with a private repository.
