---
title: User-managed service account keys and key age
description: Lists the keys of one service account with type, origin and age in days, with PASS/FAIL verdicts for CIS GCP Foundations controls 1.4 (no user-managed keys) and 1.7 (keys rotated within 90 days).
verb: select
status: stable
providers: [google]
services: [iam]
tags: [google, gcp, iam, security, cspm, compliance, cis, identity]
keywords: [service account keys, user managed keys, key rotation, key age, cis benchmark]
intent_keywords:
  - does this service account have user managed keys
  - find service account keys older than 90 days
  - check service account key rotation against cis
  - list keys for a gcp service account
auth: [GOOGLE_CREDENTIALS]
permissions: [iam.serviceAccountKeys.list]
params:
  - name: project
    type: identifier
    required: true
    description: GCP project id that owns the service account
    example: stackql-demo
  - name: service_account
    type: string
    required: true
    description: Service account email (or its numeric uniqueId)
    example: app-runner@stackql-demo.iam.gserviceaccount.com
outputs:
  - name: name
    type: string
    description: Key resource name; the key id is the last path segment
  - name: keyType
    type: string
    description: USER_MANAGED or SYSTEM_MANAGED
  - name: keyOrigin
    type: string
    description: GOOGLE_PROVIDED or USER_PROVIDED (uploaded public key)
  - name: validAfterTime
    type: string
    description: Key creation time, the timestamp CIS rotation is measured from
  - name: validBeforeTime
    type: string
    description: Key expiry time
  - name: disabled
    type: string
    description: true when the key is disabled; the string null when it never has been
  - name: key_age_days
    type: integer
    description: Whole days since validAfterTime
  - name: cis_1_4_user_managed
    type: string
    description: FAIL when the key is user-managed (CIS 1.4)
  - name: cis_1_7_rotated_90d
    type: string
    description: FAIL when a user-managed key is older than 90 days, PASS otherwise (CIS 1.7)
cost:
  fan_out: project
  expensive: false
  notes: One call per service account; an org-wide sweep is projects x service accounts
related:
  - google/iam/service-accounts-by-project
  - google/cloudresourcemanager/projects-by-parent
  - google/cloudkms/crypto-keys-crypto-inventory
last_verified: "2026-11-30"
---

Lists every key on one service account with its type, origin and age, the
checks behind CIS Google Cloud Platform Foundation Benchmark controls 1.4
(only GCP-managed service account keys) and 1.7 (user-managed keys rotated
every 90 days or fewer). The Google-managed system keys every account carries
always pass; any USER_MANAGED row fails 1.4 and is then judged on age for 1.7.

## Query

```sql
SELECT
name,
keyType,
keyOrigin,
validAfterTime,
validBeforeTime,
disabled,
CAST(julianday('now') - julianday(validAfterTime) AS INTEGER) as key_age_days,
CASE WHEN keyType = 'USER_MANAGED' THEN 'FAIL' ELSE 'PASS' END as cis_1_4_user_managed,
CASE WHEN keyType = 'USER_MANAGED'
AND julianday('now') - julianday(validAfterTime) > 90
THEN 'FAIL' ELSE 'PASS' END as cis_1_7_rotated_90d
FROM google.iam.service_account_keys
WHERE projectsId = '{{project}}'
AND serviceAccountsId = '{{service_account}}';
```

## Notes

The control numbers 1.4 and 1.7 hold for CIS GCP Foundation versions 1.1
through 3.0, per the Security Command Center USER_MANAGED_SERVICE_ACCOUNT_KEY
and SERVICE_ACCOUNT_KEY_NOT_ROTATED detector mappings (version 1.0 numbered
them 1.3 and 1.6); the rotation detector measures age from validAfterTime
and skips expired and system-managed keys, which this query mirrors. The
parameters are projectsId and serviceAccountsId - the IAM API naming, not
project. The key list API accepts no wildcard for the account, so this is one
call per service account: get the emails from
google/iam/service-accounts-by-project and run this query for each.
julianday is the default embedded SQLite backend's date function; on a
PostgreSQL-backed instance compute the age with
EXTRACT(DAY FROM now() - validAfterTime::timestamptz). disabled is the string null
for keys that have never been disabled, and a disabled user-managed key still
fails 1.4 until it is deleted.
