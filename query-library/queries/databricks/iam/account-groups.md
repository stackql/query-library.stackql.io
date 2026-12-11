---
title: Databricks account group members
description: Lists the members of every account-level group in a Databricks account, one row per group and member, with sibling queries for the group list and group roles.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [iam]
tags: [databricks, iam, identity, access, views]
keywords: [account groups, group membership, scim groups, nested groups, group roles]
intent_keywords:
  - list databricks account groups and their members
  - who is in a databricks group
  - databricks group membership
  - which databricks groups have account roles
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
    description: Numeric account-level group id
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
    description: Member reference such as Users/<id> or ServicePrincipals/<id>; the prefix gives the member type
cost:
  fan_out: account
  expensive: false
related:
  - databricks/iam/account-roles
  - databricks/iam/account-users
  - databricks/iam/workspace-assignments
  - databricks/iam/workspace-groups
---

Lists the members of every account-level group, one row per group and member.
Groups are how access is usually granted in Databricks - workspace
assignments, account roles and Unity Catalog privileges all accept a group -
so resolving membership is the step that turns a group grant into the list of
people and service principals who hold it.

## Query

```sql
SELECT
id,
displayName,
member_id,
member_display,
member_ref
FROM databricks_account.iam.vw_account_group_members
WHERE account_id = '{{account_id}}';
```

## All groups

```sql
SELECT
id,
displayName
FROM databricks_account.iam.account_groups
WHERE account_id = '{{account_id}}';
```

## Group roles

```sql
SELECT
id,
displayName,
role
FROM databricks_account.iam.vw_account_group_roles
WHERE account_id = '{{account_id}}';
```

## Notes

The member view joins each group to its members array, so an empty group does
not appear in it; use the all-groups query for a complete group inventory. The
view also has a member_type column, but the API does not return a member type
and it was null on every row when verified, so read the type from the
member_ref prefix instead (Users/, ServicePrincipals/, or Groups/ for a nested
group). Membership listed here is direct only; members of a nested group are
reached by looking that group up in turn. The group roles view returned no
rows in the verification account, where no group held an account role; a row
there means every member of the group holds that role, which
databricks/iam/account-roles reports alongside user and service principal
roles.
