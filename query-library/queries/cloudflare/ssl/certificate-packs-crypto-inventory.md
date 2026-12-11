---
title: Cloudflare edge certificates with signature algorithm and expiry
description: Inventories the edge certificates in every certificate pack of the zones a token can read, with hosts, issuer, signature algorithm, expiry and status, classified as classical public-key.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [cloudflare]
services: [ssl, zones]
tags: [cloudflare, ssl, zones, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-certificates]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, edge certificate, universal ssl, advanced certificate, certificate pack, signature algorithm, ECDSA, RSA, certificate expiry, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of cloudflare edge certificates
  - which cloudflare certificates are signed with rsa
  - list cloudflare certificate packs and their signature algorithms
  - when do my cloudflare edge certificates expire
  - which cloudflare zones serve ecdsa signed certificates
auth: [CLOUDFLARE_API_TOKEN]
params: []
outputs:
  - name: provider
    type: string
    description: Always cloudflare; lets results stack with other families
  - name: asset_type
    type: string
    description: Always certificate, the CycloneDX CBOM asset type for certificates
  - name: asset_id
    type: string
    description: Certificate id within the pack
  - name: location
    type: string
    description: Zone name
  - name: subject_name
    type: string
    description: Hosts the certificate pack covers, as a JSON list
  - name: issuer_name
    type: string
    description: Issuer of the certificate as reported, for example GoogleTrustServices or LetsEncrypt
  - name: signature_algorithm_raw
    type: string
    description: Signature type of the certificate exactly as reported, for example ECDSAWithSHA256 or SHA256WithRSA
  - name: signature_algorithm
    type: string
    description: Algorithm family of the signature the issuer put on the certificate - EC or RSA; null when the signature type is not recognised. Not the certificate's own key type
  - name: not_valid_after
    type: string
    description: Expiry of the certificate in UTC
  - name: state
    type: string
    description: Status of the certificate, for example active
  - name: certificate_pack_id
    type: string
    description: Id of the certificate pack the certificate belongs to
  - name: certificate_pack_type
    type: string
    description: Pack type, for example universal or advanced
  - name: certificate_authority
    type: string
    description: Certificate authority of the pack, for example google or lets_encrypt
  - name: validity_days
    type: integer
    description: Validity period of the pack's certificates in days
  - name: crypto_class
    type: string
    description: classical-public-key when the signature type is a recognised RSA or ECDSA one; review when it is null or not recognised
  - name: cnsa_suite
    type: string
    description: Always review; Cloudflare reports the signature type but not the key size or curve
cost:
  fan_out: none
  expensive: false
  notes: One zones list call plus one certificate packs call per zone
related:
  - cloudflare/zones/tls-settings-crypto-inventory
  - cloudflare/dns/dnssec-crypto-inventory
  - aws/acm/certificates-crypto-inventory
---

Inventories the edge certificates Cloudflare serves to visitors, one row per
certificate in each certificate pack of each zone the token can read. A pack
can hold more than one certificate for the same hosts, for example an ECDSA
and an RSA one; each is returned with its issuer, signature type and expiry.

## Query

```sql
SELECT
'cloudflare' as provider,
'certificate' as asset_type,
json_extract(c.value, '$.id') as asset_id,
z.name as location,
p.hosts as subject_name,
json_extract(c.value, '$.issuer') as issuer_name,
json_extract(c.value, '$.signature') as signature_algorithm_raw,
CASE
WHEN json_extract(c.value, '$.signature') = 'SHA256WithRSA' OR json_extract(c.value, '$.signature') = 'SHA1WithRSA' THEN 'RSA'
WHEN json_extract(c.value, '$.signature') = 'ECDSAWithSHA256' OR json_extract(c.value, '$.signature') = 'ECDSAWithSHA384' THEN 'EC'
ELSE NULL END as signature_algorithm,
json_extract(c.value, '$.expires_on') as not_valid_after,
json_extract(c.value, '$.status') as state,
p.id as certificate_pack_id,
p.type as certificate_pack_type,
p.certificate_authority,
p.validity_days,
CASE
WHEN json_extract(c.value, '$.signature') = 'SHA256WithRSA' OR json_extract(c.value, '$.signature') = 'SHA1WithRSA' OR json_extract(c.value, '$.signature') = 'ECDSAWithSHA256' OR json_extract(c.value, '$.signature') = 'ECDSAWithSHA384' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
'review' as cnsa_suite
FROM cloudflare.zones.zones z
INNER JOIN cloudflare.ssl.certificate_packs p ON p.zone_id = z.id,
json_each(p.certificates) c;
```

## Notes

The query joins the zone list to each zone's certificate packs and expands the
certificates array of each pack with json_each, so a pack with two
certificates yields two rows. The only algorithm Cloudflare reports per
certificate is its signature type, so signature_algorithm_raw and
signature_algorithm describe the signature the issuer put on the certificate;
the certificate's own key type, size and curve are not reported. crypto_class
describes that signature too, where aws/acm/certificates-crypto-inventory
describes the certificate's own key, so read the two apart when results are
stacked. It is classical-public-key for the four RSA and ECDSA signature types
this entry recognises (ECDSAWithSHA256, ECDSAWithSHA384, SHA256WithRSA and
SHA1WithRSA), so each is in scope for post-quantum migration, and a null or
unrecognised type returns review, never a passing value. cnsa_suite is review
on every row: the appendix tables of the NSA Cybersecurity Advisory Immediate
Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0, December 2026)
list algorithms by parameter (ECDSA on P-384, RSA of 3072 bits or more), which
a signature type alone does not settle. The hash in the signature type is
reported and not judged. A zone the token cannot read this data for answers
403, which is logged to stderr while the zone is left out of the result with a
clean exit, so compare the zones returned with the zone list before treating
the result as complete. Not visible here: custom certificates uploaded to the
zone (a different resource), client certificates and mutual TLS, origin CA
certificates and whatever certificate the origin itself presents, keyless SSL
keys, and certificates for hostnames served through Cloudflare for SaaS. Live
verification covered 21 certificates across seven zones (ECDSAWithSHA256,
ECDSAWithSHA384 and SHA256WithRSA). Verified with stackql v1.2.1028 and
cloudflare provider v26.07.00424.
