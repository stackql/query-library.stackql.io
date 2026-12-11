---
title: Databricks workspace groups with members and entitlements
description: Lists the members of every group visible in a Databricks workspace, plus sibling queries for the entitlements and instance profile roles each group grants.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [iam]
tags: [databricks, iam, identity, access, views]
keywords: [workspace groups, group members, admins group, group entitlements, databricks sql access, nested groups]
intent_keywords:
  - who is in the databricks admins group
  - list databricks workspace groups and members
  - which databricks groups have workspace access
  - databricks group entitlements
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Workspace deployment name, the host prefix of the workspace URL; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
outputs:
  - name: id
    type: string
    description: Numeric group id
  - name: displayName
    type: string
    description: Group name
  - name: member_id
    type: string
    description: Numeric id of the member
  - name: member_display
    type: string
    description: Member display name
  - name: member_ref
    type: string
    description: Users/<id>, ServicePrincipals/<id> or Groups/<id>; the prefix gives the member type
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/iam/workspace-users
  - databricks/iam/workspace-service-principals
  - databricks/iam/account-groups
  - databricks/iam/object-permissions
---

Lists the members of every group visible in one Databricks workspace, one row
per group and member, including the built-in admins and users groups. The
admins group is the workspace admin role, so its member list is the first
thing to check in a workspace access review.

## Query

```sql
SELECT
id,
displayName,
member_id,
member_display,
member_ref
FROM databricks_workspace.iam.vw_group_members
WHERE deployment_name = '{{deployment_name}}';
```

## Users who are workspace admins, directly or through nested groups

```sql
SELECT
id,
userName,
displayName,
group_type
FROM databricks_workspace.iam.vw_user_groups
WHERE deployment_name = '{{deployment_name}}'
AND group_name = 'admins';
```

## Entitlements per group

```sql
SELECT
id,
displayName,
entitlement
FROM databricks_workspace.iam.vw_group_entitlements
WHERE deployment_name = '{{deployment_name}}';
```

## Instance profile roles per group

```sql
SELECT
id,
displayName,
role
FROM databricks_workspace.iam.vw_group_roles
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

The member view has a member_type column, but the API does not return a member
type and it was null on every row when verified; read the type from the
member_ref prefix instead - Users/, ServicePrincipals/, or Groups/ for a
nested group, whose own members are listed under that group. When verified the
admins group held two nested groups, so its direct member list understated who
the admins are; the admins query above reads each user's own group list, where
membership through a nested group appears with group_type indirect. Empty
groups are absent from the member view. Entitlements such as workspace-access,
databricks-sql-access and workspace-consume granted to a group apply to every
member, which is how most users get into a workspace. Groups shown here
include account groups assigned to the workspace as well as workspace-local
groups. The roles view lists AWS instance profile ARNs and returned no rows on
the verified workspaces. deployment_name is the workspace host prefix; set
DATABRICKS_CLOUD to azure or gcp outside AWS.
