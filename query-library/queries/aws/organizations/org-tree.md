---
title: AWS Organizations tree of OUs and accounts
description: Walks an AWS organization from the root through every organizational unit at any depth with a recursive CTE, returning each OU with its name path and the accounts it directly contains.
verb: select
status: stable
providers: [aws]
services: [organizations]
tags: [aws, organizations, hierarchy, recursive, inventory, governance]
keywords: [organizational units, ou tree, ou hierarchy, accounts by ou, org structure, landing zone, recursive cte, with recursive]
intent_keywords:
  - show my aws organization structure
  - list all accounts in my aws organization by ou
  - which ou is each aws account in
  - list all organizational units at every level
  - aws ou hierarchy tree
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["organizations:ListRoots", "organizations:ListOrganizationalUnitsForParent", "organizations:ListAccountsForParent"]
params: []
outputs:
  - name: depth
    type: integer
    description: Levels below the root, 0 for the root itself
  - name: ou_path
    type: string
    description: OU names from the root down to the OU, joined with /
  - name: ou_id
    type: string
    description: Root id (r-...) or OU id (ou-...)
  - name: ou_name
    type: string
    description: Root or OU name
  - name: account_id
    type: string
    description: Account directly in the OU, null for an OU with no accounts
  - name: account_name
    type: string
    description: Account name
  - name: email
    type: string
    description: Account root user email
  - name: state
    type: string
    description: PENDING_ACTIVATION, ACTIVE, SUSPENDED, PENDING_CLOSURE or CLOSED
  - name: joined_method
    type: string
    description: INVITED or CREATED
cost:
  fan_out: none
  expensive: false
  notes: One OU list and one account list call per root and OU; a root with two nested OUs takes about 2 seconds
related:
  - aws/organizations/scps-inherited
  - aws/iam/users-list
last_verified: "2026-12-11"
---

Lists the whole structure of an AWS organization in one statement. The
Organizations API lists the OUs and accounts directly under one parent at a
time, so the query walks the OU tree with a recursive CTE that starts at the
root, then lists the accounts in the root and in every OU found. The anchor
reads the root, so no id is needed. Sorting on ou_path prints the tree in
depth-first order, and empty OUs are kept as rows with null account columns.
Requires StackQL v1.2.1028 or later.

## Query

```sql
WITH RECURSIVE org_units(ou_id, ou_name, ou_path, depth) AS (
SELECT id AS ou_id, name AS ou_name, name AS ou_path, 0 AS depth
FROM aws.organizations.roots
WHERE region = 'us-east-1'
UNION ALL
SELECT u.id, u.name, o.ou_path || '/' || u.name, o.depth + 1
FROM org_units AS o
JOIN aws.organizations.organizational_units_for_parents AS u ON u.parent_id = o.ou_id
WHERE u.region = 'us-east-1'
)
SELECT
o.depth,
o.ou_path,
o.ou_id,
o.ou_name,
a.id AS account_id,
a.name AS account_name,
a.email,
a.state,
a.joined_method
FROM org_units AS o
LEFT JOIN aws.organizations.accounts_for_parents AS a ON a.parent_id = o.ou_id AND a.region = 'us-east-1'
ORDER BY o.ou_path, a.name;
```

## Variation: accounts only

An inner join returns one row per account and drops OUs that hold no
accounts:

```sql
WITH RECURSIVE org_units(ou_id, ou_path, depth) AS (
SELECT id AS ou_id, name AS ou_path, 0 AS depth
FROM aws.organizations.roots
WHERE region = 'us-east-1'
UNION ALL
SELECT u.id, o.ou_path || '/' || u.name, o.depth + 1
FROM org_units AS o
JOIN aws.organizations.organizational_units_for_parents AS u ON u.parent_id = o.ou_id
WHERE u.region = 'us-east-1'
)
SELECT a.id AS account_id, a.name AS account_name, a.state, o.ou_path, o.ou_id, o.depth
FROM org_units AS o
JOIN aws.organizations.accounts_for_parents AS a ON a.parent_id = o.ou_id
WHERE a.region = 'us-east-1'
ORDER BY o.ou_path, a.name;
```

## Variation: OU tree only

Reading the CTE without the account join lists the OUs and their parents:

```sql
WITH RECURSIVE org_units(ou_id, ou_name, parent_id, ou_path, depth) AS (
SELECT id AS ou_id, name AS ou_name, NULL AS parent_id, name AS ou_path, 0 AS depth
FROM aws.organizations.roots
WHERE region = 'us-east-1'
UNION ALL
SELECT u.id, u.name, o.ou_id, o.ou_path || '/' || u.name, o.depth + 1
FROM org_units AS o
JOIN aws.organizations.organizational_units_for_parents AS u ON u.parent_id = o.ou_id
WHERE u.region = 'us-east-1'
)
SELECT depth, ou_path, ou_id, ou_name, parent_id
FROM org_units
ORDER BY ou_path;
```

## Notes

Organizations list operations can only be called from the management account
or a member account that is a delegated administrator; from any other
account the root listing fails. Organizations is a global service served from
us-east-1, so region = 'us-east-1' is endpoint routing, not a filter. The walk
ends when an iteration finds no child OUs, and OU trees cannot contain
cycles, so UNION ALL is safe. The account state column replaces status, which
AWS has announced for retirement; use state. ou_path is built from OU names,
and OUs under different parents can share a name, so ou_id is the stable key.
The accounts_for_parents paths column holds each account's path of ids, such
as o-<org_id>/r-<root_id>/<account_id>/, when ids are needed instead of names.
The query uses one set of credentials for the whole
walk: account ids found along the way do not switch credentials. Through the
stackql MCP server, run_select_query classifies WITH RECURSIVE as unknown:
read_only mode refuses it, safe and delete_safe ask for approval, and
full_access runs it.
