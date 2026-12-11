---
title: Cloudflare zone TLS floor and TLS 1.3 setting per zone
description: Inventories the zones a token can read with each zone's minimum TLS version and TLS 1.3 setting for visitor connections, and whether hybrid post-quantum key agreement is on offer.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [cloudflare]
services: [zones]
tags: [cloudflare, zones, security, cspm, compliance, encryption, network, inventory, crypto-inventory, crypto-protocols]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ML-KEM, hybrid key agreement, X25519MLKEM768, tls 1.3, minimum tls version, edge, zone settings, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which cloudflare zones still allow tls 1.0
  - crypto inventory of cloudflare zone tls settings
  - is tls 1.3 enabled on my cloudflare zones
  - do my cloudflare zones offer post-quantum key agreement
  - what is the minimum tls version on each cloudflare zone
auth: [CLOUDFLARE_API_TOKEN]
params: []
outputs:
  - name: provider
    type: string
    description: Always cloudflare; lets results stack with other families
  - name: asset_type
    type: string
    description: Always protocol, the CycloneDX CBOM asset type for protocol configurations
  - name: asset_id
    type: string
    description: Zone id
  - name: location
    type: string
    description: Zone name
  - name: protocol_type
    type: string
    description: Always tls
  - name: min_version
    type: string
    description: Minimum TLS version visitors may use, the zone's min_tls_version setting - 1.0, 1.1, 1.2 or 1.3
  - name: tls_1_3
    type: string
    description: The zone's tls_1_3 setting - on, off or zrt (on with 0-RTT)
  - name: crypto_class
    type: string
    description: hybrid when TLS 1.3 is on or zrt, classical-public-key when it is off, review when the setting is null or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One zones list call plus up to two zone setting calls per zone
related:
  - cloudflare/ssl/certificate-packs-crypto-inventory
  - cloudflare/dns/dnssec-crypto-inventory
  - aws/cloudfront/distribution-crypto-inventory
---

Inventories the zones a Cloudflare token can read with the two zone settings
that govern visitor-facing TLS: the minimum protocol version and whether TLS
1.3 is enabled. Together they say how old a protocol a visitor may use and
whether the zone offers Cloudflare's hybrid post-quantum key agreement.

## Query

```sql
SELECT
'cloudflare' as provider,
'protocol' as asset_type,
z.id as asset_id,
z.name as location,
'tls' as protocol_type,
m.value as min_version,
t.value as tls_1_3,
CASE
WHEN t.value = 'on' OR t.value = 'zrt' THEN 'hybrid'
WHEN t.value = 'off' THEN 'classical-public-key'
ELSE 'review' END as crypto_class
FROM cloudflare.zones.zones z
INNER JOIN cloudflare.zones.settings m ON m.zone_id = z.id AND m.setting_id = 'min_tls_version'
INNER JOIN cloudflare.zones.settings t ON t.zone_id = z.id AND t.setting_id = 'tls_1_3';
```

## Notes

The query joins the zone list to the zone settings resource twice, once for
the min_tls_version setting and once for tls_1_3, so each zone costs two
setting calls. crypto_class follows the Cloudflare post-quantum documentation,
which states that all websites and APIs served through Cloudflare over TLS 1.3
support post-quantum hybrid key agreement (X25519MLKEM768) and that it is only
supported on TLS 1.3 based protocols. So a zone with tls_1_3 set to on or zrt
is hybrid, a zone with it off is classical-public-key, and a null or
unrecognised value is review, never a passing value. hybrid means the hybrid
key agreement is offered, not that a given visitor negotiates it - that
depends on the client, and a zone with a floor below 1.3 also accepts
connections that use a classical key agreement. HTTP/3 also runs on TLS 1.3
and its zone setting is not read here. No CNSA verdict is given: the NSA
Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026) names TLS 1.3 as the target, with TLS
1.2 under CNSA 1.0 where 1.3 is not possible, and points to RFC 10024 for
hybrid key exchange without naming a group. A zone the token cannot read this
data for answers 403, which is logged to stderr while the zone is left out of
the result with a clean exit, so compare the zones returned with the zone list
before treating the result as complete. Not visible here: per-hostname TLS
settings that override the zone, the cipher suite list, the connection from
Cloudflare to the origin (automatic key exchange and its compliance
requirements are not exposed by the provider), Cloudflare Tunnel, and which
key agreement a connection negotiated. Live verification covered seven zones,
all with a floor of 1.0 and TLS 1.3 on. Verified with stackql v1.2.1028 and
cloudflare provider v26.07.00424.
