---
title: Azure storage account transport and public access vs CIS benchmark
description: Assesses every storage account in a subscription against the CIS Microsoft Azure Foundations Benchmark storage controls for secure transfer, minimum TLS version and anonymous blob access, with per-control PASS/FAIL verdicts.
verb: select
status: draft
providers: [azure]
services: [storage]
tags: [azure, storage, security, cspm, compliance, cis]
keywords: [secure transfer, minimum tls, blob public access, anonymous access, cis benchmark, storage posture]
intent_keywords:
  - check azure storage accounts against cis
  - which storage accounts allow http
  - storage accounts not enforcing tls 1.2
  - which storage accounts allow public blob access
  - is secure transfer required on my storage accounts
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: [Microsoft.Storage/storageAccounts/read]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Azure subscription id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: name
    type: string
    description: Storage account name
  - name: location
    type: string
    description: Region
  - name: id
    type: string
    description: Full resource id, which carries the resource group name
  - name: supports_https_traffic_only
    type: boolean
    description: Secure transfer required setting
  - name: minimum_tls_version
    type: string
    description: TLS1_0, TLS1_1, TLS1_2 or TLS1_3; null when never set
  - name: allow_blob_public_access
    type: boolean
    description: Whether containers may be configured for anonymous read; null when never set
  - name: public_network_access
    type: string
    description: Enabled, Disabled or SecuredByPerimeter (context, not scored)
  - name: cis_secure_transfer
    type: string
    description: PASS when secure transfer (HTTPS only) is required
  - name: cis_minimum_tls_12
    type: string
    description: PASS when the minimum TLS version is 1.2 or higher
  - name: cis_blob_public_access_disabled
    type: string
    description: PASS when anonymous blob access is explicitly disallowed
cost:
  fan_out: subscription
  expensive: false
  notes: One list call per subscription when swept tenant-wide
related:
  - azure/storage/storage-account-provision
  - azure/subscription/subscriptions-list
  - azure/key_vault/keys-crypto-inventory
---

Scores every storage account in a subscription against three CIS Microsoft
Azure Foundations Benchmark storage controls in one list call: secure
transfer required (HTTPS only), minimum TLS version 1.2, and anonymous blob
access disabled. Each control returns PASS/FAIL with the raw configured value
alongside as audit evidence.

## Query

```sql
SELECT
name,
location,
id,
supports_https_traffic_only,
minimum_tls_version,
allow_blob_public_access,
public_network_access,
CASE WHEN supports_https_traffic_only = 1 OR supports_https_traffic_only = 'true' THEN 'PASS' ELSE 'FAIL' END as cis_secure_transfer,
CASE WHEN minimum_tls_version = 'TLS1_2' OR minimum_tls_version = 'TLS1_3' THEN 'PASS' ELSE 'FAIL' END as cis_minimum_tls_12,
CASE WHEN allow_blob_public_access = 0 OR allow_blob_public_access = 'false' THEN 'PASS' ELSE 'FAIL' END as cis_blob_public_access_disabled
FROM azure.storage.storage_accounts
WHERE subscription_id = '{{subscription_id}}';
```

## Notes

Filtering by subscription_id alone routes to the subscription-wide list
operation, whose response carries the account properties flattened to top
level columns, so no per-account call is needed. The checks fail closed: a
null minimum_tls_version or allow_blob_public_access means the property was
never set on the account, and the verdict is FAIL so the account is confirmed
rather than assumed compliant. Benchmark control numbers differ between
benchmark versions, so the verdict columns are named by subject; map them to
the version you report against (secure transfer required is control 3.1 in
the Microsoft Learn regulatory compliance mapping).
cis_blob_public_access_disabled only says whether containers are allowed to be made public; a FAIL is the
account-level finding, and whether any container actually is public is a
per-container check. Boolean columns are stored as 1/0 on the default SQLite
backend; comparing against both 1 and 'true' (or 0 and 'false') keeps the
checks robust across backends. The comparisons are written as OR chains
because the stackql planner rejects IN lists inside a CASE in the SELECT
list. The resource group name is the segment after
resourceGroups in id. An empty result means the subscription has no storage
accounts.
