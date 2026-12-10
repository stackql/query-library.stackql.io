---
title: Google Cloud SKU prices against their resource group
description: Places each priced SKU in a Google Cloud resource group against its peers on the same usage unit - group min, max, average and count, percent of average, cumulative distribution and distinct price point.
verb: select
status: stable
providers: [google]
services: [cloudbilling]
tags: [google, gcp, cloudbilling, pricing, finops, analytics]
keywords: [sku pricing, price comparison, price distribution, percentile, cume_dist, dense_rank, window function, gpu pricing, average price]
intent_keywords:
  - how does this sku price compare to similar skus
  - average gpu price per hour on gcp
  - price spread within a gcp resource group
  - is this sku above the average price for its group
  - distinct price points for compute engine gpus
auth: [GOOGLE_CREDENTIALS]
params:
  - name: service_id
    type: string
    required: false
    default: 6F81-5844-456A
    pattern: "^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$"
    description: Cloud Billing catalogue service id; defaults to Compute Engine (look others up with google/cloudbilling/services-by-name)
    example: 6F81-5844-456A
  - name: resource_group
    type: string
    required: false
    default: GPU
    description: Catalogue resource group to compare within, e.g. GPU, TPU, CPU, RAM; names are per service (list them with google/cloudbilling/skus-usage-type-mix)
    example: GPU
outputs:
  - name: resource_group
    type: string
    description: Catalogue resource group
  - name: usage_unit
    type: string
    description: Unit the price applies to; statistics are computed per unit
  - name: usage_type
    type: string
    description: OnDemand, Preemptible, Commit1Yr, Commit3Yr and similar
  - name: description
    type: string
    description: SKU description
  - name: sku_id
    type: string
    description: SKU id, as it appears in the billing export
  - name: unit_price
    type: number
    description: List price per usage unit from the first pricing tier (units + nanos / 1e9)
  - name: currency_code
    type: string
    description: Currency of the prices, USD unless currencyCode is set
  - name: price_point
    type: integer
    description: Distinct price level in the group, 1 is the cheapest; tied SKUs share a level
  - name: price_cume_dist
    type: number
    description: Fraction of the group's SKUs priced at or below this one, 0 to 1
  - name: pct_of_group_avg
    type: number
    description: unit_price as a percentage of the group average
  - name: group_min_price
    type: number
    description: Lowest unit price in the group
  - name: group_max_price
    type: number
    description: Highest unit price in the group
  - name: group_avg_price
    type: number
    description: Mean unit price in the group
  - name: skus_in_group
    type: integer
    description: Number of priced SKUs in the group
cost:
  fan_out: none
  expensive: false
  notes: Reads the whole catalogue for the service in pages of 5,000; Compute Engine is about 34,000 SKUs and 25 seconds, and the group filter and statistics run client-side
related:
  - google/cloudbilling/skus-price-rank
  - google/cloudbilling/skus-usage-type-mix
  - google/cloudbilling/services-by-name
last_verified: "2026-12-10"
---

Shows where each priced SKU in one resource group sits against its peers on
the same usage unit: the group minimum, maximum, average and SKU count
alongside each row, the SKU's price as a percentage of the group average, its
cumulative distribution and its distinct price level. Use it to judge whether
a SKU or region is expensive for its kind, for example how one region's GPU
hour compares with the spread across all Compute Engine GPU SKUs.

## Query

```sql
SELECT
resource_group,
usage_unit,
usage_type,
description,
sku_id,
unit_price,
currency_code,
DENSE_RANK() OVER (PARTITION BY resource_group, usage_unit ORDER BY unit_price) as price_point,
ROUND(CUME_DIST() OVER (PARTITION BY resource_group, usage_unit ORDER BY unit_price), 4) as price_cume_dist,
ROUND(100.0 * unit_price / AVG(unit_price) OVER (PARTITION BY resource_group, usage_unit), 1) as pct_of_group_avg,
MIN(unit_price) OVER (PARTITION BY resource_group, usage_unit) as group_min_price,
MAX(unit_price) OVER (PARTITION BY resource_group, usage_unit) as group_max_price,
ROUND(AVG(unit_price) OVER (PARTITION BY resource_group, usage_unit), 9) as group_avg_price,
COUNT(*) OVER (PARTITION BY resource_group, usage_unit) as skus_in_group
FROM (
SELECT
skuId as sku_id,
description,
json_extract(category, '$.resourceGroup') as resource_group,
json_extract(category, '$.usageType') as usage_type,
json_extract(pricingInfo, '$[0].pricingExpression.usageUnit') as usage_unit,
json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.currencyCode') as currency_code,
ROUND(CAST(json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.units') AS REAL) + json_extract(pricingInfo, '$[0].pricingExpression.tieredRates[0].unitPrice.nanos') / 1e9, 9) as unit_price
FROM google.cloudbilling.skus
WHERE servicesId = '{{service_id}}'
) s
WHERE resource_group = '{{resource_group}}'
AND unit_price > 0
ORDER BY usage_unit, unit_price DESC;
```

## Notes

The WHERE clause filters before the window functions run, so every statistic
covers only the chosen resource group, and partitioning on usage_unit keeps
prices on different units apart (the Compute Engine GPU group, for example,
mixes per-hour GPU SKUs with per-GiB-month local SSD SKUs). Zero-priced SKUs
are excluded because they are not price points anyone pays per unit: about
a fifth of Compute Engine SKUs list at 0, mostly network ingress, Reserved
capacity SKUs and free licences, plus some commitment and spot SKUs. Drop the
unit_price > 0 predicate to include them, at the cost of a minimum of 0 and
a lower average. price_cume_dist is the share of the group priced at or below
the SKU (1.0 for the most expensive), price_point numbers distinct prices
from the cheapest so tied SKUs across regions share a level, and
pct_of_group_avg above 100 means the SKU costs more than the group mean. A
SKU price is units + nanos / 1e9; nanos alone drops the whole-unit part of
every price of 1 or more. unit_price is the first pricing tier, so for
volume-banded groups such as network egress it is the opening rate, not the
rate at volume. Resource group names differ per service and are case
sensitive; an unknown name returns no rows. Prices are public list prices in
USD unless currencyCode = 'EUR' (any ISO 4217 code) is added to the inner
WHERE clause. The catalogue needs no IAM permission, only the Cloud Billing
API enabled in the credentials' project.
