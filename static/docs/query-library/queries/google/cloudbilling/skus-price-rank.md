---
title: Google Cloud SKUs ranked by list price
description: Ranks a Google Cloud service's public SKUs by list unit price within each resource family and usage unit, returning the top N per group with their rank across all families on the same unit.
verb: select
status: stable
providers: [google]
services: [cloudbilling]
tags: [google, gcp, cloudbilling, pricing, finops, analytics]
keywords: [sku pricing, list price, price ranking, top n per group, row_number, window function, pricing catalog, gpu pricing]
intent_keywords:
  - what are the most expensive compute engine skus
  - rank gcp skus by price
  - top 5 priciest skus in each resource family
  - which gpu sku costs the most per hour on gcp
  - most expensive google cloud skus by unit
auth: [GOOGLE_CREDENTIALS]
params:
  - name: service_id
    type: string
    required: false
    default: 6F81-5844-456A
    pattern: "^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$"
    description: Cloud Billing catalogue service id; defaults to Compute Engine (look others up with google/cloudbilling/services-by-name)
    example: 6F81-5844-456A
  - name: top_n
    type: number
    required: false
    default: 5
    description: SKUs returned per resource family and usage unit
    example: 5
outputs:
  - name: resource_family
    type: string
    description: Catalogue resource family, e.g. Compute, Network, Storage, License
  - name: usage_unit
    type: string
    description: Unit the price applies to, e.g. h, GiBy, GiBy.h, GiBy.mo
  - name: price_rank
    type: integer
    description: Position by unit price within the resource family and usage unit, 1 is the highest
  - name: overall_rank
    type: integer
    description: Position by unit price among all of the service's SKUs on the same usage unit
  - name: skus_in_family
    type: integer
    description: Number of priced SKUs in the resource family and usage unit
  - name: sku_id
    type: string
    description: SKU id, as it appears in the billing export
  - name: description
    type: string
    description: SKU description
  - name: resource_group
    type: string
    description: Catalogue resource group, e.g. GPU, TPU, RAM, CPU
  - name: usage_type
    type: string
    description: OnDemand, Preemptible, Commit1Yr, Commit3Yr and similar
  - name: unit_price
    type: number
    description: List price per usage unit from the first pricing tier (units + nanos / 1e9)
  - name: currency_code
    type: string
    description: Currency of unit_price, USD unless currencyCode is set
  - name: tier_count
    type: integer
    description: Number of pricing tiers; above 1 means volume-banded pricing
cost:
  fan_out: none
  expensive: false
  notes: Reads the whole catalogue for the service in pages of 5,000; Compute Engine is about 34,000 SKUs and 25 seconds, and all ranking and filtering runs client-side
related:
  - google/cloudbilling/services-by-name
  - google/cloudbilling/skus-price-vs-group
  - google/cloudbilling/skus-usage-type-mix
last_verified: "2026-12-10"
---

Ranks every public SKU of a Google Cloud service by list unit price within
its resource family and usage unit, and returns the top N in each group with
the SKU's rank across all families priced on the same unit. Use it to find
the most expensive line items in a service's price list, such as the highest
hourly GPU, TPU and interconnect rates in Compute Engine, before looking at
what a workload actually consumes.

## Query

```sql
SELECT
resource_family,
usage_unit,
price_rank,
overall_rank,
skus_in_family,
sku_id,
description,
resource_group,
usage_type,
unit_price,
currency_code,
tier_count
FROM (
SELECT
resource_family,
usage_unit,
ROW_NUMBER() OVER (PARTITION BY resource_family, usage_unit ORDER BY unit_price DESC) as price_rank,
ROW_NUMBER() OVER (PARTITION BY usage_unit ORDER BY unit_price DESC) as overall_rank,
COUNT(*) OVER (PARTITION BY resource_family, usage_unit) as skus_in_family,
sku_id,
description,
resource_group,
usage_type,
unit_price,
currency_code,
tier_count
FROM (
SELECT
skuId as sku_id,
description,
json_extract(category, '$.resourceFamily') as resource_family,
json_extract(category, '$.resourceGroup') as resource_group,
json_extract(category, '$.usageType') as usage_type,
json_extract(pricingInfo, '$[0].pricingExpression.usageUnit') as usage_unit,
json_array_length(json_extract(pricingInfo, '$[0].pricingExpression.tieredRates')) as tier_count,
json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.currencyCode') as currency_code,
ROUND(CAST(json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.units') AS REAL) + json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.nanos') / 1e9, 9) as unit_price
FROM google.cloudbilling.skus
WHERE servicesId = '{{service_id}}'
) s
WHERE unit_price IS NOT NULL
) r
WHERE price_rank <= {{top_n}}
ORDER BY resource_family, usage_unit, price_rank;
```

## Variation: rank within usage type

Ranks within each usage type instead (on-demand, spot, committed use), so
the most expensive committed-use SKUs are not crowded out by on-demand ones.
RANK gives tied prices the same position, so a group can return more than
three rows when SKUs share a price:

```sql
SELECT
usage_type,
usage_unit,
rank_in_usage_type,
resource_group,
description,
unit_price
FROM (
SELECT
usage_type,
usage_unit,
RANK() OVER (PARTITION BY usage_type, usage_unit ORDER BY unit_price DESC) as rank_in_usage_type,
resource_group,
description,
unit_price
FROM (
SELECT
description,
json_extract(category, '$.resourceGroup') as resource_group,
json_extract(category, '$.usageType') as usage_type,
json_extract(pricingInfo, '$[0].pricingExpression.usageUnit') as usage_unit,
ROUND(CAST(json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.units') AS REAL) + json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.nanos') / 1e9, 9) as unit_price
FROM google.cloudbilling.skus
WHERE servicesId = '{{service_id}}'
) s
WHERE unit_price IS NOT NULL
) r
WHERE rank_in_usage_type <= 3
ORDER BY usage_type, usage_unit, rank_in_usage_type;
```

## Notes

A SKU price is a Money value split into whole units (a string) and nanos
(billionths of a unit), so the template computes units + nanos / 1e9; ranking
on nanos alone orders SKUs by the fractional part of the price and puts a
4.996485 USD per hour TPU above a 27.95 USD per hour GPU. Prices are only
comparable on the same usage unit: Compute Engine prices SKUs per hour, per
GiB, per GiB-hour, per GiB-month and more, and one resource family or even
one resource group can mix them, so every window partitions on usage_unit.
unit_price is the first tier of the current pricing. A tier_count above 1
marks volume-banded pricing (network egress, IP addresses and some
persistent disk SKUs), and for some of those the first tier is a free
allowance priced at 0, so filter on tier_count = 1 for flat-rate
comparisons. SKUs with no tiered rates have no list price and are excluded.
ROW_NUMBER breaks ties arbitrarily and many SKUs share a price across
regions; use RANK, as in the variation, when tied SKUs should share a
position. Without startTime or endTime the API returns a single current
pricingInfo entry (up to 12 hours old), which is why index 0 is safe. Prices
are public list prices, including the public committed-use rates, and do not
reflect contract pricing negotiated for a billing account. They are in USD
unless currencyCode = 'EUR' (any ISO 4217 code) is added to the inner WHERE
clause, which has the API convert them. The catalogue
needs no IAM permission, only the Cloud Billing API enabled in the
credentials' project.
