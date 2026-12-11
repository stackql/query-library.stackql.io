---
title: Databricks serverless network connectivity configurations
description: Lists the network connectivity configurations (NCCs) in a Databricks account with region and stable egress rules, plus their AWS and Azure private endpoint rules.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [settings]
tags: [databricks, settings, network, serverless, security, views]
keywords: [network connectivity configuration, ncc, serverless egress, stable ip, private endpoint rule, privatelink]
intent_keywords:
  - list databricks network connectivity configurations
  - what are the databricks serverless egress ips
  - databricks serverless private endpoint rules
  - which ncc is attached to my databricks workspace
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: network_connectivity_config_id
    type: string
    description: NCC id, referenced by workspaces
  - name: name
    type: string
    description: NCC name
  - name: region
    type: string
    description: Region the NCC serves; it can only attach to workspaces in that region
  - name: aws_stable_ip_cidr_blocks
    type: string
    description: JSON array of stable egress CIDR blocks on AWS
  - name: azure_svc_endpoint_region
    type: string
    description: Target region of the Azure service endpoint rule
  - name: azure_svc_endpoint_subnets
    type: string
    description: JSON array of Azure subnets serverless traffic leaves from
  - name: azure_svc_endpoint_services
    type: string
    description: JSON array of Azure services reached over service endpoints
  - name: creation_time
    type: string
    description: Creation time in epoch milliseconds
  - name: updated_time
    type: string
    description: Last update time in epoch milliseconds
cost:
  fan_out: account
  expensive: false
related:
  - databricks/settings/network-policies
  - databricks/provisioning/workspaces-list
  - databricks/provisioning/account-infrastructure
---

Lists the network connectivity configurations (NCCs) in a Databricks account.
An NCC describes how serverless compute reaches customer resources: the stable
egress addresses to allowlist on firewalls, and the private endpoint rules
that carry traffic privately to storage or other services. Workspaces point
at an NCC through network_connectivity_config_id.

## Query

```sql
SELECT
network_connectivity_config_id,
name,
region,
aws_stable_ip_cidr_blocks,
azure_svc_endpoint_region,
azure_svc_endpoint_subnets,
azure_svc_endpoint_services,
creation_time,
updated_time
FROM databricks_account.settings.vw_network_connectivity_configs
WHERE account_id = '{{account_id}}';
```

## AWS private endpoint rules

```sql
SELECT
network_connectivity_config_id,
ncc_name,
region,
rule_id,
connection_state,
endpoint_service,
vpc_endpoint_id,
resource_names,
domain_names,
enabled,
deactivated,
error_message
FROM databricks_account.settings.vw_ncc_aws_private_endpoint_rules
WHERE account_id = '{{account_id}}';
```

## Azure private endpoint rules

```sql
SELECT
network_connectivity_config_id,
ncc_name,
region,
rule_id,
connection_state,
resource_id,
group_id,
endpoint_name,
domain_names,
deactivated,
error_message
FROM databricks_account.settings.vw_ncc_azure_private_endpoint_rules
WHERE account_id = '{{account_id}}';
```

## Notes

The egress columns are null when the NCC has no default rules; when verified
the configuration's egress_config held an empty default_rules object, so every
egress column was null. The rule views join each NCC to its private endpoint
rule array and returned no rows in the verification account, which has no
private endpoint rules. connection_state reports where each endpoint stands -
ESTABLISHED, or PENDING, CREATING, CREATE_FAILED, REJECTED, DISCONNECTED or
EXPIRED (plus INIT on Azure) - and error_message explains a failure. To see
which workspaces use an NCC, match
network_connectivity_config_id against the same column in
databricks_account.provisioning.vw_workspaces.
