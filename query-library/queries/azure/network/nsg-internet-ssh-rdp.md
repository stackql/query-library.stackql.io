---
title: Azure NSG rules allowing SSH or RDP from the internet
description: Lists inbound allow rules in every network security group in a subscription whose source is the internet, flagging rules that expose SSH (22) or RDP (3389) per the CIS Microsoft Azure Foundations Benchmark networking controls.
verb: select
status: draft
providers: [azure]
services: [network]
tags: [azure, network, nsg, security, cspm, compliance, cis]
keywords: [network security group, open ssh, open rdp, internet exposure, inbound rules, cis benchmark]
intent_keywords:
  - which nsgs allow ssh from the internet
  - find rdp open to the internet in azure
  - check network security groups against cis
  - nsg rules open to 0.0.0.0/0
  - is port 22 or 3389 exposed in my subscription
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: [Microsoft.Network/networkSecurityGroups/read]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Azure subscription id (GUID)
    example: 00000000-0000-0000-0000-000000000000
outputs:
  - name: nsg_name
    type: string
    description: Network security group name
  - name: location
    type: string
    description: Region
  - name: nsg_id
    type: string
    description: Full NSG resource id, which carries the resource group name
  - name: rule_name
    type: string
    description: Security rule name
  - name: priority
    type: integer
    description: Rule priority; lower numbers are evaluated first
  - name: protocol
    type: string
    description: Tcp, Udp, Icmp, Esp, Ah or *
  - name: source_address_prefix
    type: string
    description: Single source prefix; null when the rule uses source_address_prefixes
  - name: source_address_prefixes
    type: array
    description: Multiple source prefixes, when used
  - name: destination_port_range
    type: string
    description: Single port, range (a-b) or *; null when the rule uses destination_port_ranges
  - name: destination_port_ranges
    type: array
    description: Multiple destination ports or ranges, when used
  - name: ssh_rdp_exposure
    type: string
    description: EXPOSED when the rule matches 22, 3389 or all ports; CHECK_RANGE when it uses a port range that must be inspected; NO otherwise
cost:
  fan_out: subscription
  expensive: false
  notes: One list call per subscription when swept tenant-wide
related:
  - azure/network/vnet-subnet-provision
  - azure/compute/vms-by-subscription
---

Finds every inbound allow rule, across all network security groups in a
subscription, whose source is the internet, and flags the rules that expose
SSH (22) or RDP (3389). These are the CIS Microsoft Azure Foundations
Benchmark networking controls requiring that SSH and RDP access from the
internet is evaluated and restricted. One list call returns every NSG with
its rules embedded; the rules array is exploded in a subquery.

## Query

```sql
SELECT
nsg_name,
location,
nsg_id,
rule_name,
priority,
protocol,
source_address_prefix,
source_address_prefixes,
destination_port_range,
destination_port_ranges,
CASE
WHEN destination_port_range = '*' OR destination_port_range = '22' OR destination_port_range = '3389' THEN 'EXPOSED'
WHEN instr(destination_port_ranges, '"22"') > 0 OR instr(destination_port_ranges, '"3389"') > 0 THEN 'EXPOSED'
WHEN instr(destination_port_range, '-') > 0 OR instr(destination_port_ranges, '-') > 0 THEN 'CHECK_RANGE'
ELSE 'NO'
END as ssh_rdp_exposure
FROM (
SELECT
n.name as nsg_name,
n.location,
n.id as nsg_id,
json_extract(json_each.value, '$.name') as rule_name,
json_extract(json_each.value, '$.properties.priority') as priority,
json_extract(json_each.value, '$.properties.access') as access,
json_extract(json_each.value, '$.properties.direction') as direction,
json_extract(json_each.value, '$.properties.protocol') as protocol,
json_extract(json_each.value, '$.properties.sourceAddressPrefix') as source_address_prefix,
json_extract(json_each.value, '$.properties.sourceAddressPrefixes') as source_address_prefixes,
json_extract(json_each.value, '$.properties.destinationPortRange') as destination_port_range,
json_extract(json_each.value, '$.properties.destinationPortRanges') as destination_port_ranges
FROM azure.network.network_security_groups n, json_each(n.security_rules)
WHERE n.subscription_id = '{{subscription_id}}'
) t
WHERE access = 'Allow'
AND direction = 'Inbound'
AND protocol IN ('Tcp', '*')
AND (
source_address_prefix IN ('*', '0.0.0.0', '0.0.0.0/0', 'Internet', 'Any')
OR source_address_prefixes LIKE '%"0.0.0.0/0"%'
OR source_address_prefixes LIKE '%"Internet"%'
OR source_address_prefixes LIKE '%"*"%'
);
```

## Notes

Filtering by subscription_id alone routes to the subscription-wide list
operation. Each element of security_rules keeps the ARM shape, with the rule
settings nested under properties, hence the $.properties paths. The rule
filters sit in the outer query on purpose: a predicate on a json_each
expression in the same WHERE clause as the table function is silently
dropped. The table is aliased because json_each also exposes an id column,
and an unqualified id is rejected as ambiguous. The CASE uses OR chains
and instr because stackql rejects IN lists and LIKE inside a CASE in the
SELECT list (unsupported scalar comparison); both are accepted in the WHERE
clause. Only custom rules (security_rules) are inspected; the platform
default rules are returned separately in default_security_rules. A rule
using a port range such as 20-25 returns
CHECK_RANGE rather than EXPOSED, so confirm whether the range covers 22 or
3389 before reporting it. A finding is a candidate, not proof of exposure:
an NSG only filters traffic for the subnets and network interfaces it is
associated with, a higher-priority deny rule can shadow the allow, and the
target still needs a public IP or load balancer path to be reachable. The
resource group name is the segment after resourceGroups in nsg_id. An empty
result means no NSG in the subscription has an internet-sourced inbound allow
rule.
