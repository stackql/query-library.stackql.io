---
title: Databricks budget policies and workspace bindings
description: Lists the budget policies in a Databricks account with their custom tags and the workspaces each policy is bound to, one row per policy and workspace.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [billing]
tags: [databricks, billing, finops, cost, tagging, views]
keywords: [budget policy, serverless budget policy, cost attribution, custom tags, workspace binding]
intent_keywords:
  - list databricks budget policies
  - which workspaces is a databricks budget policy bound to
  - databricks serverless cost attribution tags
  - what custom tags do databricks budget policies apply
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: policy_id
    type: string
    description: Budget policy id (GUID)
  - name: policy_name
    type: string
    description: Policy name, unique among active policies
  - name: custom_tags
    type: string
    description: JSON array of key and value objects the policy applies
  - name: binding_workspace_id
    type: string
    description: One workspace the policy is bound to
cost:
  fan_out: account
  expensive: false
related:
  - databricks/billing/budget-policy-create
  - databricks/billing/budgets
  - databricks/provisioning/workspaces-list
---

Lists the budget policies in a Databricks account. A budget policy carries
custom tags that are applied to the usage it covers, which is how serverless
spend is attributed to a team or cost centre, and it can be bound to specific
workspaces. The view returns one row per policy and bound workspace.

## Query

```sql
SELECT
policy_id,
policy_name,
custom_tags,
binding_workspace_id
FROM databricks_account.billing.vw_budget_policies
WHERE account_id = '{{account_id}}';
```

## All policies, bound or not

```sql
SELECT
policy_id,
policy_name,
custom_tags,
binding_workspace_ids
FROM databricks_account.billing.budget_policy
WHERE account_id = '{{account_id}}';
```

## Notes

The view joins each policy to its binding_workspace_ids array, so a policy
with no binding - one that is open to every workspace in the account - does
not appear in it; the second query lists every policy with the bindings as a
JSON array. A binding can name a workspace id that no longer exists in the
account, so join binding_workspace_id to databricks/provisioning/workspaces-list
to spot stale bindings. custom_tags is a JSON array of key and value objects
and is null when the policy sets no tags. To create a policy see
databricks/billing/budget-policy-create.
