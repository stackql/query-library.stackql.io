---
title: GCP projects at any depth under an org or folder
description: Lists every project under an organization or folder at any folder depth, walking the folder tree with a recursive CTE, with the folder path each project sits in.
verb: select
status: stable
providers: [google]
services: [cloudresourcemanager]
tags: [google, gcp, projects, hierarchy, recursive, inventory]
keywords: [all projects, org wide project list, nested folders, project inventory, resource hierarchy, recursive cte, with recursive]
intent_keywords:
  - list every project in my gcp organization
  - all gcp projects including those in folders
  - which folder is each project in
  - projects under this folder and its subfolders
  - org wide gcp project inventory
auth: [GOOGLE_CREDENTIALS]
permissions: [resourcemanager.folders.list, resourcemanager.projects.list]
params:
  - name: parent
    type: string
    required: true
    pattern: "^(organizations|folders)/[0-9]+$"
    description: "Top of the walk: organizations/<org_id> or folders/<folder_id>"
    example: organizations/141318256085
outputs:
  - name: projectId
    type: string
    description: Project identifier used by every other GCP query
  - name: displayName
    type: string
    description: Human-readable project name
  - name: state
    type: string
    description: Project state, ACTIVE unless deleted projects are requested
  - name: parent
    type: string
    description: Folder or organization directly containing the project
  - name: depth
    type: integer
    description: Folder levels between the walk's parent and the project, 0 when directly under it
  - name: folder_path
    type: string
    description: Display names of the folders containing the project, each prefixed with /; empty when directly under the parent
  - name: createTime
    type: string
    description: Creation timestamp
  - name: labels
    type: object
    description: Project labels
cost:
  fan_out: none
  expensive: false
  notes: One folders list and one projects list call per container; 22 projects in 4 folders up to two levels deep take about 5 seconds
related:
  - google/cloudresourcemanager/folder-tree
  - google/cloudresourcemanager/projects-by-parent
  - google/storage/buckets-org-wide
  - google/cloudresourcemanager/project-ancestry
last_verified: "2026-12-11"
---

Lists every project below an organization or folder, however deeply the
folders are nested. The projects API lists only the projects directly under
one parent, so the query first walks the folder tree with a recursive CTE and
then lists the projects in the parent and in every folder found. This is the
org-wide fan-out dimension for per-project queries. Requires StackQL
v1.2.1028 or later.

## Query

```sql
WITH RECURSIVE containers(container, depth, folder_path) AS (
SELECT '{{parent}}' AS container, 0 AS depth, '' AS folder_path
UNION ALL
SELECT f.name, c.depth + 1, c.folder_path || '/' || f.displayName
FROM containers AS c
JOIN google.cloudresourcemanager.folders AS f ON f.parent = c.container
)
SELECT
p.projectId,
p.displayName,
p.state,
p.parent,
c.depth,
c.folder_path,
p.createTime,
p.labels
FROM containers AS c
JOIN google.cloudresourcemanager.projects AS p ON p.parent = c.container
ORDER BY c.folder_path, p.projectId;
```

## Variation: project count per folder

Grouping on the folder path counts the projects in each container, including
the parent itself as the empty path:

```sql
WITH RECURSIVE containers(container, folder_path) AS (
SELECT '{{parent}}' AS container, '' AS folder_path
UNION ALL
SELECT f.name, c.folder_path || '/' || f.displayName
FROM containers AS c
JOIN google.cloudresourcemanager.folders AS f ON f.parent = c.container
)
SELECT c.folder_path, c.container, COUNT(*) AS projects
FROM containers AS c
JOIN google.cloudresourcemanager.projects AS p ON p.parent = c.container
GROUP BY c.folder_path, c.container
ORDER BY c.folder_path;
```

## Notes

Folders with no projects produce no rows, because the projects join is an
inner join. The walk ends when an iteration finds no subfolders. For every
container without subfolders or without projects the API returns a response
with no folders or projects key, and StackQL writes 'error processing
response: unknown key folders' (or projects) to stderr; the rows are complete
and the exit status is 0, so send stderr elsewhere with --errfile when piping
the output. The projects and folders lists return only ACTIVE resources
unless showDeleted = true is added to the join condition. The credential
needs resourcemanager.folders.list and resourcemanager.projects.list on the
parent and on every folder below it. Through the stackql
MCP server, run_select_query classifies WITH RECURSIVE as unknown: read_only
mode refuses it, safe and delete_safe ask for approval, and full_access runs
it. Join further per-project resources on projectId, as
google/storage/buckets-org-wide does for Cloud Storage buckets.
