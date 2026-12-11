---
title: Databricks Unity Catalog effective privileges on a securable
description: Lists every principal's effective Unity Catalog privileges on a catalog, schema, table or other securable, including privileges inherited from parent objects and where each was granted.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [catalog]
tags: [databricks, catalog, unity-catalog, security, access, governance]
keywords: [effective permissions, unity catalog grants, inherited privileges, who can read this table, access review]
intent_keywords:
  - who has access to this databricks table
  - effective privileges on a unity catalog catalog
  - databricks unity catalog grants including inherited
  - who can select from a databricks schema
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
  - name: securable_type
    type: string
    required: true
    pattern: "^[A-Za-z_]+$"
    description: Unity Catalog securable type such as catalog, schema, table, volume, function, external_location, storage_credential, connection or metastore
    example: table
  - name: full_name
    type: string
    required: true
    description: Full name of the securable - catalog, catalog.schema or catalog.schema.table; the metastore id for a metastore
    example: main.sales.orders
outputs:
  - name: principal
    type: string
    description: User email, group name or service principal application id
  - name: privilege
    type: string
    description: One privilege, for example SELECT, USE_SCHEMA or ALL_PRIVILEGES
  - name: inherited_from_type
    type: string
    description: Type of the object the privilege was granted on (CATALOG, SCHEMA, METASTORE ...); null when granted on the securable itself
  - name: inherited_from_name
    type: string
    description: Name of that object; null when granted on the securable itself
cost:
  fan_out: account
  expensive: false
  notes: One call per securable
related:
  - databricks/catalog/catalogs
  - databricks/catalog/account-storage-credentials
  - databricks/iam/workspace-groups
---

Lists the effective Unity Catalog privileges on one securable, one row per
principal and privilege. Effective means the result includes privileges
inherited from the parent catalog, schema or metastore, with the object each
one was actually granted on, so a single query answers "who can read this
table, and why".

## Query

```sql
SELECT
JSON_EXTRACT(pa.value, '$.principal') AS principal,
JSON_EXTRACT(pv.value, '$.privilege') AS privilege,
JSON_EXTRACT(pv.value, '$.inherited_from_type') AS inherited_from_type,
JSON_EXTRACT(pv.value, '$.inherited_from_name') AS inherited_from_name
FROM databricks_workspace.catalog.effective_grants g,
JSON_EACH(g.privilege_assignments) pa,
JSON_EACH(JSON_EXTRACT(pa.value, '$.privileges')) pv
WHERE g.securable_type = '{{securable_type}}'
AND g.full_name = '{{full_name}}'
AND g.deployment_name = '{{deployment_name}}';
```

## Raw response

The unexploded form returns the assignments as one JSON array:

```sql
SELECT
privilege_assignments,
next_page_token
FROM databricks_workspace.catalog.effective_grants
WHERE securable_type = '{{securable_type}}'
AND full_name = '{{full_name}}'
AND deployment_name = '{{deployment_name}}';
```

## Notes

Verified with lowercase and uppercase securable_type (table and TABLE both
work); inherited_from_type comes back uppercase, such as CATALOG. A table
under a catalog that grants SELECT to a group returns that row with
inherited_from_type CATALOG and the catalog's name, while a grant made on the
table itself has both inherited_from columns null. The securable's owner holds
every privilege without a grant and is not listed, so read the owner from
databricks/catalog/catalogs or the table metadata. A securable with no grants
returns an empty privilege_assignments and therefore no rows from the exploded
query. principal is a name, not an id - a group name, a user email, or a
service principal application id - so expand groups with
databricks/iam/workspace-groups or databricks/iam/account-groups to reach
individuals. The template uses SQLite JSON_EACH and JSON_EXTRACT on the
embedded backend. deployment_name is the workspace host prefix; set
DATABRICKS_CLOUD to azure or gcp outside AWS.
