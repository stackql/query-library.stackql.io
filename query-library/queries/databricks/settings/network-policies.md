---
title: Databricks serverless egress network policies
description: Lists the network policies in a Databricks account with serverless egress restriction and enforcement mode, the allowed internet and storage destinations, and the policy each workspace uses.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [settings]
tags: [databricks, settings, network, serverless, security, egress, views]
keywords: [network policy, serverless egress control, restricted access, allowed destinations, data exfiltration]
intent_keywords:
  - is databricks serverless egress restricted
  - list databricks network policies
  - which internet destinations can databricks serverless reach
  - which network policy does my databricks workspace use
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: network_policy_id
    type: string
    description: Policy id, for example default-policy
  - name: restriction_mode
    type: string
    description: Egress mode - FULL_ACCESS or RESTRICTED_ACCESS; null when the policy has no egress block
  - name: enforcement_mode
    type: string
    description: ENFORCED, or DRY_RUN to log violations without blocking
cost:
  fan_out: account
  expensive: false
related:
  - databricks/settings/network-connectivity-configs
  - databricks/provisioning/workspaces-list
---

Lists the network policies in a Databricks account and whether each one
restricts outbound traffic from Databricks-managed (serverless) compute. In
RESTRICTED_ACCESS mode that compute can reach only the internet and storage
destinations the policy lists, plus Unity Catalog connections and external
locations, which is the control against data exfiltration from serverless
notebooks, jobs and SQL; FULL_ACCESS applies no blocking rules.

## Query

```sql
SELECT
network_policy_id,
JSON_EXTRACT(egress, '$.network_access.restriction_mode') AS restriction_mode,
JSON_EXTRACT(egress, '$.network_access.policy_enforcement.enforcement_mode') AS enforcement_mode
FROM databricks_account.settings.network_policies
WHERE account_id = '{{account_id}}';
```

## Allowed internet destinations

```sql
SELECT
network_policy_id,
restriction_mode,
enforcement_mode,
destination,
destination_type
FROM databricks_account.settings.vw_network_policy_internet_destinations
WHERE account_id = '{{account_id}}';
```

## Allowed storage destinations

```sql
SELECT
network_policy_id,
restriction_mode,
enforcement_mode,
storage_type,
bucket_name,
region,
azure_storage_account,
azure_storage_service
FROM databricks_account.settings.vw_network_policy_storage_destinations
WHERE account_id = '{{account_id}}';
```

## Policy used by a workspace

```sql
SELECT
workspace_id,
network_policy_id
FROM databricks_account.settings.workspace_network_configuration
WHERE account_id = '{{account_id}}'
AND workspace_id = '{{workspace_id}}';
```

## Notes

The base query reads the raw egress JSON with SQLite JSON_EXTRACT because no
view covers policies that list no destinations; the two destination views
join each policy to its allowed destination arrays, so a FULL_ACCESS policy,
which lists none, has no rows there. When verified the account held
default-policy in FULL_ACCESS and ENFORCED mode and a policy with an ingress
block only, whose egress columns were null, and both destination views
returned no rows. The workspace query takes the numeric workspace id from
databricks/provisioning/workspaces-list; it returned default-policy for the
verified workspace. DRY_RUN enforcement logs what RESTRICTED_ACCESS would
block without blocking it, so a restricted policy in DRY_RUN does not yet
stop exfiltration.
