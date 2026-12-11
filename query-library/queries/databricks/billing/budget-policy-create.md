---
title: Create a Databricks budget policy bound to a workspace
description: Creates a Databricks budget policy bound to one workspace, with an idempotency request id; custom tags cannot be set by this insert with the current provider and are added afterwards.
verb: mutation
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [billing]
tags: [databricks, billing, finops, cost, provisioning]
keywords: [create budget policy, serverless budget policy, cost attribution, workspace binding, request id]
intent_keywords:
  - create a databricks budget policy
  - add a serverless budget policy for a workspace
  - delete a databricks budget policy
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
  - name: policy_name
    type: string
    required: true
    pattern: "^[A-Za-z0-9 _.-]+$"
    description: Policy name, unique among active policies; must not start with a reserved prefix such as databricks:default-policy
    example: analytics-team-policy
  - name: workspace_id
    type: string
    required: true
    pattern: "^[0-9]+$"
    description: Numeric id of the workspace the policy is bound to, from databricks/provisioning/workspaces-list
    example: "1234567890123456"
  - name: request_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: A new random UUID per policy; resending the same id makes a retried request idempotent
    example: 4f3b8d21-7c5e-4e9a-b2d6-1a8f0c9d6e43
cost:
  fan_out: none
  expensive: false
related:
  - databricks/billing/budget-policies
  - databricks/billing/budgets
  - databricks/provisioning/workspaces-list
---

Creates a budget policy in a Databricks account and binds it to one
workspace. The request id makes the call safe to retry: Databricks treats a
repeated request id as the same request rather than creating a second policy.

## Query

```sql
INSERT INTO databricks_account.billing.budget_policy (
policy,
request_id,
account_id
)
SELECT
'{"policy_name": "{{policy_name}}", "binding_workspace_ids": [{{workspace_id}}]}' as policy,
'{{request_id}}' as request_id,
'{{account_id}}' as account_id;
```

## Deleting a policy

```sql
DELETE FROM databricks_account.billing.budget_policy
WHERE account_id = '{{account_id}}'
AND policy_id = '{{policy_id}}';
```

## Notes

The insert does not return the new policy id; read it back by name with
databricks/billing/budget-policies, which also takes the id for the delete.
To bind more workspaces list them comma separated inside binding_workspace_ids,
and leave the key out for a policy that is open to every workspace. Custom
tags cannot be set by this insert with provider v26.11.00490: the provider
spec types policy.custom_tags as a string while the API takes an array of key
and value objects, and stackql rejects the array before sending, with the
message that policy.custom_tags cannot be coerced to schema type string. Add
the tags in the account console or with the Databricks CLI or REST API until
the provider schema is corrected. Verified by creating, reading back and
deleting a policy against a live account.
