---
title: GCE instances using the default compute service account
description: Lists Compute Engine instances with their attached service account and scopes, with PASS/FAIL verdicts for CIS GCP Foundations controls 4.1 (default service account) and 4.2 (default service account with full API access).
verb: select
status: stable
providers: [google]
services: [compute]
tags: [google, gcp, compute, iam, security, cspm, compliance, cis]
keywords: [default service account, cloud-platform scope, full api access, instance identity, cis benchmark]
intent_keywords:
  - which vms use the default compute service account
  - find instances with full access to all cloud apis
  - check gce instances against cis section 4
  - are my instances using the default service account
auth: [GOOGLE_CREDENTIALS]
permissions: [compute.instances.list]
params:
  - name: project
    type: identifier
    required: true
    description: GCP project id
    example: stackql-demo
outputs:
  - name: name
    type: string
    description: Instance name
  - name: zone
    type: string
    description: Zone URL the instance runs in
  - name: status
    type: string
    description: RUNNING, TERMINATED, SUSPENDED or STOPPING
  - name: service_account_email
    type: string
    description: Email of the service account attached to the instance
  - name: scopes
    type: string
    description: JSON array of OAuth scopes granted to the instance
  - name: cis_4_1_default_sa
    type: string
    description: FAIL when the attached account is the Compute Engine default service account (CIS 4.1)
  - name: cis_4_2_default_sa_full_access
    type: string
    description: FAIL when the default service account is attached with the cloud-platform scope (CIS 4.2)
cost:
  fan_out: project
  expensive: false
  notes: One aggregated list call per project when swept org-wide
related:
  - google/compute/instances-by-zone
  - google/iam/service-accounts-by-project
last_verified: "2026-11-30"
---

Checks every Compute Engine instance in a project for the Google-created
default service account, the checks behind CIS Google Cloud Platform
Foundation Benchmark controls 4.1 (instances not configured to use the
default service account) and 4.2 (instances not configured to use the
default service account with full access to all Cloud APIs). One row per
instance with an attached service account, covering all zones in a single
aggregated call.

## Query

```sql
SELECT
name,
zone,
status,
service_account_email,
scopes,
CASE WHEN instr(service_account_email, '-compute@developer.gserviceaccount.com') > 0
THEN 'FAIL' ELSE 'PASS' END as cis_4_1_default_sa,
CASE WHEN instr(service_account_email, '-compute@developer.gserviceaccount.com') > 0
AND instr(scopes, 'https://www.googleapis.com/auth/cloud-platform"') > 0
THEN 'FAIL' ELSE 'PASS' END as cis_4_2_default_sa_full_access
FROM (
SELECT
name,
zone,
status,
json_extract(json_each.value, '$.email') as service_account_email,
json_extract(json_each.value, '$.scopes') as scopes
FROM google.compute.instances, json_each(serviceAccounts)
WHERE project = '{{project}}'
) t;
```

## Notes

The control numbers 4.1 and 4.2 hold for CIS GCP Foundation versions 1.1
through 3.0, per the Security Command Center DEFAULT_SERVICE_ACCOUNT_USED and
FULL_API_ACCESS detector mappings (version 1.0 numbered the full-access check
4.1). The default account is identified by its email pattern
PROJECT_NUMBER-compute@developer.gserviceaccount.com, the same test the
detector applies. Instances with no service account attached produce no row
because json_each over an empty or missing array yields nothing - they pass
both controls by definition. The benchmark and the detector exclude
GKE-created nodes, whose names start with gke-, so filter those out of the
result or treat them separately rather than reporting them as findings.
Matching the scope with a closing quote keeps narrower cloud-platform
read-only scopes from counting as full access. Project alone routes to the
aggregated list across all zones; zone comes back as a full resource URL. TERMINATED instances are included because they keep their
service account configuration and fail the controls when restarted.
