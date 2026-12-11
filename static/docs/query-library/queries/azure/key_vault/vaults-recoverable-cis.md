---
title: Azure key vaults without soft delete or purge protection
description: Assesses the key vaults in a resource group against the CIS Microsoft Azure Foundations Benchmark key vault recoverability control, returning soft delete and purge protection settings with PASS/FAIL verdicts.
verb: select
status: draft
providers: [azure]
services: [key_vault]
tags: [azure, key_vault, security, cspm, compliance, cis]
keywords: [key vault, soft delete, purge protection, recoverable, cis benchmark, secrets protection]
intent_keywords:
  - which key vaults have no purge protection
  - are my key vaults recoverable
  - check key vaults against cis
  - key vaults without soft delete
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: [Microsoft.KeyVault/vaults/read]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Azure subscription id (GUID)
    example: 00000000-0000-0000-0000-000000000000
  - name: resource_group_name
    type: string
    required: true
    description: Resource group holding the vaults
    example: my-resource-group
outputs:
  - name: name
    type: string
    description: Key vault name
  - name: location
    type: string
    description: Region
  - name: enable_soft_delete
    type: boolean
    description: Whether soft delete is enabled
  - name: soft_delete_retention_in_days
    type: integer
    description: Days deleted vaults and objects are retained (7-90)
  - name: enable_purge_protection
    type: boolean
    description: Whether purge protection is enabled; null when never enabled
  - name: public_network_access
    type: string
    description: Enabled or Disabled (context, not scored)
  - name: cis_soft_delete
    type: string
    description: PASS when soft delete is enabled
  - name: cis_purge_protection
    type: string
    description: PASS when purge protection is enabled
cost:
  fan_out: subscription
  expensive: false
  notes: One list call per resource group; sweeping a subscription means one call per resource group
related:
  - azure/resource/resource-groups-lifecycle
  - azure/storage/storage-accounts-cis
  - azure/key_vault/keys-crypto-inventory
---

Scores the key vaults in a resource group against the CIS Microsoft Azure
Foundations Benchmark key vault recoverability control, which requires both
soft delete and purge protection so a deleted vault, key or secret can be
recovered and cannot be permanently purged inside the retention window.

## Query

```sql
SELECT
name,
location,
enable_soft_delete,
soft_delete_retention_in_days,
enable_purge_protection,
public_network_access,
CASE WHEN enable_soft_delete = 1 OR enable_soft_delete = 'true' THEN 'PASS' ELSE 'FAIL' END as cis_soft_delete,
CASE WHEN enable_purge_protection = 1 OR enable_purge_protection = 'true' THEN 'PASS' ELSE 'FAIL' END as cis_purge_protection
FROM azure.key_vault.vaults
WHERE subscription_id = '{{subscription_id}}'
AND resource_group_name = '{{resource_group_name}}';
```

## Notes

The resource_group_name predicate is required, not optional: filtering by
subscription_id alone routes to the generic subscription resources list,
which returns every resource type with no vault properties, so every verdict
would read FAIL. To sweep a subscription, list its resource groups first and
run this once per group. Per the Key Vault API, a vault created without an
explicit enableSoftDelete value gets soft delete enabled, and neither soft
delete nor purge protection can be turned off once enabled. Purge protection
does not accept false, so a vault without it returns null in
enable_purge_protection and correctly fails; it is only effective when soft
delete is also enabled. Boolean columns are stored as 1/0 on the default
SQLite backend; comparing against both 1 and 'true' keeps the checks robust
across backends, written as OR chains because the stackql planner rejects IN
lists inside a CASE in the SELECT list. Managed HSMs are a separate resource
and are not covered. An empty result means the resource group has no key
vaults.
