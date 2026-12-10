---
title: Root user MFA and access keys vs CIS benchmark
description: Checks the AWS account root user against the CIS AWS Foundations Benchmark controls for root MFA and root access keys, using the IAM account summary.
verb: select
status: stable
providers: [aws]
services: [iam]
tags: [aws, iam, security, cspm, compliance, cis, mfa, identity]
keywords: [root user, root account, root mfa, root access keys, cis benchmark, account summary]
intent_keywords:
  - is mfa enabled on the aws root account
  - does the root user have access keys
  - check root account against cis
  - audit aws root user security
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["iam:GetAccountSummary"]
params: []
outputs:
  - name: account_mfa_enabled
    type: string
    description: 1 when the root user has an MFA device, 0 otherwise
  - name: account_access_keys_present
    type: string
    description: 1 when the root user has access keys, 0 otherwise
  - name: account_signing_certificates_present
    type: string
    description: 1 when the root user has X.509 signing certificates, 0 otherwise
  - name: cis_root_mfa
    type: string
    description: PASS when root MFA is enabled (CIS v3.0.0 1.5, v5.0.0 1.4)
  - name: cis_root_no_access_keys
    type: string
    description: PASS when no root access keys exist (CIS v3.0.0 1.4, v5.0.0 1.3)
cost:
  fan_out: none
  expensive: false
related:
  - aws/iam/password-policy-cis
  - aws/iam/users-console-no-mfa
  - aws/iam/access-keys-age
last_verified: "2026-11-30"
---

Checks the account root user against two CIS AWS Foundations Benchmark
controls in one call: root MFA enabled and no root access keys. The IAM
account summary exposes both as account-level flags, so no credential report
or per-user call is needed. IAM is global, so this is one query per account.

## Query

```sql
SELECT
account_mfa_enabled,
account_access_keys_present,
account_signing_certificates_present,
CASE WHEN account_mfa_enabled = '1' THEN 'PASS' ELSE 'FAIL' END as cis_root_mfa,
CASE WHEN account_access_keys_present = '0' THEN 'PASS' ELSE 'FAIL' END as cis_root_no_access_keys
FROM (
SELECT
MAX(CASE WHEN k = 'AccountMFAEnabled' THEN v END) as account_mfa_enabled,
MAX(CASE WHEN k = 'AccountAccessKeysPresent' THEN v END) as account_access_keys_present,
MAX(CASE WHEN k = 'AccountSigningCertificatesPresent' THEN v END) as account_signing_certificates_present
FROM (
SELECT
json_extract(json_each.value, '$.key') as k,
json_extract(json_each.value, '$.value') as v
FROM aws.iam.account_summaries, json_each(summary_map, '$.entry')
WHERE region = 'us-east-1'
) t
) s;
```

## Notes

summary_map is the GetAccountSummary map serialized as an entry array of
key/value pairs, with every value a string, so the flags compare as '1' and
'0'. The key filters sit in the outer query because a predicate on a
json_each expression in the same WHERE clause as the table function is
silently dropped. Control numbers follow the AWS Security Hub mappings for
IAM.9 (root MFA: CIS v1.2.0 1.13, v1.4.0 and v3.0.0 1.5, v5.0.0 1.4) and
IAM.4 (no root access keys: v1.2.0 1.12, v1.4.0 and v3.0.0 1.4, v5.0.0
1.3). AccountMFAEnabled does not distinguish virtual from hardware MFA, so
it does not settle the separate hardware MFA for root control. In AWS
Organizations member accounts where root credentials were removed through
centralized root access management, confirm the account's root state before
reporting a root MFA failure. The summary map also carries IAM usage and
quota counters (Users, Roles, Policies, MFADevicesInUse and so on), readable
with the same key/value pattern. IAM is global: region = 'us-east-1' is
endpoint routing, never a parameter.
