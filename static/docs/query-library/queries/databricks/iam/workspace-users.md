---
title: Databricks workspace users with emails, entitlements and groups
description: Lists the users visible in a Databricks workspace with name and email, plus sibling queries for each user's direct entitlements, group memberships and instance profile roles.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_workspace]
services: [iam]
tags: [databricks, iam, identity, access, views]
keywords: [workspace users, scim users, entitlements, cluster create, workspace access, group membership]
intent_keywords:
  - list users in my databricks workspace
  - which databricks users can create clusters
  - what groups is a databricks user in
  - databricks user entitlements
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
    description: Numeric user id
  - name: userName
    type: string
    description: Login name, normally the email address
  - name: displayName
    type: string
    description: Human-readable name
  - name: givenName
    type: string
    description: Given name
  - name: familyName
    type: string
    description: Family name
  - name: active
    type: string
    description: true when the user can sign in
  - name: email
    type: string
    description: One email address of the user
  - name: is_primary
    type: string
    description: 1 for the primary email, 0 otherwise
cost:
  fan_out: account
  expensive: false
  notes: One call per workspace; sweep an account by repeating per deployment_name
related:
  - databricks/iam/workspace-groups
  - databricks/iam/workspace-service-principals
  - databricks/iam/account-users
  - databricks/iamv2/workspace-access-details
---

Lists the users visible in one Databricks workspace through its SCIM API, one
row per user email. The sibling queries break out what each user can do in
the workspace: entitlements such as cluster creation, the groups the user
belongs to, and any instance profile roles.

## Query

```sql
SELECT
id,
userName,
displayName,
givenName,
familyName,
active,
email,
is_primary
FROM databricks_workspace.iam.vw_users
WHERE deployment_name = '{{deployment_name}}';
```

## Entitlements per user

```sql
SELECT
id,
userName,
displayName,
entitlement
FROM databricks_workspace.iam.vw_user_entitlements
WHERE deployment_name = '{{deployment_name}}';
```

## Groups per user

```sql
SELECT
id,
userName,
displayName,
group_id,
group_name,
group_type
FROM databricks_workspace.iam.vw_user_groups
WHERE deployment_name = '{{deployment_name}}';
```

## Instance profile roles per user

```sql
SELECT
id,
userName,
displayName,
role
FROM databricks_workspace.iam.vw_user_roles
WHERE deployment_name = '{{deployment_name}}';
```

## Notes

Each view joins users to one array - emails, entitlements, groups or roles -
so a user with an empty array is absent from that view. The entitlement view
shows entitlements granted to the user directly, for example
allow-cluster-create and allow-instance-pool-create; entitlements a user
receives through a group, such as workspace-access or databricks-sql-access,
are on the group, so read them with databricks/iam/workspace-groups.
group_type is direct or indirect - indirect when membership comes through a
nested group. In the workspace provider roles are AWS instance profile ARNs a
user may attach to clusters; the roles view returned no rows on the verified
workspaces, where no user had one. is_primary comes back as 1 or 0.
deployment_name is the workspace host prefix; set DATABRICKS_CLOUD to azure or
gcp outside AWS.
