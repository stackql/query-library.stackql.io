---
title: Databricks customer-managed encryption keys
description: Lists the customer-managed key configurations in a Databricks account with use case and the AWS KMS, Azure Key Vault or GCP KMS key behind each; requires the Enterprise pricing tier.
verb: select
status: draft
providers: [databricks_account]
services: [provisioning]
tags: [databricks, provisioning, security, encryption, crypto-keys, views]
keywords: [customer managed key, cmk, kms key arn, key vault key, managed services encryption, workspace storage encryption]
intent_keywords:
  - list databricks customer managed keys
  - which kms keys encrypt my databricks workspaces
  - is databricks using customer managed encryption
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: customer_managed_key_id
    type: string
    description: Key configuration id, referenced by workspaces
  - name: use_case
    type: string
    description: MANAGED_SERVICES or STORAGE
  - name: cloud_type
    type: string
    description: AWS, AZURE, GCP or UNKNOWN
  - name: aws_key_arn
    type: string
    description: KMS key ARN, for AWS keys
  - name: aws_key_region
    type: string
    description: KMS key region, for AWS keys
  - name: aws_key_alias
    type: string
    description: KMS key alias, for AWS keys
  - name: azure_key_vault_uri
    type: string
    description: Key vault URI, for Azure keys
  - name: azure_key_name
    type: string
    description: Key name, for Azure keys
  - name: gcp_kms_key_id
    type: string
    description: Cloud KMS key resource id, for GCP keys
  - name: creation_time
    type: string
    description: Creation time in epoch milliseconds
cost:
  fan_out: account
  expensive: false
related:
  - databricks/provisioning/workspaces-list
  - databricks/provisioning/account-infrastructure
  - aws/kms/keys-crypto-inventory
  - azure/key_vault/keys-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
---

Lists the customer-managed key configurations registered in a Databricks
account, one row per key and use case. Each configuration points at a key in
the customer's own cloud KMS that Databricks uses either for managed services
data in the control plane or for workspace storage, so this is the list to
check when confirming which workspaces run with customer-managed encryption.

## Query

```sql
SELECT
customer_managed_key_id,
use_case,
cloud_type,
aws_key_arn,
aws_key_region,
aws_key_alias,
azure_key_vault_uri,
azure_key_name,
gcp_kms_key_id,
creation_time
FROM databricks_account.provisioning.vw_encryption_keys
WHERE account_id = '{{account_id}}';
```

## Notes

Draft: the verification account is on the Premium tier and the call returns
HTTP 403 PERMISSION_DENIED with the message that the account does not have
one of the required pricing tiers ENTERPRISE, so no rows have been checked;
treat that 403 as a plan limitation, not a credential problem. The view joins
each key configuration to its use_cases array, so a key registered for both
use cases appears twice. Workspaces reference these ids in
managed_services_customer_managed_key_id and storage_customer_managed_key_id
on databricks_account.provisioning.vw_workspaces; a null in both means the
workspace uses Databricks-managed keys. The key itself - its type, rotation
and policy - lives in the cloud KMS, so follow aws_key_arn, the key vault or
gcp_kms_key_id into the matching cloud crypto inventory entry.
