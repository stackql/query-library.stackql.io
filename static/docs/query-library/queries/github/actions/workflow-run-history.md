---
title: GitHub Actions run history for a workflow
description: Lists the runs of one GitHub Actions workflow created in a date range with trigger, branch, outcome and wall-clock duration; the CI reliability and build time view.
verb: select
status: stable
providers: [github]
services: [actions]
tags: [github, actions, ci, workflows, delivery]
keywords: [workflow runs, build history, ci failures, build duration, pass rate, pipeline reliability]
intent_keywords:
  - show recent runs of a github actions workflow
  - is my ci build passing
  - how long do builds take
  - what is the failure rate of this workflow
  - list failed workflow runs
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
  - name: workflow_id
    type: string
    required: true
    description: Workflow file name (build.yml) or numeric workflow id, from github/actions/repo-workflows
    example: build.yml
  - name: created
    type: string
    required: true
    description: Run creation date range in GitHub search syntax, e.g. 2026-11-01..2026-11-30 or >=2026-11-01
    example: 2026-11-01..2026-11-30
outputs:
  - name: id
    type: integer
    description: Run id
  - name: run_number
    type: integer
    description: Sequential run number for the workflow
  - name: run_attempt
    type: integer
    description: Attempt number, greater than 1 when the run was re-run
  - name: event
    type: string
    description: Triggering event, e.g. push, pull_request, schedule, workflow_dispatch
  - name: status
    type: string
    description: Run status, e.g. queued, in_progress, completed
  - name: conclusion
    type: string
    description: Outcome of a completed run, e.g. success, failure, cancelled; null while running
  - name: head_branch
    type: string
    description: Branch the run executed against
  - name: display_title
    type: string
    description: Commit message or pull request title shown for the run
  - name: actor
    type: string
    description: Login of the user that triggered the run
  - name: created_at
    type: string
    description: Timestamp the run was first created
  - name: run_started_at
    type: string
    description: Start timestamp of the latest attempt
  - name: duration_minutes
    type: number
    description: Minutes from run_started_at to the run's last update
  - name: html_url
    type: string
    description: Link to the run on GitHub
cost:
  fan_out: none
  expensive: false
  notes: Paginated transparently; one request per 100 runs, and GitHub returns at most 1,000 runs per filtered search
related:
  - github/actions/repo-workflows
  - github/repos/commit-activity-trend
  - github/repos/release-cadence
author: Jeffrey Aven
author_company: StackQL Studios
last_verified: "2026-12-10"
---

Lists the runs of a single GitHub Actions workflow created within a date range,
newest first, with what triggered each run, the branch, the outcome and how
long it took. Scan conclusion for failures and duration_minutes for build time
drift; the summary variation turns the same range into a pass rate.

## Query

```sql
SELECT
id,
run_number,
run_attempt,
event,
status,
conclusion,
head_branch,
display_title,
json_extract(actor, '$.login') as actor,
created_at,
run_started_at,
ROUND((julianday(updated_at) - julianday(run_started_at)) * 1440, 1) as duration_minutes,
html_url
FROM github.actions.workflow_runs
WHERE owner = '{{owner}}'
AND repo = '{{repo}}'
AND workflow_id = '{{workflow_id}}'
AND created = '{{created}}'
AND per_page = 100
ORDER BY created_at DESC;
```

## Variation: outcome summary

Grouping completed runs by conclusion gives the pass rate and the mean duration
of each outcome. status = 'completed' is a server-side filter, so in-progress
runs are never fetched:

```sql
SELECT
conclusion,
COUNT(*) as runs,
ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) as pct_of_runs,
ROUND(AVG((julianday(updated_at) - julianday(run_started_at)) * 1440), 1) as avg_duration_minutes
FROM github.actions.workflow_runs
WHERE owner = '{{owner}}'
AND repo = '{{repo}}'
AND workflow_id = '{{workflow_id}}'
AND created = '{{created}}'
AND status = 'completed'
AND per_page = 100
GROUP BY conclusion
ORDER BY runs DESC;
```

## Variation: failed runs on one branch

branch is an API filter, so only runs on that branch are fetched; the
conclusion predicate is then applied client-side:

```sql
SELECT
id,
run_number,
event,
display_title,
json_extract(actor, '$.login') as actor,
created_at,
html_url
FROM github.actions.workflow_runs
WHERE owner = '{{owner}}'
AND repo = '{{repo}}'
AND workflow_id = '{{workflow_id}}'
AND created = '{{created}}'
AND branch = 'main'
AND conclusion = 'failure'
AND per_page = 100
ORDER BY created_at DESC;
```

## Notes

workflow_id takes either the workflow file name or the numeric id; both come
from github/actions/repo-workflows, and GitHub-managed workflows under a
dynamic/ path have no file name, so use their id. The created range is required
here to bound the fetch: stackql follows the pagination links and returns
every matching run, and per_page = 100 only reduces the number of requests.
GitHub documents that this endpoint returns up to 1,000 results for each
search when the actor, branch, check_suite_id, created, event, head_sha or
status parameters are used, so a range holding more than 1,000 runs is
incomplete - split it into narrower ranges. created uses GitHub search date
syntax: a closed range 2026-11-01..2026-11-30, or an open bound such as
>=2026-11-01. A re-run keeps created_at and increments run_attempt while
run_started_at moves to the start of the latest attempt, so duration_minutes
measures the latest attempt only. It is wall-clock time to the run's last
update, which for a completed run includes time jobs spent queued for a
runner, for a cancelled run is the time until cancellation, and for a run
still in progress is the time elapsed so far. Filter outcomes on conclusion,
not status: status is both an API parameter and a response column, and
stackql sends it to the API and also applies the predicate to the returned
status column, which holds completed for every finished run. status =
'completed' or 'in_progress' therefore works, but status = 'failure' or
'success' returns no rows even though the API accepts conclusion values there.
The same applies to actor, whose column is an object: actor = 'login' returns
no rows, so filter with json_extract(actor, '$.login') = 'login' instead.
branch has no same-named column and event's column holds the same value the
API filters on, so both work as server-side filters; predicates on other
columns such as conclusion are applied client-side after every page is
fetched. GitHub
documents that anyone with read access to the repository can use this
endpoint, and that OAuth app tokens and personal access tokens (classic) need
the repo scope for a private repository. julianday date arithmetic is the
embedded SQLite backend's dialect.
