---
title: GCP folder hierarchy under an org or folder
description: Walks the folder tree below an organization or folder to any depth with a recursive CTE, returning every folder with its depth and display-name path.
verb: select
status: stable
providers: [google]
services: [cloudresourcemanager]
tags: [google, gcp, folders, hierarchy, recursive, inventory]
keywords: [folder tree, resource hierarchy, nested folders, org structure, recursive cte, with recursive]
intent_keywords:
  - show my gcp folder hierarchy
  - list all folders in my organization
  - what folders are nested under this folder
  - gcp org structure as a tree
  - how deep is my folder hierarchy
auth: [GOOGLE_CREDENTIALS]
permissions: [resourcemanager.folders.list]
params:
  - name: parent
    type: string
    required: true
    pattern: "^(organizations|folders)/[0-9]+$"
    description: "Top of the walk: organizations/<org_id> or folders/<folder_id>"
    example: organizations/141318256085
outputs:
  - name: depth
    type: integer
    description: Levels below the parent, 1 for folders directly under it
  - name: folder_path
    type: string
    description: Display names from below the parent down to the folder, each prefixed with /
  - name: name
    type: string
    description: Folder resource name, folders/<folder_id>
  - name: displayName
    type: string
    description: Folder display name
  - name: parent
    type: string
    description: Resource name of the folder's parent folder or organization
  - name: state
    type: string
    description: Folder state, ACTIVE unless deleted folders are requested
  - name: createTime
    type: string
    description: Creation timestamp
cost:
  fan_out: none
  expensive: false
  notes: One folders list call per container found, level by level; a tree of a few folders three levels deep takes about 4 seconds
related:
  - google/cloudresourcemanager/projects-org-wide
  - google/cloudresourcemanager/project-ancestry
  - google/cloudresourcemanager/projects-by-parent
last_verified: "2026-12-11"
---

Lists every folder below an organization or folder, at any depth. The
folders API returns one level at a time, so the query walks the tree with a
recursive CTE: the anchor is the parent and each iteration lists the folders
under the containers found by the previous one. folder_path gives the
display-name path from the parent, so sorting on it prints the tree in
depth-first order. Requires StackQL v1.2.1028 or later.

## Query

```sql
WITH RECURSIVE folder_tree(name, displayName, parent, state, createTime, depth, folder_path) AS (
SELECT '{{parent}}' AS name, NULL AS displayName, NULL AS parent, NULL AS state, NULL AS createTime, 0 AS depth, '' AS folder_path
UNION ALL
SELECT f.name, f.displayName, f.parent, f.state, f.createTime, t.depth + 1, t.folder_path || '/' || f.displayName
FROM folder_tree AS t
JOIN google.cloudresourcemanager.folders AS f ON f.parent = t.name
)
SELECT depth, folder_path, name, displayName, parent, state, createTime
FROM folder_tree
WHERE depth > 0
ORDER BY folder_path;
```

## Variation: folder count per level

Aggregating the walk shows how wide each level of the hierarchy is:

```sql
WITH RECURSIVE folder_tree(name, depth) AS (
SELECT '{{parent}}' AS name, 0 AS depth
UNION ALL
SELECT f.name, t.depth + 1
FROM folder_tree AS t
JOIN google.cloudresourcemanager.folders AS f ON f.parent = t.name
)
SELECT depth, COUNT(*) AS folders
FROM folder_tree
WHERE depth > 0
GROUP BY depth
ORDER BY depth;
```

## Notes

The walk ends on its own: an iteration whose containers have no subfolders
produces no rows. For each container without subfolders the API returns a
response with no folders key, and StackQL writes 'error processing response:
unknown key folders' to stderr; the rows are complete and the exit status is
0, so send stderr elsewhere with --errfile when piping the output. The parent
row itself is excluded by depth > 0. Seeding the anchor with a folder walks
only that subtree. The folders list excludes folders in the DELETE_REQUESTED
state unless showDeleted = true is added to the join condition. Folder trees
cannot contain cycles, so UNION ALL is safe here. Through the stackql MCP
server, run_select_query classifies WITH RECURSIVE as unknown: read_only mode
refuses it, safe and delete_safe ask for approval, and full_access runs it.
To list the projects in every folder of the tree use
google/cloudresourcemanager/projects-org-wide.
