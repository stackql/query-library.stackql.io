---
title: Databricks account role holders across users, groups and service principals
description: Lists every account-level role held by a user, group or service principal in a Databricks account in one result; the starting point for an account admin review.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [iam]
tags: [databricks, iam, security, identity, access, views]
keywords: [account admin, account_admin, privileged access, admin review, role assignment, scim roles]
intent_keywords:
  - who are the databricks account admins
  - list databricks account admins
  - which service principals are databricks account admins
  - databricks account role assignments
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: principal_type
    type: string
    description: user, group or service_principal
  - name: id
    type: string
    description: Numeric account-level id of the principal
  - name: principal_name
    type: string
    description: User name (email) for users, display name for groups, application id for service principals
  - name: display_name
    type: string
    description: Human-readable principal name
  - name: role
    type: string
    description: Account role, for example account_admin
cost:
  fan_out: account
  expensive: false
  notes: Three list calls, one per principal type
related:
  - databricks/iam/account-users
  - databricks/iam/account-groups
  - databricks/iam/account-service-principals
  - databricks/iam/rule-set-grants
---

Lists every account-level role assignment in a Databricks account. The three
provider views for users, groups and service principals each expand the
principal's roles array into one row per role, and a UNION ALL stacks them
into a single result, so one query answers "who holds account admin, and
through which kind of identity".

## Query

```sql
SELECT 'user' as principal_type, id, userName as principal_name, displayName as display_name, role
FROM databricks_account.iam.vw_account_user_roles
WHERE account_id = '{{account_id}}'
UNION ALL
SELECT 'group' as principal_type, id, displayName as principal_name, displayName as display_name, role
FROM databricks_account.iam.vw_account_group_roles
WHERE account_id = '{{account_id}}'
UNION ALL
SELECT 'service_principal' as principal_type, id, applicationId as principal_name, displayName as display_name, role
FROM databricks_account.iam.vw_account_service_principal_roles
WHERE account_id = '{{account_id}}';
```

## Account admins only

Each view takes a filter on role directly:

```sql
SELECT
id,
userName,
displayName,
role
FROM databricks_account.iam.vw_account_user_roles
WHERE account_id = '{{account_id}}'
AND role = 'account_admin';
```

## Notes

A principal with no account role does not appear, because the views join each
principal to its roles array; a principal with several roles appears once per
role. A role held by a group is listed against the group and not expanded to
its members, so resolve group members with databricks/iam/account-groups to
get the full set of people holding it. Prefer the role views over testing the
raw roles array: an expression such as JSON_EXTRACT(roles, '$[0].value') only
inspects the first role and misses an admin whose account_admin entry is not
first. These are the SCIM roles on the identity itself. The billing admin and
marketplace admin roles, and the manager and user roles on individual service
principals, are grant rules in rule sets instead and are read with
databricks/iam/rule-set-grants. The views ship inside the provider with
separate SQLite and PostgreSQL implementations, so the statement runs
unchanged on either backend.
