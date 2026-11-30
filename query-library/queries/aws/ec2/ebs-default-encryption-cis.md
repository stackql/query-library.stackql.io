---
title: EBS default encryption vs CIS benchmark
description: Checks whether EBS encryption by default is enabled in a region, returning the setting and a PASS/FAIL verdict for the CIS AWS Foundations Benchmark EBS encryption control.
verb: select
status: stable
providers: [aws]
services: [ec2]
tags: [aws, ec2, ebs, security, cspm, compliance, cis, encryption]
keywords: [ebs encryption by default, volume encryption, encryption at rest, cis benchmark]
intent_keywords:
  - is ebs encryption enabled by default
  - check ebs default encryption against cis
  - which regions do not encrypt ebs volumes by default
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["ec2:GetEbsEncryptionByDefault"]
params:
  - name: region
    type: identifier
    required: true
    description: Region to check; the setting is per region
    example: ap-southeast-2
outputs:
  - name: ebs_encryption_by_default
    type: boolean
    description: Whether new EBS volumes are encrypted by default in the region
  - name: sse_type
    type: string
    description: Server-side encryption type reported for the default
  - name: cis_ebs_default_encryption
    type: string
    description: PASS when encryption by default is enabled (CIS v3.0.0 2.2.1)
cost:
  fan_out: region
  expensive: false
  notes: One call per region; CIS requires the setting in every enabled region
related:
  - aws/ec2/regions-enabled
last_verified: "2026-11-30"
---

Checks the EBS encryption-by-default setting for one region against the CIS
AWS Foundations Benchmark v3.0.0 control 2.2.1 (EBS volume encryption
enabled in all regions). The setting is regional, so an account-wide
assessment runs this once per enabled region and fails if any region
returns FAIL.

## Query

```sql
SELECT
ebs_encryption_by_default,
sse_type,
CASE WHEN (ebs_encryption_by_default = 1 OR ebs_encryption_by_default = 'true') THEN 'PASS' ELSE 'FAIL' END as cis_ebs_default_encryption
FROM aws.ec2.ebs_encryption_by_defaults
WHERE region = '{{region}}';
```

## Notes

Use aws/ec2/regions-enabled to get the region list to sweep. Enabling the
default only affects volumes created afterwards: existing unencrypted
volumes and snapshots are untouched and need separate remediation. The
control number follows the AWS Security Hub mapping (EC2.7 maps to CIS
v1.4.0 and v3.0.0 2.2.1, and to v5.0.0 5.1.1). Boolean fields are stored as
1/0 on the default SQLite backend; the (x = 1 OR x = 'true') comparison keeps the
check robust across backends.
