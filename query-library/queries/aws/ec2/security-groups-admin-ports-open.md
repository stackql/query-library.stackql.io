---
title: Security group rules open to the internet on SSH or RDP
description: Lists ingress security group rules in a region that allow 0.0.0.0/0 or ::/0 to remote administration ports 22 or 3389, the CIS AWS Foundations Benchmark security group findings.
verb: select
status: stable
providers: [aws]
services: [ec2]
tags: [aws, ec2, security, cspm, compliance, cis, network]
keywords: [security group, open ssh, open rdp, 0.0.0.0/0, internet exposure, remote administration ports]
intent_keywords:
  - which security groups allow ssh from anywhere
  - find security groups open to the internet on rdp
  - check security groups against cis
  - security group rules allowing 0.0.0.0/0 on port 22
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["ec2:DescribeSecurityGroupRules"]
params:
  - name: region
    type: identifier
    required: true
    description: Region to scan; security groups are regional
    example: ap-southeast-2
outputs:
  - name: group_id
    type: string
    description: Security group the rule belongs to
  - name: security_group_rule_id
    type: string
    description: Rule identifier
  - name: ip_protocol
    type: string
    description: tcp, udp, or -1 for all protocols
  - name: from_port
    type: integer
    description: Start of the port range, -1 for all
  - name: to_port
    type: integer
    description: End of the port range, -1 for all
  - name: cidr_ipv_4
    type: string
    description: IPv4 source range when the rule is IPv4
  - name: cidr_ipv_6
    type: string
    description: IPv6 source range when the rule is IPv6
  - name: description
    type: string
    description: Rule description
  - name: cis_control
    type: string
    description: 5.2 for an IPv4 finding, 5.3 for an IPv6 finding (CIS v3.0.0)
cost:
  fan_out: region
  expensive: false
  notes: One paginated describe call per region
related:
  - aws/ec2/regions-enabled
last_verified: "2026-11-30"
---

Returns every ingress rule in a region that exposes a remote administration
port (22 or 3389) to the whole internet. Each row is a finding against CIS
AWS Foundations Benchmark v3.0.0 control 5.2 (IPv4, 0.0.0.0/0) or 5.3 (IPv6,
::/0); an empty result means the region passes both controls.

## Query

```sql
SELECT
group_id,
security_group_rule_id,
ip_protocol,
from_port,
to_port,
cidr_ipv_4,
cidr_ipv_6,
description,
CASE WHEN cidr_ipv_4 = '0.0.0.0/0' THEN '5.2' ELSE '5.3' END as cis_control
FROM aws.ec2.security_group_rules
WHERE region = '{{region}}'
AND is_egress IN (0, 'false')
AND (cidr_ipv_4 = '0.0.0.0/0' OR cidr_ipv_6 = '::/0')
AND ip_protocol IN ('tcp', 'udp', '-1', '6', '17')
AND (
ip_protocol = '-1'
OR (from_port <= 22 AND to_port >= 22)
OR (from_port <= 3389 AND to_port >= 3389)
);
```

## Notes

The port and protocol logic mirrors the AWS Security Hub controls EC2.53 and
EC2.54 (mapped to CIS v3.0.0 5.2 and 5.3, and to v5.0.0 5.3 and 5.4): a rule
fails when it allows TCP, UDP or all protocols from 0.0.0.0/0 or ::/0 and its
port range covers 22 or 3389. Protocol -1 means all traffic and reports -1
for both ports, so it is matched on protocol alone. ICMP rules are excluded
because their port fields carry ICMP type and code, not ports. Rules that
reference a prefix list or another security group are not internet-wide by
construction and are not returned; a managed prefix list that contains
0.0.0.0/0 would need a separate check. Sweep every enabled region (see
aws/ec2/regions-enabled) for an account-wide result. To find what is
attached to a flagged group, look up network interfaces by group_id.
