---
title: Databricks budgets and alert thresholds
description: Lists the budgets in a Databricks account with their workspace scope, alert threshold, period and trigger, plus the notification targets and tag filters behind each alert.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [billing]
tags: [databricks, billing, finops, cost, views]
keywords: [budget, spend alert, cost alert, budget threshold, budget notification, finops]
intent_keywords:
  - list databricks budgets
  - what spend alerts are configured in databricks
  - who gets databricks budget alert emails
  - databricks budget thresholds by workspace
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: budget_configuration_id
    type: string
    description: Budget id
  - name: display_name
    type: string
    description: Budget name
  - name: filter_workspace_operator
    type: string
    description: Operator of the workspace filter (IN); null when the budget has no workspace filter
  - name: filter_workspace_ids
    type: string
    description: JSON array of workspace ids the budget is limited to; null when it has no workspace filter
  - name: alert_configuration_id
    type: string
    description: Alert id
  - name: quantity_threshold
    type: string
    description: Alert threshold as a decimal string
  - name: quantity_type
    type: string
    description: Unit of the threshold, for example LIST_PRICE_DOLLARS_USD
  - name: time_period
    type: string
    description: Period the spend is accumulated over, for example MONTH
  - name: trigger_type
    type: string
    description: Alert condition, for example CUMULATIVE_SPENDING_EXCEEDED
  - name: create_time
    type: string
    description: Creation time in epoch milliseconds
  - name: update_time
    type: string
    description: Last update time in epoch milliseconds
cost:
  fan_out: account
  expensive: false
related:
  - databricks/billing/budget-policies
  - databricks/provisioning/workspaces-list
---

Lists the budgets defined in a Databricks account, one row per budget alert,
with the workspace scope the budget measures and the threshold, period and
condition that fire the alert. The sibling queries resolve who each alert
notifies and which tags a budget filters on.

## Query

```sql
SELECT
budget_configuration_id,
display_name,
filter_workspace_operator,
filter_workspace_ids,
alert_configuration_id,
quantity_threshold,
quantity_type,
time_period,
trigger_type,
create_time,
update_time
FROM databricks_account.billing.vw_budgets
WHERE account_id = '{{account_id}}';
```

## Alert notification targets

```sql
SELECT
budget_configuration_id,
display_name,
alert_configuration_id,
quantity_threshold,
action_type,
action_target
FROM databricks_account.billing.vw_budget_alert_actions
WHERE account_id = '{{account_id}}';
```

## Tag filters

```sql
SELECT
budget_configuration_id,
display_name,
tag_key,
tag_operator,
tag_values
FROM databricks_account.billing.vw_budget_filter_tags
WHERE account_id = '{{account_id}}';
```

## Notes

vw_budgets joins each budget to its alert configurations, so a budget with no
alert does not appear; query databricks_account.billing.budgets for every
budget regardless. A null filter_workspace_ids means the budget has no
workspace filter and measures spend across the account. quantity_threshold
is a decimal string such as 100.000000000000000000, so cast it before
comparing numerically. action_type was EMAIL_NOTIFICATION with an email
address in action_target for every alert when verified. The tag filter view
expands the tags filter of each budget and returned no rows in the
verification account, where no budget filtered on tags. To attribute
serverless spend to a team with tags, see databricks/billing/budget-policies.
