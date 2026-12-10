---
title: GCS buckets across every project under an org or folder
description: Lists the Cloud Storage buckets in every project under an organization or folder at any folder depth, walking the folder tree with a recursive CTE.
verb: select
status: stable
providers: [google]
services: [storage, cloudresourcemanager]
tags: [google, gcp, storage, hierarchy, recursive, inventory]
keywords: [org wide bucket inventory, all buckets, gcs inventory, every project, nested folders, recursive cte, with recursive]
intent_keywords:
  - list every gcs bucket in my organization
  - all cloud storage buckets across all projects
  - org wide bucket inventory
  - buckets in every project under this folder
auth: [GOOGLE_CREDENTIALS]
permissions: [resourcemanager.folders.list, resourcemanager.projects.list, storage.buckets.list]
params:
  - name: parent
    type: string
    required: true
    pattern: "^(organizations|folders)/[0-9]+$"
    description: "Top of the walk: organizations/<org_id> or folders/<folder_id>"
    example: organizations/141318256085
outputs:
  - name: folder_path
    type: string
    description: Display names of the folders containing the project, each prefixed with /; empty when directly under the parent
  - name: projectId
    type: string
    description: Project that owns the bucket
  - name: name
    type: string
    description: Bucket name, globally unique across GCS
  - name: location
    type: string
    description: Bucket location, a region or multi-region such as US
  - name: storageClass
    type: string
    description: STANDARD, NEARLINE, COLDLINE or ARCHIVE, or a legacy class such as REGIONAL on older buckets
  - name: timeCreated
    type: string
    description: Creation timestamp
cost:
  fan_out: project
  expensive: false
  notes: One folders and one projects list call per container plus one buckets list call per project; 22 projects and 32 buckets take about 6 seconds, and bucket requests start while the folder walk is still running
related:
  - google/storage/buckets-by-project
  - google/cloudresourcemanager/projects-org-wide
  - google/storage/buckets-uniform-access-cis
last_verified: "2026-12-11"
---

Builds a Cloud Storage bucket inventory for a whole organization or folder
subtree in one statement. A recursive CTE walks the folder tree, a second CTE
lists the projects in every container it finds, and the main query lists the
buckets in each project. Requires StackQL v1.2.1028 or later.

## Query

```sql
WITH RECURSIVE containers(container, folder_path) AS (
SELECT '{{parent}}' AS container, '' AS folder_path
UNION ALL
SELECT f.name, c.folder_path || '/' || f.displayName
FROM containers AS c
JOIN google.cloudresourcemanager.folders AS f ON f.parent = c.container
), project_inventory AS (
SELECT c.folder_path, p.projectId
FROM containers AS c
JOIN google.cloudresourcemanager.projects AS p ON p.parent = c.container
)
SELECT
p.folder_path,
p.projectId,
b.name,
b.location,
b.storageClass,
b.timeCreated
FROM project_inventory AS p
JOIN google.storage.buckets AS b ON b.project = p.projectId
ORDER BY p.folder_path, p.projectId, b.name;
```

## Variation: bucket count by location

Aggregating the same walk summarises where an organization stores data:

```sql
WITH RECURSIVE containers(container) AS (
SELECT '{{parent}}' AS container
UNION ALL
SELECT f.name
FROM containers AS c
JOIN google.cloudresourcemanager.folders AS f ON f.parent = c.container
), project_inventory AS (
SELECT p.projectId
FROM containers AS c
JOIN google.cloudresourcemanager.projects AS p ON p.parent = c.container
)
SELECT b.location, COUNT(*) AS buckets, COUNT(DISTINCT p.projectId) AS projects
FROM project_inventory AS p
JOIN google.storage.buckets AS b ON b.project = p.projectId
GROUP BY b.location
ORDER BY buckets DESC;
```

## Notes

The main query reads the recursion while it is still running, so bucket
requests for a project start as soon as the project is found, and with
--output jsonl the first rows are written before the folder walk finishes.
Projects without buckets produce no rows. For every container without
subfolders or projects, and every project without buckets, the API returns a
response with no folders, projects or items key, and StackQL writes 'error
processing response: unknown key ...' to stderr; the rows are complete and
the exit status is 0, so send stderr elsewhere with --errfile when piping the
output. Seed the anchor with a folder to inventory one subtree. Listing
projects returns ACTIVE projects only. For a single project use
google/storage/buckets-by-project. Through the stackql MCP server,
run_select_query classifies WITH RECURSIVE as unknown: read_only mode refuses
it, safe and delete_safe ask for approval, and full_access runs it.
