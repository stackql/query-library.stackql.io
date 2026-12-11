---
title: Databricks rule set grants (billing admin, service principal roles)
description: Lists the role grants in a Databricks access control rule set - account roles such as billing admin and marketplace admin, or the manager, user and assumer roles on a service principal or group.
verb: select
status: draft
providers: [databricks_workspace]
services: [iam]
tags: [databricks, iam, security, access, rbac, views]
keywords: [rule set, grant rules, billing admin, marketplace admin, service principal manager, service principal user, group manager]
intent_keywords:
  - who is a databricks billing admin
  - who can manage this databricks service principal
  - who can use a databricks service principal
  - databricks account access control rule set
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: deployment_name
    type: string
    required: true
    pattern: "^[a-z0-9][a-z0-9.-]*$"
    description: Deployment name of any workspace in the account, used as the API host; deployment_name in databricks/provisioning/workspaces-list
    example: dbc-1a2b3c4d-5e6f
  - name: name
    type: string
    required: true
    description: Rule set name - accounts/<account_id>/ruleSets/default for the account, or accounts/<account_id>/servicePrincipals/<application_id>/ruleSets/default, .../groups/<group_id>/ruleSets/default or .../tagPolicies/<tag_policy_id>/ruleSets/default
    example: accounts/00000000-0000-0000-0000-000000000000/ruleSets/default
  - name: etag
    type: string
    required: true
    pattern: "^\\S+$"
    description: The rule set's current etag; see Notes for why an empty or older etag returns no rows
    example: "1700000000000000"
outputs:
  - name: rule_set_name
    type: string
    description: Rule set name
  - name: etag
    type: string
    description: Current etag of the rule set
  - name: role
    type: string
    description: Granted role, for example roles/billing.admin or roles/servicePrincipal.manager
  - name: principal
    type: string
    description: users/<email>, groups/<name> or servicePrincipals/<application_id>
cost:
  fan_out: account
  expensive: false
  notes: One call per rule set
related:
  - databricks/iam/account-roles
  - databricks/iam/account-service-principals
---

Lists the grant rules in one Databricks access control rule set, one row per
role and principal. Rule sets hold the roles that are not SCIM roles on the
identity: on the account, roles such as billing admin and marketplace admin;
on a service principal, who may manage it and who may use it; on a group,
who may manage it and who may assume it.

## Query

```sql
SELECT
rule_set_name,
etag,
role,
principal
FROM databricks_workspace.iam.vw_rule_set_grant_principals
WHERE deployment_name = '{{deployment_name}}'
AND name = '{{name}}'
AND etag = '{{etag}}';
```

## Roles a rule set can grant

```sql
SELECT
roles
FROM databricks_account.iam.account_assignable_roles
WHERE account_id = '{{account_id}}'
AND resource = 'accounts/{{account_id}}/servicePrincipals/{{application_id}}';
```

## Notes

Draft because the etag cannot be supplied from stackql alone. The API accepts
an empty etag on reads, meaning no freshness requirement, but stackql treats
etag = '' as a missing parameter and refuses the query ("no satisfiable select
method (get needs etag)"). A single space is sent and the API answers, but
etag is also a response column, so stackql filters the returned row against
the space and returns nothing; an older etag fails the same way, since the
API returns the newer version with its new etag. The query therefore returns
rows only with the rule set's current etag, which is visible in the response
body when the query is run with etag set to a single space and
--http.log.enabled. Verified with the current etag on the account rule set
(roles/billing.admin and roles/marketplace.admin, granted to users and a
service principal) and on a service principal rule set
(roles/servicePrincipal.manager). The account-level resource
databricks_account.iam.account_rule_sets behaves the same way. The assignable
roles query lists roles/servicePrincipal.manager and roles/servicePrincipal.user
for a service principal, roles/group.manager and roles/group.assumer for a
group (resource accounts/ACCOUNT_ID/groups/GROUP_ID), and with resource
accounts/ACCOUNT_ID the account roles, including roles/billing.admin and
roles/marketplace.admin.
