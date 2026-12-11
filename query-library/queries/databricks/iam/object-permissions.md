---
title: Databricks workspace object permissions (ACLs)
description: Lists the access control list on a Databricks workspace object - a warehouse, cluster, job, notebook, directory, token or other object - with each principal's permission level and whether it is inherited.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [iam]
tags: [databricks, iam, security, access, acl, views]
keywords: [object permissions, access control list, can manage, can use, is owner, token permissions, inherited permissions]
intent_keywords:
  - who can use this databricks sql warehouse
  - databricks cluster permissions
  - who can create personal access tokens in databricks
  - list permissions on a databricks job
  - databricks object acl
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
  - name: request_object_type
    type: enum
    required: true
    enum: [alerts, alertsv2, authorization, clusters, cluster-policies, dashboards, database-projects, dbsql-dashboards, directories, experiments, files, genie, instance-pools, jobs, knowledge-assistants, notebooks, pipelines, queries, registered-models, repos, serving-endpoints, supervisor-agents, vector-search-endpoints, warehouses]
    description: Object type in the permissions API path; authorization with object id tokens or passwords covers token and password permissions
    example: warehouses
  - name: request_object_id
    type: string
    required: true
    description: Object id - warehouse id, cluster id, job id, numeric notebook or directory id, or tokens for the token ACL
    example: 1a2b3c4d5e6f7a8b
outputs:
  - name: object_id
    type: string
    description: Full object path, for example /sql/warehouses/<id>
  - name: object_type
    type: string
    description: Object type as returned
  - name: display_name
    type: string
    description: Principal display name, when returned
  - name: user_name
    type: string
    description: User email when the principal is a user
  - name: group_name
    type: string
    description: Group name when the principal is a group
  - name: service_principal_name
    type: string
    description: Application id when the principal is a service principal
  - name: permission_level
    type: string
    description: For example IS_OWNER, CAN_MANAGE, CAN_USE, CAN_RESTART or CAN_ATTACH_TO
  - name: inherited
    type: string
    description: 1 when the permission comes from a parent object, 0 when set on the object
  - name: inherited_from_object
    type: string
    description: JSON array of the parent objects the permission is inherited from
cost:
  fan_out: account
  expensive: false
  notes: One call per object
related:
  - databricks/iam/workspace-groups
  - databricks/iam/workspace-users
  - databricks/settings/workspace-config
---

Lists the access control list on one workspace object, one row per principal
and permission. The workspace permissions API covers compute, jobs, SQL
warehouses, notebooks and folders, ML assets and the token and password
policies, so the same query answers "who can manage this warehouse" and "who
may create personal access tokens".

## Query

```sql
SELECT
object_id,
object_type,
display_name,
user_name,
group_name,
service_principal_name,
permission_level,
inherited,
inherited_from_object
FROM databricks_workspace.iam.vw_permissions
WHERE deployment_name = '{{deployment_name}}'
AND request_object_type = '{{request_object_type}}'
AND request_object_id = '{{request_object_id}}';
```

## Who may use personal access tokens

```sql
SELECT
group_name,
user_name,
service_principal_name,
permission_level
FROM databricks_workspace.iam.vw_permissions
WHERE deployment_name = '{{deployment_name}}'
AND request_object_type = 'authorization'
AND request_object_id = 'tokens';
```

## Permission levels an object type supports

```sql
SELECT
permission_levels
FROM databricks_workspace.iam.permission_levels
WHERE deployment_name = '{{deployment_name}}'
AND request_object_type = '{{request_object_type}}'
AND request_object_id = '{{request_object_id}}';
```

## Password permission levels

```sql
SELECT
permission_levels
FROM databricks_workspace.iam.password_permission_levels
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

Exactly one of user_name, group_name and service_principal_name is set per
row. inherited is 1 or 0; on a SQL warehouse the admins group held CAN_MANAGE
inherited from /sql/warehouses/, a service principal held IS_OWNER, and
users held CAN_USE set on the warehouse itself. The token ACL lists who may
create and use personal access tokens; when verified it held a single entry,
the admins group with CAN_MANAGE. Password ACLs are not
available on every workspace: the password object and the password
permission levels call returned HTTP 404 FEATURE_DISABLED "ACLs for passwords
are disabled or not available in this tier" on both verified workspaces,
which is a workspace capability limit and not a credential problem.
permission_levels returns a JSON array of the levels and their descriptions
for the object. Unity Catalog data permissions are separate: use
databricks/catalog/effective-grants for catalogs, schemas and tables.
deployment_name is the workspace host prefix; set DATABRICKS_CLOUD to azure
or gcp outside AWS.
