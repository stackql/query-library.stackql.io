---
title: Storage buckets without uniform bucket-level access (CIS 5.2)
description: Checks every Cloud Storage bucket in a project for uniform bucket-level access per CIS GCP Foundation Benchmark 5.2, with the public access prevention mode as context.
verb: select
status: stable
providers: [google]
services: [storage]
tags: [google, gcp, storage, security, cspm, compliance, cis]
keywords: [uniform bucket-level access, bucket policy only, public access prevention, acl, cis benchmark]
intent_keywords:
  - which gcs buckets do not have uniform bucket level access
  - check storage buckets against cis
  - find buckets still using acls
  - audit gcp bucket access control
auth: [GOOGLE_CREDENTIALS]
permissions: ["storage.buckets.list"]
params:
  - name: project
    type: string
    required: true
    description: Google Cloud project id
    example: my-project
outputs:
  - name: name
    type: string
    description: Bucket name
  - name: location
    type: string
    description: Bucket location
  - name: uniform_bucket_level_access
    type: integer
    description: 1 when uniform bucket-level access is enabled, 0 otherwise
  - name: public_access_prevention
    type: string
    description: Public access prevention mode, enforced or inherited
  - name: cis_5_2_uniform_access
    type: string
    description: PASS when uniform bucket-level access is enabled (CIS GCP 5.2)
cost:
  fan_out: none
  expensive: false
related:
  - google/storage/buckets-by-project
  - google/cloudresourcemanager/projects-by-parent
last_verified: "2026-11-30"
---

Checks every Cloud Storage bucket in a project against CIS GCP Foundation
Benchmark 5.2 (uniform bucket-level access enabled), returning a PASS/FAIL
verdict per bucket with the public access prevention mode alongside. One
list call per project.

## Query

```sql
SELECT
name,
location,
uniform_bucket_level_access,
public_access_prevention,
CASE WHEN uniform_bucket_level_access = 1 OR uniform_bucket_level_access = 'true' THEN 'PASS' ELSE 'FAIL' END as cis_5_2_uniform_access
FROM (
SELECT
name,
location,
json_extract(iamConfiguration, '$.uniformBucketLevelAccess.enabled') as uniform_bucket_level_access,
json_extract(iamConfiguration, '$.publicAccessPrevention') as public_access_prevention
FROM google.storage.buckets
WHERE project = '{{project}}'
) t;
```

## Notes

Control 5.2 is the Security Command Center BUCKET_POLICY_ONLY_DISABLED
mapping, numbered 5.2 in CIS GCP Foundation 1.2 through 3.0. A bucket
without uniform bucket-level access still honours object ACLs, so access
cannot be governed by IAM alone. public_access_prevention is context, not a
5.2 verdict: enforced blocks allUsers and allAuthenticatedUsers grants
outright, while inherited defers to the organization policy, so an inherited
bucket is not necessarily public. CIS 5.1 (buckets not anonymously or
publicly accessible) needs each bucket's IAM policy, one getIamPolicy call
per bucket, and is outside this query. json_extract returns the boolean as
1 or 0 on the default SQLite backend; the OR comparison also matches 'true'
for robustness across backends. For an org-wide sweep, iterate projects from
google/cloudresourcemanager/projects-by-parent.
