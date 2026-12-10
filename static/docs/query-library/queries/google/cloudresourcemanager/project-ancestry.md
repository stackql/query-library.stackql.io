---
title: GCP project ancestry up to the organization
description: Walks up from one project through its parent folders to the organization with a recursive CTE, returning each level with its resource name and display name.
verb: select
status: stable
providers: [google]
services: [cloudresourcemanager]
tags: [google, gcp, projects, folders, hierarchy, recursive]
keywords: [project ancestry, parent folders, resource hierarchy, inherited policy, folder path, recursive cte, with recursive]
intent_keywords:
  - which folders is this project in
  - show the ancestry of a gcp project
  - path from my project to the organization
  - what does this project inherit iam from
auth: [GOOGLE_CREDENTIALS]
permissions: [resourcemanager.projects.get, resourcemanager.folders.get]
params:
  - name: project_id
    type: identifier
    required: true
    description: GCP project id
    example: carnival-ops-np-01
outputs:
  - name: depth
    type: integer
    description: Levels above the project, 0 for the project itself
  - name: name
    type: string
    description: Resource name, projects/<project_number> or folders/<folder_id>
  - name: displayName
    type: string
    description: Project or folder display name
  - name: parent
    type: string
    description: Resource name of the level above; on the last row this is the organization
cost:
  fan_out: none
  expensive: false
  notes: One get call for the project and one per folder above it
related:
  - google/cloudresourcemanager/folder-tree
  - google/cloudresourcemanager/projects-org-wide
  - google/cloudresourcemanager/projects-by-parent
last_verified: "2026-12-11"
---

Returns the chain of containers above one project: the project, each folder
between it and the organization, and on the last row the organization as the
parent. IAM policies and organization policies are inherited down this chain,
so it is the list of places to check when a project has a binding or a
constraint that is not set on the project itself. Requires StackQL v1.2.1028
or later.

## Query

```sql
WITH RECURSIVE ancestry(depth, name, displayName, parent, parent_folder_id) AS (
SELECT 0 AS depth, name, displayName, parent,
CASE WHEN substr(parent, 1, 8) = 'folders/' THEN substr(parent, 9) END AS parent_folder_id
FROM google.cloudresourcemanager.projects
WHERE projectsId = '{{project_id}}'
UNION ALL
SELECT a.depth + 1, f.name, f.displayName, f.parent,
CASE WHEN substr(f.parent, 1, 8) = 'folders/' THEN substr(f.parent, 9) END
FROM ancestry AS a
JOIN google.cloudresourcemanager.folders AS f ON f.foldersId = a.parent_folder_id
)
SELECT depth, name, displayName, parent
FROM ancestry
ORDER BY depth;
```

## Notes

Each iteration reads the folder named by the previous row's parent with a
folders get call, so the folder id has to be a plain column: the anchor and
the recursive term compute parent_folder_id with substr, and a join written
as f.foldersId = substr(a.parent, 9) is not sent as the get parameter
(StackQL falls back to the unfiltered folders list, which fails with 403 for
most credentials). The CASE also yields NULL once the parent is an
organization, which sends no request and ends the walk. LIKE is not supported
in the select list of a query that reads a provider resource (it works in
WHERE; see stackql/stackql#981), so the prefix test uses substr. A project
directly under the organization returns one row. Through the stackql MCP server,
run_select_query classifies WITH RECURSIVE as unknown: read_only mode refuses
it, safe and delete_safe ask for approval, and full_access runs it.
