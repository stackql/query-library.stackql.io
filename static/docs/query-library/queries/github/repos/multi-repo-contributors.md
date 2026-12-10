---
title: GitHub contributors across multiple repositories
description: Combines contributor commit counts from three repositories under one owner into a single ranked leaderboard with each contributor's share and the number of repositories they contribute to.
verb: select
status: stable
providers: [github]
services: [repos]
tags: [github, repos, analytics, contributors, community]
keywords: [cross repository contributors, org contributor leaderboard, top contributors across repos, maintainer overlap, combined contributions]
intent_keywords:
  - who are the top contributors across our repos
  - rank contributors across multiple repositories
  - combined contributor leaderboard for several repos
  - who contributes to more than one of our repos
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: owner
    type: identifier
    required: true
    description: Owner (organization or user) of all three repositories
    example: stackql
  - name: repo_1
    type: identifier
    required: true
    description: First repository name
    example: stackql
  - name: repo_2
    type: identifier
    required: true
    description: Second repository name, distinct from the others
    example: stackql-deploy
  - name: repo_3
    type: identifier
    required: true
    description: Third repository name, distinct from the others
    example: stackql-provider-registry
outputs:
  - name: contribution_rank
    type: integer
    description: Dense position by combined contribution count, ties sharing a rank
  - name: login
    type: string
    description: Contributor login
  - name: total_contributions
    type: integer
    description: Commits attributed to the contributor across all listed repositories
  - name: repos_contributed_to
    type: integer
    description: Number of the listed repositories the contributor appears in
  - name: pct_of_total
    type: number
    description: Share of all combined contributions, as a percentage
  - name: html_url
    type: string
    description: Profile URL of the contributor
cost:
  fan_out: none
  expensive: false
  notes: One request per repository in the IN list, each paginated transparently
related:
  - github/repos/contributor-analytics
  - github/repos/org-repos-list
author: Jeffrey Aven
author_company: StackQL Studios
last_verified: "2026-12-10"
---

Builds one contributor leaderboard across several repositories owned by the
same organization or user. Ranking by combined commits shows who carries a
group of projects, and repos_contributed_to separates maintainers who work
across the projects from contributors to a single repository.

## Query

```sql
SELECT
DENSE_RANK() OVER (ORDER BY SUM(contributions) DESC) as contribution_rank,
login,
SUM(contributions) as total_contributions,
COUNT(DISTINCT repo) as repos_contributed_to,
ROUND(100.0 * SUM(contributions) / SUM(SUM(contributions)) OVER (), 2) as pct_of_total,
MAX(html_url) as html_url
FROM github.repos.contributors
WHERE owner = '{{owner}}'
AND repo IN ('{{repo_1}}', '{{repo_2}}', '{{repo_3}}')
GROUP BY login
ORDER BY total_contributions DESC;
```

## Variation: rank within each repository

Partitioning by repo ranks contributors separately in each repository and
gives each contributor's share of that repository's commits:

```sql
SELECT
repo,
login,
contributions,
DENSE_RANK() OVER (PARTITION BY repo ORDER BY contributions DESC) as rank_in_repo,
ROUND(100.0 * contributions / SUM(contributions) OVER (PARTITION BY repo), 2) as pct_of_repo
FROM github.repos.contributors
WHERE owner = '{{owner}}'
AND repo IN ('{{repo_1}}', '{{repo_2}}', '{{repo_3}}')
ORDER BY repo, rank_in_repo;
```

## Notes

An IN list on the repo parameter makes one API request per value and fills
the repo column with the value each row came from, so no UNION ALL is needed
for repositories under the same owner. The template takes three repositories;
for a different number add or remove values in the IN list. Never repeat a
repository to fill a slot: each value is a separate request, so a repeated
repository's contributions are counted twice. For repositories under different
owners, UNION ALL one SELECT per owner and repository instead. Contributors
are matched across repositories by login. Bot accounts such as
dependabot[bot] and github-actions[bot] appear as contributors; add AND login
NOT LIKE '%[bot]' to rank people only. pct_of_total divides by the combined
total with SUM(SUM(contributions)) OVER (), a window over the grouped result.
The counts come from the same contributors endpoint as
github/repos/contributor-analytics and carry the same caveats.
