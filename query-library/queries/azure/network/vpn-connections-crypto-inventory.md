---
title: VPN gateway connections with IKE version and IPsec policy
description: Inventories the virtual network gateway connections in a resource group with connection type, IKE version, status and any custom IPsec policy, including its Diffie-Hellman and PFS groups.
verb: select
status: draft
providers: [azure]
services: [network]
tags: [azure, network, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ipsec, ike, ikev2, diffie-hellman, dh group, pfs, vpn gateway, site-to-site vpn, key exchange, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of azure vpn connections
  - which diffie-hellman groups do my azure vpn connections use
  - list azure vpn gateway connections and their ipsec policies
  - which azure vpn connections still use ikev1
  - what key exchange do my azure vpn tunnels use
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: ["Microsoft.Network/connections/read"]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Subscription that holds the connections
    example: 00000000-0000-0000-0000-000000000000
  - name: resource_group_name
    type: string
    required: true
    description: Resource group whose virtual network gateway connections are inventoried
    example: my-resource-group
outputs:
  - name: provider
    type: string
    description: Always azure; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Resource id of the connection
  - name: location
    type: string
    description: Azure region of the connection
  - name: protocol_type
    type: string
    description: ipsec for the IPsec and Vnet2Vnet connection types; null for ExpressRoute, VPNClient and any other type
  - name: name
    type: string
    description: Connection name
  - name: connection_type
    type: string
    description: Connection type as reported, for example IPsec, Vnet2Vnet or ExpressRoute
  - name: versions_raw
    type: string
    description: Connection protocol - IKEv2 or IKEv1
  - name: state
    type: string
    description: Connection status as reported
  - name: key_exchange_raw
    type: string
    description: IKE phase 1 Diffie-Hellman group of the custom IPsec policy, for example DHGroup14 or ECP384; null when the connection uses the default policy
  - name: pfs_raw
    type: string
    description: IKE phase 2 PFS group of the custom IPsec policy; null when the connection uses the default policy
  - name: ipsec_policies
    type: string
    description: The custom IPsec policy as returned (encryption, integrity, DH and PFS groups, lifetimes); null or empty on the default policy
  - name: crypto_class
    type: string
    description: classical-public-key when the custom policy names a recognised Diffie-Hellman group; review when there is no custom policy or the group is None or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One connections list call for the resource group
related:
  - azure/network/application-gateways-crypto-inventory
  - aws/ec2/vpn-connections-crypto-inventory
  - google/compute/vpn-tunnels-crypto-inventory
---

Inventories the virtual network gateway connections in one resource group with
the IKE version each one runs and, where a custom IPsec policy is set, the
Diffie-Hellman and PFS groups it is limited to. It finds the IPsec tunnels and
puts their key exchange settings in front of a reviewer.

## Query

```sql
SELECT
'azure' as provider,
'protocol' as asset_type,
id as asset_id,
location,
CASE
WHEN connection_type = 'IPsec' OR connection_type = 'Vnet2Vnet' THEN 'ipsec'
ELSE NULL END as protocol_type,
name,
connection_type,
connection_protocol as versions_raw,
connection_status as state,
json_extract(ipsec_policies, '$[0].dhGroup') as key_exchange_raw,
json_extract(ipsec_policies, '$[0].pfsGroup') as pfs_raw,
ipsec_policies,
CASE
WHEN json_extract(ipsec_policies, '$[0].dhGroup') = 'DHGroup1' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'DHGroup2' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'DHGroup14' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'DHGroup2048' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'DHGroup24' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'ECP256' OR json_extract(ipsec_policies, '$[0].dhGroup') = 'ECP384' THEN 'classical-public-key'
ELSE 'review' END as crypto_class
FROM azure.network.virtual_network_gateway_connections
WHERE subscription_id = '{{subscription_id}}'
AND resource_group_name = '{{resource_group_name}}';
```

## Notes

Connections are listed per resource group, and the list holds every connection
type in the provider schema: IPsec, Vnet2Vnet, ExpressRoute and VPNClient.
protocol_type is ipsec for the first two, which the Azure VPN Gateway
documentation describes as tunnels using IPsec/IKE, and null for the others,
which this entry does not describe. The Diffie-Hellman group is read from the
first custom IPsec policy on the connection. The provider schema names eight
values for it: None, DHGroup1, DHGroup2, DHGroup14, DHGroup2048, DHGroup24,
ECP256 and ECP384. The seven named groups are classical Diffie-Hellman groups,
so a connection that names one is classical-public-key and in scope for
post-quantum migration; a connection with no custom policy runs on Azure's
default proposals, which the control plane does not list, and is review, as is
a group of None or a value this entry does not recognise. Which classical
group matters too - the NSA Cybersecurity Advisory Immediate Actions to Push
Toward Post-Quantum (PP-26-4956, version 1.0, December 2026) names deprecated
Diffie-Hellman groups among the things an inventory should look for - so read
key_exchange_raw and pfs_raw. The shared key and authorization key columns of
the resource are deliberately not selected. Not visible here: the
configuration of the on-premises device, which proposal a tunnel negotiated,
point-to-site VPN configuration on the gateway itself, Virtual WAN VPN sites
(different resources), and ExpressRoute encryption. Status is draft: the query
executed cleanly against a live subscription, but the call returned an empty
list because the subscription holds no resource of this kind, so the call path
is verified and no value was observed; the values the CASE branches on come
from the provider schema. The JSON paths into ipsec_policies use the property
names of the Azure REST API and have not been observed through the provider.
Written against stackql v1.2.1028 and azure provider v26.07.00420.
