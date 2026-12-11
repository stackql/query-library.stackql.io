---
title: Databricks billable usage and audit log delivery configurations
description: Lists the log delivery configurations in a Databricks account - audit and billable usage logs delivered to customer storage - with delivery status and the workspaces each one covers.
verb: select
status: draft
providers: [databricks_account]
services: [billing]
tags: [databricks, billing, logging, audit, security, views]
keywords: [audit log delivery, billable usage logs, log delivery status, s3 log delivery, audit logging]
intent_keywords:
  - is databricks audit log delivery configured
  - list databricks log delivery configurations
  - is databricks audit log delivery failing
  - which databricks workspaces deliver audit logs
auth: [DATABRICKS_ACCOUNT_ID, DATABRICKS_CLIENT_ID, DATABRICKS_CLIENT_SECRET]
params:
  - name: account_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Databricks account id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: config_id
    type: string
    description: Log delivery configuration id
  - name: config_name
    type: string
    description: Configuration name
  - name: log_type
    type: string
    description: AUDIT_LOGS or BILLABLE_USAGE
  - name: output_format
    type: string
    description: JSON or CSV
  - name: status
    type: string
    description: ENABLED or DISABLED
  - name: delivery_status
    type: string
    description: Status of the latest delivery attempt - CREATED, SUCCEEDED, USER_FAILURE, SYSTEM_FAILURE or NOT_FOUND
  - name: delivery_status_message
    type: string
    description: Detail of the latest delivery attempt
  - name: last_successful_attempt_time
    type: string
    description: Time of the last successful delivery
  - name: credentials_id
    type: string
    description: Credential used to write to the bucket
  - name: storage_configuration_id
    type: string
    description: Storage configuration naming the destination bucket
  - name: delivery_path_prefix
    type: string
    description: Path prefix inside the bucket
  - name: workspace_ids_filter
    type: string
    description: JSON array of workspace ids covered; null or empty covers every workspace
cost:
  fan_out: account
  expensive: false
related:
  - databricks/provisioning/account-infrastructure
  - databricks/billing/budgets
---

Lists the log delivery configurations in a Databricks account. Each one
delivers either audit logs or billable usage logs to a bucket described by a
credential and a storage configuration, so this is the query for "are audit
logs leaving the platform, and is delivery healthy".

## Query

```sql
SELECT
config_id,
config_name,
log_type,
output_format,
status,
delivery_status,
delivery_status_message,
last_successful_attempt_time,
credentials_id,
storage_configuration_id,
delivery_path_prefix,
workspace_ids_filter
FROM databricks_account.billing.vw_log_delivery_configurations
WHERE account_id = '{{account_id}}';
```

## Workspaces per configuration

```sql
SELECT
config_id,
config_name,
log_type,
status,
delivery_status,
workspace_id
FROM databricks_account.billing.vw_log_delivery_workspace_filter
WHERE account_id = '{{account_id}}';
```

## Notes

Draft: the verification account has no log delivery configuration, so both
views ran without error but returned no rows, and the column mapping has not
been checked against a live configuration. An account with no configuration
returns no rows and logs "error processing response: unknown key
log_delivery_configurations" to stderr with exit status 0; that line is the
empty-list signal, not a failure. credentials_id and storage_configuration_id
resolve with databricks/provisioning/account-infrastructure. The workspace
view joins each configuration to its workspace_ids_filter array, so a
configuration that covers every workspace has no rows there.
