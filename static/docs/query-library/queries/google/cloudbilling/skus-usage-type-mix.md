---
title: Google Cloud SKU counts by usage type
description: Counts a Google Cloud service's public SKUs by usage type (on-demand, spot, committed use) with each type's share of the catalogue.
verb: select
status: stable
providers: [google]
services: [cloudbilling]
tags: [google, gcp, cloudbilling, pricing, finops, analytics]
keywords: [usage type, on-demand, preemptible, spot, committed use, sku mix, sku count, resource group list, window function]
intent_keywords:
  - how many compute engine skus are on-demand vs spot vs committed
  - breakdown of gcp skus by usage type
  - what usage types does a google cloud service offer
  - list resource groups in the gcp pricing catalog
auth: [GOOGLE_CREDENTIALS]
params:
  - name: service_id
    type: string
    required: false
    default: 6F81-5844-456A
    pattern: "^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$"
    description: Cloud Billing catalogue service id; defaults to Compute Engine (look others up with google/cloudbilling/services-by-name)
    example: 6F81-5844-456A
outputs:
  - name: usage_type
    type: string
    description: OnDemand, Preemptible, Commit1Yr, Commit3Yr and similar
  - name: sku_count
    type: integer
    description: Number of SKUs with that usage type
  - name: total_skus
    type: integer
    description: Number of SKUs in the service catalogue
  - name: pct_of_skus
    type: number
    description: sku_count as a percentage of total_skus, two decimal places
cost:
  fan_out: none
  expensive: false
  notes: Reads the whole catalogue for the service in pages of 5,000; Compute Engine is about 34,000 SKUs and 25 seconds, and the grouping runs client-side
related:
  - google/cloudbilling/skus-price-rank
  - google/cloudbilling/skus-price-vs-group
  - google/cloudbilling/services-by-name
last_verified: "2026-12-10"
---

Counts a Google Cloud service's public SKUs by usage type, with each type's
share of the catalogue. It shows which consumption models a service offers
and how much of its price list each covers, for example how many Compute
Engine SKUs have spot (Preemptible) or committed-use (Commit1Yr, Commit3Yr)
rates next to the on-demand ones.

## Query

```sql
SELECT
usage_type,
COUNT(*) as sku_count,
SUM(COUNT(*)) OVER () as total_skus,
ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2) as pct_of_skus
FROM (
SELECT
json_extract(category, '$.usageType') as usage_type
FROM google.cloudbilling.skus
WHERE servicesId = '{{service_id}}'
) s
GROUP BY usage_type
ORDER BY COUNT(*) DESC;
```

## Variation: resource groups by family

Counts SKUs per resource family and resource group, with each group's share
of its family. This is also the list of valid resource group names for
google/cloudbilling/skus-price-vs-group:

```sql
SELECT
resource_family,
resource_group,
COUNT(*) as sku_count,
ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (PARTITION BY resource_family), 2) as pct_of_family
FROM (
SELECT
json_extract(category, '$.resourceFamily') as resource_family,
json_extract(category, '$.resourceGroup') as resource_group
FROM google.cloudbilling.skus
WHERE servicesId = '{{service_id}}'
) s
GROUP BY resource_family, resource_group
ORDER BY resource_family, COUNT(*) DESC;
```

## Notes

The window functions run over the grouped rows, so SUM(COUNT(*)) OVER () is
the catalogue total and the percentage needs no second pass over the data.
The counts are catalogue SKUs, not usage or spend: about 94 percent of
Compute Engine SKUs are regional (geoTaxonomy type REGIONAL), with a
separate SKU per region and usage type, so a high OnDemand share reflects
regional coverage rather than how a fleet is billed. Usage type
values come from the catalogue rather than a fixed enum; Compute Engine also
returns CmtCudPremium and Commit1Mo alongside OnDemand, Preemptible,
Commit1Yr and Commit3Yr, and a type with a handful of SKUs rounds to 0 in
pct_of_skus. Resource family and group names are per service and case
sensitive. The catalogue needs no IAM permission, only the Cloud Billing API
enabled in the credentials' project.
