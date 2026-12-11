---
title: Cloudflare DNSSEC status and signing algorithm per zone
description: Inventories the zones a token can read with DNSSEC status and, where signing is configured, the DNSSEC algorithm, key type, digest algorithm and key tag, classified against the CNSA tables.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [cloudflare]
services: [dns, zones]
tags: [cloudflare, dns, zones, security, cspm, compliance, network, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, dnssec, dns signing, algorithm 13, ECDSAP256SHA256, ds record, key tag, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - which cloudflare zones have dnssec enabled
  - crypto inventory of cloudflare dnssec
  - what dnssec algorithm does cloudflare use for my zones
  - list dnssec status for all cloudflare zones
  - which cloudflare zones are not signed
auth: [CLOUDFLARE_API_TOKEN]
params: []
outputs:
  - name: provider
    type: string
    description: Always cloudflare; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Zone id
  - name: location
    type: string
    description: Zone name
  - name: state
    type: string
    description: DNSSEC status - active, pending, disabled, pending-disabled or error
  - name: algorithm_raw
    type: string
    description: DNSSEC algorithm number as reported, for example 13; null when signing is not configured
  - name: key_type
    type: string
    description: Algorithm mnemonic as reported, for example ECDSAP256SHA256; null when signing is not configured
  - name: digest_algorithm
    type: string
    description: Digest algorithm of the DS record, for example SHA256; null when signing is not configured
  - name: key_tag
    type: integer
    description: Key tag of the signing key; null when signing is not configured
  - name: flags
    type: integer
    description: DNSKEY flags; null when signing is not configured
  - name: modified_on
    type: string
    description: Time the DNSSEC configuration last changed; null when never configured
  - name: algorithm
    type: string
    description: EC for algorithm 13; null otherwise
  - name: elliptic_curve
    type: string
    description: P-256 for algorithm 13; null otherwise
  - name: crypto_class
    type: string
    description: classical-public-key for algorithm 13; review when the algorithm is null (zone not signed) or not recognised
  - name: cnsa_suite
    type: string
    description: not-listed for algorithm 13; review when the algorithm is null or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One zones list call plus one DNSSEC call per zone
related:
  - cloudflare/zones/tls-settings-crypto-inventory
  - cloudflare/ssl/certificate-packs-crypto-inventory
  - google/dns/managed-zones-dnssec-crypto-inventory
---

Inventories the DNSSEC configuration of every zone a Cloudflare token can
read. A signed zone carries public-key signatures on every answer, so its
signing algorithm belongs in a cryptographic inventory; an unsigned zone is
listed so the gap is visible.

## Query

```sql
SELECT
'cloudflare' as provider,
'related-crypto-material' as asset_type,
z.id as asset_id,
z.name as location,
d.status as state,
d.algorithm as algorithm_raw,
d.key_type,
d.digest_algorithm,
d.key_tag,
d.flags,
d.modified_on,
CASE
WHEN d.algorithm = '13' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN d.algorithm = '13' THEN 'P-256'
ELSE NULL END as elliptic_curve,
CASE
WHEN d.algorithm = '13' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN d.algorithm = '13' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM cloudflare.zones.zones z
INNER JOIN cloudflare.dns.dnssec d ON d.zone_id = z.id;
```

## Notes

The query joins the zone list to each zone's DNSSEC record, one call per zone.
The Cloudflare DNSSEC documentation calls algorithm 13 its preferred choice
and equates it with ECDSA Curve P-256 with SHA-256, so algorithm 13 is mapped
to EC on P-256, which is classical-public-key. cnsa_suite says only whether
the algorithm and parameter are listed in the appendix of the NSA
Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
P-256 is in neither table, so algorithm 13 is not-listed. Every other row is
review: a zone with DNSSEC disabled returns a null algorithm and is listed
with review so an unsigned zone is never read as a pass, and an algorithm
number this entry does not recognise is review too. The digest algorithm is
reported and not judged. The other Cloudflare entries in this pack use the
same zone join, and there a zone the token could not read answered 403, which
was logged to stderr while the zone was left out of the result with a clean
exit. That was not observed for the DNSSEC resource, which answered for every
zone in verification, so compare the zones returned with the zone list before
treating the result as complete. Not visible here: the DS record actually
published at the registrar, multi-signer and presigned setups in which another
provider holds keys, zones hosted elsewhere, and resolver-side validation. The
Cloudflare API documentation describes the status as based on the desired
state and the presence of the necessary records, so a pending zone is not an
active one; read the state column before treating a zone as signed and
validating. Live verification covered seven zones: six with DNSSEC disabled,
which return review, and one enabled and pending, which returned algorithm 13
with key type ECDSAP256SHA256. Verified with stackql v1.2.1028 and cloudflare
provider v26.07.00424.
