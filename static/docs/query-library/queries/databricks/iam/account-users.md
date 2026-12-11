---
title: Databricks account users
description: Lists every user identity in a Databricks account with active state and external id, including users that hold no account role.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [iam]
tags: [databricks, iam, identity, inventory, views]
keywords: [account users, scim users, user inventory, deactivated users, account console users]
intent_keywords:
  - list databricks account users
  - who has a databricks account login
  - which databricks users are inactive
  - databricks account user roles
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: id
    type: string
    description: Numeric account-level user id
  - name: userName
    type: string
    description: Login name, normally the email address
  - name: displayName
    type: string
    description: Human-readable name
  - name: active
    type: string
    description: true when the user can sign in
  - name: externalId
    type: string
    description: Identity provider id when the user was provisioned through SCIM, otherwise null
cost:
  fan_out: account
  expensive: false
related:
  - databricks/iam/account-roles
  - databricks/iam/account-groups
  - databricks/iam/account-service-principals
  - databricks/iam/workspace-users
---

Lists the user identities in a Databricks account. This is the complete
inventory, including users with no account role, which the role view below
leaves out. Workspace access is granted separately, by assigning users or
their groups to a workspace.

## Query

```sql
SELECT
id,
userName,
displayName,
active,
externalId
FROM databricks_account.iam.account_users
WHERE account_id = '{{account_id}}';
```

## Account roles per user

```sql
SELECT
id,
userName,
displayName,
role
FROM databricks_account.iam.vw_account_user_roles
WHERE account_id = '{{account_id}}';
```

## Notes

active comes back as the string true or false. The role view has one row per
role and drops users with no role, so it answers "which users are account
admins" while the base query answers "which users exist"; to see admins
across groups and service principals as well, use databricks/iam/account-roles.
Do not test admin status with JSON_EXTRACT(roles, '$[0].value'): it reads only
the first role. Being listed here does not give a user access to any
workspace; workspace access comes from assignments of the user or one of its
groups, read with databricks/iam/workspace-assignments.
