---
title: Cloud DNS zones with DNSSEC state and signing key specs
description: Inventories Cloud DNS managed zones in a project with DNSSEC state, the configured key signing and zone signing key algorithms and lengths, and the denial-of-existence mode.
verb: select
status: draft
providers: [google]
services: [dns]
tags: [google, dns, security, cspm, compliance, network, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, dnssec, dns signing, key signing key, zone signing key, rsasha256, ecdsap256sha256, cloud dns, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of google cloud dns dnssec
  - which cloud dns zones have dnssec enabled
  - what dnssec algorithm do my google dns zones use
  - list cloud dns zones and their dnssec key specs
  - which dns zones sign with rsa
auth: [GOOGLE_CREDENTIALS]
permissions: ["dns.managedZones.list"]
params:
  - name: project
    type: identifier
    required: true
    description: Project whose Cloud DNS managed zones are inventoried
    example: stackql-demo
outputs:
  - name: provider
    type: string
    description: Always google; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Managed zone name
  - name: dns_name
    type: string
    description: DNS name of the zone
  - name: visibility
    type: string
    description: public or private
  - name: state
    type: string
    description: DNSSEC state - on, off or transfer; null when DNSSEC was never configured
  - name: key_specs_raw
    type: string
    description: Configured key specs as a JSON list, each with keyType (keySigning or zoneSigning), algorithm and keyLength; null when DNSSEC was never configured
  - name: non_existence
    type: string
    description: Denial-of-existence mode - nsec or nsec3; null when DNSSEC was never configured
  - name: creation_date
    type: string
    description: Zone creation time in UTC
  - name: crypto_class
    type: string
    description: classical-public-key when DNSSEC is on or in transfer; review when it is off, not configured or in a state not recognised
  - name: cnsa_suite
    type: string
    description: Always review; a zone has two key specs, returned raw in key_specs_raw, and this entry does not classify them
cost:
  fan_out: project
  expensive: false
  notes: One managed zones list call for the project, paginated
related:
  - google/cloudkms/crypto-keys-crypto-inventory
  - cloudflare/dns/dnssec-crypto-inventory
  - google/compute/https-proxies-crypto-inventory
---

Inventories the Cloud DNS managed zones in one project with their DNSSEC state
and the signing key specifications configured on each zone. A signed zone
carries public-key signatures on every answer, so its key algorithms belong in
a cryptographic inventory; an unsigned zone is listed so the gap is visible.

## Query

```sql
SELECT
'google' as provider,
'related-crypto-material' as asset_type,
name as asset_id,
dnsName as dns_name,
visibility,
json_extract(dnssecConfig, '$.state') as state,
json_extract(dnssecConfig, '$.defaultKeySpecs') as key_specs_raw,
json_extract(dnssecConfig, '$.nonExistence') as non_existence,
creationTime as creation_date,
CASE
WHEN json_extract(dnssecConfig, '$.state') = 'on' OR json_extract(dnssecConfig, '$.state') = 'transfer' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
'review' as cnsa_suite
FROM google.dns.managed_zones
WHERE project = '{{project}}';
```

## Notes

The five DNSSEC algorithms in the provider schema for Cloud DNS (rsasha1,
rsasha256, rsasha512, ecdsap256sha256 and ecdsap384sha384) are all RSA or
elliptic curve signature algorithms, so a zone with DNSSEC on or in transfer
is classical-public-key whatever its key specs. Every other row is review: a
zone with DNSSEC off or never configured has no signing key, and is listed
with review so an unsigned or unrecognised zone is never read as a pass.
cnsa_suite is review on every row because a zone has two key specs and they
are returned raw; read the algorithm and keyLength of each from key_specs_raw
(ECDSA on P-384 and RSA of 3072 bits or more are the entries in Table II of
the NSA Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026)). key_specs_raw is the configuration
applied when keys are generated; the keys actually in service, with algorithm,
length, key tag and active flag, are listed per zone by google.dns.dns_keys,
which returned 404 for the unsigned private zone in verification. A zone that
was never configured for DNSSEC shows a null state. Not visible here: the DS
record at the registrar or parent zone, zones hosted with another DNS
provider, and resolver-side DNSSEC validation. Status is draft: an earlier run
returned a row for a private zone with no DNSSEC configuration, so the call
and columns are verified, but no DNSSEC state or key spec was observed, and
the last run returned zero rows because the verification project no longer
holds a managed zone. Run with stackql v1.2.1028 and google provider
v26.08.00446.
