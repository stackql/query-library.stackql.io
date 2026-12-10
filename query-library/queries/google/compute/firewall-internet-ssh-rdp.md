---
title: VPC firewall rules open to the internet on SSH or RDP
description: Lists enabled ingress firewall rules that allow traffic from 0.0.0.0/0 or ::/0, with PASS/FAIL verdicts for CIS GCP Foundations controls 3.6 (SSH) and 3.7 (RDP).
verb: select
status: stable
providers: [google]
services: [compute]
tags: [google, gcp, compute, network, security, cspm, compliance, cis]
keywords: [firewall rules, open ssh, open rdp, internet exposure, cis benchmark, 0.0.0.0/0]
intent_keywords:
  - which firewall rules allow ssh from the internet
  - is rdp open to 0.0.0.0/0 in gcp
  - check gcp firewall rules against cis
  - find vpc firewall rules open to the world
auth: [GOOGLE_CREDENTIALS]
permissions: [compute.firewalls.list]
params:
  - name: project
    type: identifier
    required: true
    description: GCP project id
    example: stackql-demo
outputs:
  - name: name
    type: string
    description: Firewall rule name
  - name: network
    type: string
    description: VPC network URL; the network name is the last path segment
  - name: priority
    type: integer
    description: Rule priority, lower numbers take precedence
  - name: ip_protocol
    type: string
    description: Protocol of this allowed entry, tcp or all
  - name: ports
    type: string
    description: JSON array of allowed ports or ranges; null means every port for the protocol
  - name: source_ranges
    type: string
    description: JSON array of source CIDR ranges
  - name: cis_3_6_ssh
    type: string
    description: FAIL when port 22 is reachable from the internet, REVIEW when a port range needs checking, else PASS (CIS 3.6)
  - name: cis_3_7_rdp
    type: string
    description: FAIL when port 3389 is reachable from the internet, REVIEW when a port range needs checking, else PASS (CIS 3.7)
cost:
  fan_out: project
  expensive: false
  notes: One list call per project when swept org-wide
related:
  - google/compute/instances-by-zone
  - google/cloudresourcemanager/projects-by-parent
last_verified: "2026-11-30"
---

Finds the VPC firewall rules that expose SSH or RDP to the whole internet, the
checks behind CIS Google Cloud Platform Foundation Benchmark controls 3.6
(SSH access restricted from the internet) and 3.7 (RDP access restricted from
the internet). Each enabled ingress rule with a 0.0.0.0/0 or ::/0 source
returns one row per tcp or all entry in its allowed list, with a verdict for
each control.

## Query

```sql
SELECT
name,
network,
priority,
ip_protocol,
ports,
source_ranges,
CASE WHEN ip_protocol = 'all' OR ports IS NULL OR instr(ports, '"22"') > 0 THEN 'FAIL'
WHEN instr(ports, '-') > 0 THEN 'REVIEW' ELSE 'PASS' END as cis_3_6_ssh,
CASE WHEN ip_protocol = 'all' OR ports IS NULL OR instr(ports, '"3389"') > 0 THEN 'FAIL'
WHEN instr(ports, '-') > 0 THEN 'REVIEW' ELSE 'PASS' END as cis_3_7_rdp
FROM (
SELECT
name,
network,
direction,
disabled,
priority,
sourceRanges as source_ranges,
json_extract(json_each.value, '$.IPProtocol') as ip_protocol,
json_extract(json_each.value, '$.ports') as ports
FROM google.compute.firewalls, json_each(allowed)
WHERE project = '{{project}}'
) t
WHERE direction = 'INGRESS'
AND (source_ranges LIKE '%0.0.0.0/0%' OR source_ranges LIKE '%::/0%')
AND (disabled IS NULL OR disabled IN (0, 'false'))
AND ip_protocol IN ('all', 'tcp');
```

## Notes

The control numbers 3.6 and 3.7 are the same in CIS GCP Foundation versions
1.0 through 3.0, per the Security Command Center OPEN_SSH_PORT and
OPEN_RDP_PORT detector mappings. All filters sit in the outer query because a
predicate on a json_each expression in the same WHERE clause as the table
function is silently dropped, and the verdicts use instr rather than LIKE
because LIKE inside a CASE expression fails with unsupported scalar
comparison like (LIKE in the outer WHERE is fine). A missing ports key on a tcp entry means every
tcp port, so ports IS NULL counts as a failure, as does protocol all. Ports
are strings in the allowed list, either a single port or a range such as
20-30; the query matches single ports exactly and marks any rule carrying a
range as REVIEW rather than parsing the range, so check REVIEW rows by hand
(a range such as 0-65535 is a failure). Rules that name the protocol by
number (6 for tcp) are not matched by the tcp filter. Deny rules, egress rules
and rules scoped by source tags or service accounts only are outside this
check, and a higher-priority deny rule can still block traffic a FAIL row
allows, so confirm effective reachability before remediating. Rows with PASS
on both controls are still internet-facing on other ports and worth
reviewing. Firewall listing is per project; iterate the projects from
google/cloudresourcemanager/projects-by-parent for an org-wide sweep.
