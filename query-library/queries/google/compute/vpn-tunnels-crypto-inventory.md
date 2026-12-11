---
title: Cloud VPN tunnels with IKE version and Diffie-Hellman groups
description: Inventories Cloud VPN tunnels in a project across all regions with IKE version, status, gateways and any configured cipher suite, including the phase 1 Diffie-Hellman and phase 2 PFS groups.
verb: select
status: draft
providers: [google]
services: [compute]
tags: [google, compute, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ipsec, ike, ikev2, diffie-hellman, dh group, pfs, cloud vpn, vpn tunnel, key exchange, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of google cloud vpn tunnels
  - which diffie-hellman groups do my google vpn tunnels use
  - list cloud vpn tunnels and their ike version
  - which google vpn tunnels still use ikev1
  - what key exchange do my cloud vpn tunnels use
auth: [GOOGLE_CREDENTIALS]
permissions: ["compute.vpnTunnels.list"]
params:
  - name: project
    type: identifier
    required: true
    description: Project whose Cloud VPN tunnels are inventoried
    example: stackql-demo
outputs:
  - name: provider
    type: string
    description: Always google; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Self link of the VPN tunnel
  - name: location
    type: string
    description: Region URL of the tunnel
  - name: protocol_type
    type: string
    description: Always ipsec
  - name: name
    type: string
    description: VPN tunnel name
  - name: versions_raw
    type: integer
    description: IKE version of the tunnel - 1 or 2
  - name: state
    type: string
    description: Tunnel status as reported, for example ESTABLISHED
  - name: peer_ip
    type: string
    description: IP address of the peer VPN gateway
  - name: vpn_gateway
    type: string
    description: HA VPN gateway URL; null for a Classic VPN tunnel
  - name: target_vpn_gateway
    type: string
    description: Classic VPN gateway URL; null for an HA VPN tunnel
  - name: key_exchange_raw
    type: string
    description: Configured phase 1 Diffie-Hellman groups as a JSON list; null when the tunnel uses the default cipher order
  - name: pfs_raw
    type: string
    description: Configured phase 2 PFS groups as a JSON list; null when the tunnel uses the default cipher order
  - name: cipher_suite
    type: string
    description: The full configured cipher suite (encryption, integrity, PRF, DH, PFS) as returned; null on defaults
  - name: crypto_class
    type: string
    description: Always classical-public-key; every key exchange group Cloud VPN documents is a classical Diffie-Hellman group
cost:
  fan_out: project
  expensive: false
  notes: One aggregated list call for the project, paginated
related:
  - google/compute/https-proxies-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
  - aws/ec2/vpn-connections-crypto-inventory
---

Inventories the Cloud VPN tunnels in one project across all regions with the
IKE version each one runs and, where a cipher suite has been configured, the
Diffie-Hellman groups it is limited to. It finds the IPsec tunnels and puts
their key exchange settings in front of a reviewer.

## Query

```sql
SELECT
'google' as provider,
'protocol' as asset_type,
selfLink as asset_id,
region as location,
'ipsec' as protocol_type,
name,
ikeVersion as versions_raw,
status as state,
peerIp as peer_ip,
vpnGateway as vpn_gateway,
targetVpnGateway as target_vpn_gateway,
json_extract(cipherSuite, '$.phase1.dh') as key_exchange_raw,
json_extract(cipherSuite, '$.phase2.pfs') as pfs_raw,
cipherSuite as cipher_suite,
'classical-public-key' as crypto_class
FROM google.compute.vpn_tunnels
WHERE project = '{{project}}';
```

## Notes

crypto_class is a constant, and its basis is documentation and not a per-row
value: the Cloud VPN supported IKE ciphers reference, as read in December
2026, lists only classical Diffie-Hellman groups for phase 1 and for PFS (the
modp groups 2, 5, 14, 15, 16 and 18 and their subgroup variants, ecp_256,
ecp_384, ecp_521 and curve_25519) and no post-quantum or hybrid key exchange,
so every tunnel is in scope for post-quantum migration. Which classical group
matters too - the NSA Cybersecurity Advisory Immediate Actions to Push Toward
Post-Quantum (PP-26-4956, version 1.0, December 2026) names deprecated
Diffie-Hellman groups among the things an inventory should look for - and that
is what key_exchange_raw and pfs_raw are for. They are populated only when a
cipher suite has been configured on the tunnel; a tunnel on defaults proposes
Google's default cipher order, returns nulls there, and negotiates whichever
group the peer accepts. If Google adds a post-quantum group this constant
becomes stale and the entry needs revisiting. The shared secret columns of the
resource are deliberately not selected. Not visible here: the configuration of
the peer gateway, which proposal a tunnel negotiated, Cloud Interconnect and
MACsec, and VPN software on instances. Status is draft: the query executed
cleanly with zero rows because the verification project has no VPN tunnels, so
the cipher suite shape rests on the provider schema. Run with stackql
v1.2.1028 and google provider v26.08.00446.
