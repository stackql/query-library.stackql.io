---
title: Cloud Billing catalogue service id lookup
description: Finds the Cloud Billing catalogue service id for a Google Cloud service by display name; the servicesId every public SKU pricing query is keyed on.
verb: select
status: stable
providers: [google]
services: [cloudbilling]
tags: [google, gcp, cloudbilling, pricing, finops]
keywords: [billing catalog, pricing catalog, service id, servicesId, sku catalog, cloud billing catalog api]
intent_keywords:
  - what is the billing service id for compute engine
  - find the gcp pricing catalog service id
  - list google cloud billing catalog services
  - which service id do i use to get gcp sku prices
auth: [GOOGLE_CREDENTIALS]
params:
  - name: service_name
    type: string
    required: false
    default: Compute Engine
    description: Full or partial service display name, matched case-insensitively; defaults to Compute Engine
    example: Compute Engine
outputs:
  - name: serviceId
    type: string
    description: Catalogue service id, the servicesId key for google.cloudbilling.skus
  - name: displayName
    type: string
    description: Human readable service name
  - name: businessEntityName
    type: string
    description: Business entity offering the service, e.g. businessEntities/GCP
cost:
  fan_out: none
  expensive: false
  notes: One list call over roughly 1,800 public services; the name match runs client-side
related:
  - google/cloudbilling/skus-price-rank
  - google/cloudbilling/skus-price-vs-group
  - google/cloudbilling/skus-usage-type-mix
last_verified: "2026-12-10"
---

Looks up the Cloud Billing catalogue service id for a Google Cloud service by
display name. The public pricing catalogue is keyed by these ids rather than
by API names, so this is the first step before querying SKU prices for any
service.

## Query

```sql
SELECT
serviceId,
displayName,
businessEntityName
FROM google.cloudbilling.services
WHERE displayName LIKE '%{{service_name}}%';
```

## Notes

The match is a substring LIKE, case-insensitive for ASCII, so a common name
also returns marketplace listings that mention it (Compute Engine matches
several third-party services); take the row whose displayName is the exact
service name. Verified ids at the time of writing: Compute Engine
6F81-5844-456A, Cloud Storage 95FF-2EF5-5EA1, BigQuery 24E6-581D-38E5,
Cloud SQL 9662-B51E-5089, Kubernetes Engine CCD8-9BF1-090E, Cloud Run
152E-C115-5142, Networking E505-1604-58F8. Every id is three groups of four
uppercase hex characters. The catalogue is public: Google's pricing API
guide states that no specific IAM permissions are needed to list services or
SKUs, but the Cloud Billing API must be enabled in the project the
credentials belong to; as no role is involved, check that the API is enabled
first when a call is refused. Pass serviceId as servicesId to
google.cloudbilling.skus.
