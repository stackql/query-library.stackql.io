---
title: Site-to-Site VPN connections with IPsec tunnel options
description: Inventories Site-to-Site VPN connections in a region with their gateways, state and the raw tunnel options that carry IKE versions and Diffie-Hellman groups, for manual key exchange review.
verb: select
status: draft
providers: [aws]
services: [ec2]
tags: [aws, ec2, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ipsec, ike, ikev2, diffie-hellman, dh group, site-to-site vpn, vpn tunnel, key exchange, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of aws vpn connections
  - which diffie-hellman groups do my aws vpn tunnels use
  - list site-to-site vpn connections and their ipsec options
  - which vpn tunnels still allow ikev1
  - what key exchange do my aws vpn tunnels use
auth: [AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY]
permissions: ["ec2:DescribeVpnConnections"]
params:
  - name: region
    type: identifier
    required: true
    description: Region whose Site-to-Site VPN connections are inventoried
    example: us-east-1
outputs:
  - name: provider
    type: string
    description: Always aws; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: VPN connection id
  - name: location
    type: string
    description: Region the VPN connection lives in
  - name: protocol_type
    type: string
    description: Always ipsec
  - name: state
    type: string
    description: pending, available, deleting or deleted
  - name: type
    type: string
    description: VPN connection type, ipsec.1
  - name: category
    type: string
    description: VPN or VPN-Classic
  - name: customer_gateway_id
    type: string
    description: Customer gateway on the remote side
  - name: vpn_gateway_id
    type: string
    description: Virtual private gateway on the AWS side; null when a transit gateway is used
  - name: transit_gateway_id
    type: string
    description: Transit gateway on the AWS side; null when a virtual private gateway is used
  - name: key_exchange_raw
    type: string
    description: The connection's options as returned, including per-tunnel IKE versions and phase 1 and phase 2 Diffie-Hellman group numbers
  - name: crypto_class
    type: string
    description: Always review; the tunnel options are returned raw and not classified
cost:
  fan_out: region
  expensive: false
  notes: One DescribeVpnConnections call for the region
related:
  - aws/elbv2/listeners-crypto-inventory
  - aws/kms/keys-crypto-inventory
  - aws/ec2/regions-enabled
---

Inventories the Site-to-Site VPN connections in one region and returns the
tunnel options that govern their IPsec key exchange. The options are returned
as the API reports them and are deliberately not classified: this entry finds
the tunnels and puts the IKE and Diffie-Hellman settings in front of a
reviewer.

## Query

```sql
SELECT
'aws' as provider,
'protocol' as asset_type,
vpn_connection_id as asset_id,
region as location,
'ipsec' as protocol_type,
state,
type,
category,
customer_gateway_id,
vpn_gateway_id,
transit_gateway_id,
options as key_exchange_raw,
'review' as crypto_class
FROM aws.ec2.vpn_connections
WHERE region = '{{region}}';
```

## Notes

key_exchange_raw is the options field of the connection. For each tunnel it
carries the permitted IKE versions (ikev1, ikev2), the phase 1 and phase 2
encryption and integrity algorithms and the Diffie-Hellman group numbers; the
EC2 API reference gives 2 and 14 to 24 as the valid phase 1 groups and 2, 5
and 14 to 24 for phase 2, and adds additional key exchange settings for IKEv2.
crypto_class is review on every row, by design: the nested shape of the
options has not been observed through the provider, so the entry does not
extract or judge the groups, and a constant review cannot be mistaken for a
pass. Read the group numbers by hand - the NSA Cybersecurity Advisory
Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0,
December 2026) names deprecated Diffie-Hellman groups among the things an
inventory should look for, and every classical group is in scope for
post-quantum migration. Not visible here: the configuration of the customer
gateway device at the other end, which proposal a tunnel actually negotiated,
pre-shared keys and tunnel certificates, Client VPN endpoints (a different
resource), and VPN software running on instances. Status is draft: the query
executed cleanly with zero rows because the verification account has no VPN
connections. Run with stackql v1.2.1028 and aws provider v26.08.00444.
