---
title: Databricks Unity Catalog storage credentials in a metastore
description: Lists the Unity Catalog storage credentials in a Databricks metastore from the account level, resolving the AWS role, Azure identity, GCP service account or Cloudflare token behind each.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [databricks_account]
services: [catalog]
tags: [databricks, catalog, unity-catalog, security, iam, storage, views]
keywords: [storage credential, unity catalog credential, iam role arn, managed identity, access connector, metastore]
intent_keywords:
  - list databricks storage credentials
  - which aws roles can unity catalog assume
  - what cloud identities does unity catalog use for storage
  - databricks unity catalog storage credential inventory
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
  - name: metastore_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Unity Catalog metastore id (GUID), from the metastore list below
    example: 11111111-1111-1111-1111-111111111111
outputs:
  - name: name
    type: string
    description: Storage credential name
  - name: owner
    type: string
    description: Owning user, group or service principal
  - name: cloud_type
    type: string
    description: AWS, AZURE_MANAGED_IDENTITY, AZURE_SERVICE_PRINCIPAL, CLOUDFLARE, GCP or UNKNOWN
  - name: aws_role_arn
    type: string
    description: IAM role Unity Catalog assumes, for AWS credentials
  - name: aws_unity_catalog_iam_arn
    type: string
    description: Databricks-side role that assumes aws_role_arn
  - name: azure_access_connector_id
    type: string
    description: Access connector resource id, for Azure managed identity credentials
  - name: azure_application_id
    type: string
    description: Application id, for Azure service principal credentials
  - name: gcp_service_account_email
    type: string
    description: Service account, for GCP credentials
  - name: read_only
    type: string
    description: true when the credential can only read
  - name: isolation_mode
    type: string
    description: ISOLATION_MODE_OPEN or ISOLATION_MODE_ISOLATED (bound to specific workspaces)
  - name: created_by
    type: string
    description: Creator
  - name: created_at
    type: string
    description: Creation time in epoch milliseconds
cost:
  fan_out: account
  expensive: false
  notes: One call per metastore
related:
  - databricks/provisioning/account-infrastructure
  - databricks/catalog/effective-grants
  - databricks/catalog/catalogs
---

Lists the Unity Catalog storage credentials in one metastore, read from the
account level so no workspace connection is needed. Each credential wraps a
cloud identity - an IAM role, an Azure managed identity or service principal,
a GCP service account or a Cloudflare API token - that Unity Catalog uses to
reach external storage, and the view flattens whichever one is set into named
columns with a cloud_type label.

## Query

```sql
SELECT
name,
owner,
cloud_type,
aws_role_arn,
aws_unity_catalog_iam_arn,
azure_access_connector_id,
azure_application_id,
gcp_service_account_email,
read_only,
isolation_mode,
created_by,
created_at
FROM databricks_account.catalog.vw_account_storage_credentials
WHERE account_id = '{{account_id}}'
AND metastore_id = '{{metastore_id}}';
```

## Metastores in the account

```sql
SELECT
metastore_id,
name,
region,
cloud,
owner
FROM databricks_account.catalog.account_metastores
WHERE account_id = '{{account_id}}';
```

## Notes

metastore_id is required; list the metastores first, normally one per region.
The Databricks-managed credential named __databricks_managed_storage_credential
carries no cloud identity block, so it reports cloud_type UNKNOWN with every
identity column null; that is expected and not a misconfiguration. Each
aws_role_arn is a trust relationship from the Databricks Unity Catalog role in
aws_unity_catalog_iam_arn into the customer account, so review it alongside
the role's trust policy on the AWS side. An ISOLATION_MODE_OPEN credential is
usable from every workspace attached to the metastore. Who may use a
credential is a Unity Catalog privilege: read it with
databricks/catalog/effective-grants using securable_type storage_credential.
