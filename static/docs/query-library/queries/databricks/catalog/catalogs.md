---
title: Databricks Unity Catalog catalogs in a workspace
description: Lists the Unity Catalog catalogs visible from a Databricks workspace with type, owner, isolation mode, storage root and audit timestamps.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [catalog]
tags: [databricks, catalog, unity-catalog, inventory, governance]
keywords: [unity catalog, catalog list, catalog owner, delta sharing catalog, foreign catalog, predictive optimization]
intent_keywords:
  - list databricks catalogs
  - who owns each unity catalog catalog
  - which databricks catalogs are shared or foreign
  - databricks unity catalog inventory
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
outputs:
  - name: full_name
    type: string
    description: Catalog name
  - name: catalog_type
    type: string
    description: MANAGED_CATALOG, DELTASHARING_CATALOG, FOREIGN_CATALOG, SYSTEM_CATALOG, INTERNAL_CATALOG or MANAGED_ONLINE_CATALOG
  - name: owner
    type: string
    description: Owning user, group or service principal
  - name: isolation_mode
    type: string
    description: OPEN, or ISOLATED when bound to specific workspaces
  - name: storage_root
    type: string
    description: Managed storage location, when the catalog has its own
  - name: comment
    type: string
    description: Catalog comment
  - name: created_at
    type: string
    description: Creation time in epoch milliseconds
  - name: created_by
    type: string
    description: Creator
  - name: updated_at
    type: string
    description: Last update time in epoch milliseconds
  - name: updated_by
    type: string
    description: Last editor
  - name: enable_predictive_optimization
    type: string
    description: ENABLE, DISABLE or INHERIT; null on some shared, foreign and internal catalogs
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/catalog/effective-grants
  - databricks/catalog/account-storage-credentials
  - databricks/provisioning/workspaces-list
---

Lists the Unity Catalog catalogs visible from one Databricks workspace. The
catalogs belong to the metastore attached to the workspace, so every
workspace on the same metastore sees the same set unless a catalog is bound
to particular workspaces. Catalog type separates managed catalogs from Delta
Sharing, foreign (federated) and system catalogs.

## Query

```sql
SELECT
full_name,
catalog_type,
owner,
isolation_mode,
storage_root,
comment,
created_at,
created_by,
updated_at,
updated_by,
enable_predictive_optimization
FROM databricks_workspace.catalog.catalogs
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

Timestamps are epoch milliseconds; on the embedded SQLite backend convert them
with datetime(created_at/1000, 'unixepoch'). Keep a comma between every
selected column: a missing comma, as in updated_by enable_predictive_optimization,
is valid SQL that silently returns updated_by under the alias
enable_predictive_optimization. The owner holds every privilege on the catalog
without an explicit grant and was absent from the effective grants list when
verified, so read it here when reviewing access, and read the remaining
privileges with databricks/catalog/effective-grants. deployment_name is the workspace host
prefix (dbc-1a2b3c4d-5e6f on AWS, adb-1234567890123456.7 on Azure); set
DATABRICKS_CLOUD to azure or gcp outside AWS so the right workspace domain is
used.
