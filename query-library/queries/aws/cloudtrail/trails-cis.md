---
title: CloudTrail trails vs CIS benchmark
description: Lists the CloudTrail trails that apply to a region with per-control PASS/FAIL verdicts for the CIS AWS Foundations Benchmark multi-region, log file validation and KMS encryption controls.
verb: select
status: draft
providers: [aws]
services: [cloudtrail]
tags: [aws, cloudtrail, security, cspm, compliance, cis, logging]
keywords: [cloudtrail, multi region trail, log file validation, trail encryption, cis benchmark, audit logging]
intent_keywords:
  - check cloudtrail against cis
  - is cloudtrail enabled in all regions
  - do my trails have log file validation enabled
  - are cloudtrail logs encrypted with kms
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["cloudtrail:DescribeTrails"]
params:
  - name: region
    type: identifier
    required: true
    description: Region to evaluate; multi-region trails homed elsewhere are included
    example: us-east-1
outputs:
  - name: trail_name
    type: string
    description: Trail name
  - name: home_region
    type: string
    description: Region the trail was created in
  - name: trail_arn
    type: string
    description: Trail ARN
  - name: is_multi_region_trail
    type: boolean
    description: Whether the trail logs all regions
  - name: log_file_validation_enabled
    type: boolean
    description: Whether log file integrity validation is on
  - name: kms_key_id
    type: string
    description: KMS key ARN encrypting the logs, null when SSE-S3 only
  - name: is_organization_trail
    type: boolean
    description: Whether the trail is an AWS Organizations trail
  - name: s3_bucket_name
    type: string
    description: Destination bucket for log files
  - name: cis_multi_region
    type: string
    description: PASS when the trail is multi-region (CIS v3.0.0 3.1, partial - see notes)
  - name: cis_log_file_validation
    type: string
    description: PASS when log file validation is enabled (CIS v3.0.0 3.2)
  - name: cis_kms_encryption
    type: string
    description: PASS when logs are encrypted with a KMS key (CIS v3.0.0 3.5)
cost:
  fan_out: none
  expensive: false
  notes: One describe call; multi-region trails surface in every region so a single region is enough for 3.1
related:
  - aws/iam/password-policy-cis
---

Evaluates every CloudTrail trail visible from one region against three CIS
AWS Foundations Benchmark v3.0.0 logging controls: at least one
multi-region trail (3.1), log file validation (3.2) and encryption at rest
with KMS (3.5). Each trail returns raw configuration values as audit
evidence alongside the PASS/FAIL verdicts. An empty result means no trail
covers the region at all, which fails 3.1 outright.

## Query

```sql
SELECT
json_extract(json_each.value, '$.Name') as trail_name,
json_extract(json_each.value, '$.HomeRegion') as home_region,
json_extract(json_each.value, '$.TrailARN') as trail_arn,
json_extract(json_each.value, '$.IsMultiRegionTrail') as is_multi_region_trail,
json_extract(json_each.value, '$.LogFileValidationEnabled') as log_file_validation_enabled,
json_extract(json_each.value, '$.KmsKeyId') as kms_key_id,
json_extract(json_each.value, '$.IsOrganizationTrail') as is_organization_trail,
json_extract(json_each.value, '$.S3BucketName') as s3_bucket_name,
CASE WHEN (json_extract(json_each.value, '$.IsMultiRegionTrail') = 1 OR json_extract(json_each.value, '$.IsMultiRegionTrail') = 'true') THEN 'PASS' ELSE 'FAIL' END as cis_multi_region,
CASE WHEN (json_extract(json_each.value, '$.LogFileValidationEnabled') = 1 OR json_extract(json_each.value, '$.LogFileValidationEnabled') = 'true') THEN 'PASS' ELSE 'FAIL' END as cis_log_file_validation,
CASE WHEN json_extract(json_each.value, '$.KmsKeyId') IS NOT NULL THEN 'PASS' ELSE 'FAIL' END as cis_kms_encryption
FROM aws.cloudtrail.trails, json_each(trail_list)
WHERE region = '{{region}}';
```

## Notes

DescribeTrails returns trails homed in the queried region plus shadow copies
of multi-region trails homed elsewhere, so one region answers control 3.1
for the account: the control passes when at least one row has
cis_multi_region = PASS. That verdict is partial - CIS 3.1 also requires the
trail to be logging and to capture read and write management events, which
need GetTrailStatus and GetEventSelectors per trail and are not checked
here. Controls 3.2 and 3.5 apply per trail, so every row should pass.
KmsKeyId is only present in the API response when SSE-KMS is configured,
which is why a null maps to FAIL. The control numbers follow the AWS
Security Hub mapping (CloudTrail.1, CloudTrail.4 and CloudTrail.2 map to
v3.0.0 3.1, 3.2 and 3.5).
Boolean fields come back as 1/0 from json_extract on the default SQLite
backend; the (x = 1 OR x = 'true') comparison keeps the checks robust across
backends.
