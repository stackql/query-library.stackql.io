---
title: SSH signing key algorithms for organization members
description: Inventories the public SSH signing keys of every visible member of an organization with key type, RSA size derived from the public key and creation time, classified as classical public-key with a CNSA suite listing.
verb: select
status: draft
providers: [github]
services: [users, orgs]
tags: [github, users, orgs, security, identity, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, ssh signing key, commit signing, signed commits, RSA, ed25519, ecdsa, organization members, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of github commit signing keys
  - which members sign commits with rsa keys
  - list ssh signing keys for my github org
  - what key types do my org members use to sign commits
  - which github signing keys are not post-quantum
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: org
    type: identifier
    required: true
    description: Organization whose members' SSH signing keys are inventoried
    example: stackql
outputs:
  - name: provider
    type: string
    description: Always github; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: SSH signing key id
  - name: owner
    type: string
    description: Login of the member who owns the key
  - name: algorithm_raw
    type: string
    description: Key type prefix of the public key, for example ssh-ed25519, ssh-rsa or ecdsa-sha2-nistp256
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA, DSA, EdDSA or EC; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA modulus size in bits (2048, 3072 or 4096) derived from the public key; null for other key types and for an RSA key of any other size
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve and Edwards keys (P-256, P-384, P-521, Ed25519); null otherwise
  - name: title
    type: string
    description: Title given to the signing key
  - name: creation_date
    type: string
    description: Time the key was added in UTC
  - name: crypto_class
    type: string
    description: classical-public-key for every recognised SSH key type; review when the key type is not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072 or 4096 and ECDSA P-384, not-listed for the other recognised types; review when the type or RSA size cannot be determined
cost:
  fan_out: none
  expensive: false
  notes: One members list call for the organization plus one signing keys call per member
related:
  - github/users/org-member-ssh-keys-crypto-inventory
  - github/repos/deploy-keys-crypto-inventory
  - github/orgs/org-security-settings-cis
---

Inventories the SSH keys the members of one organization have registered for
signing commits and tags. A signing key vouches for the origin of code, so its
algorithm belongs in a cryptographic inventory next to the keys used for
authentication. Each key returns the type read from its public key, then two
separate classifications: classical public-key or not, and its listing in the
CNSA tables published with the NSA advisory of December 2026.

## Query

```sql
SELECT
'github' as provider,
'related-crypto-material' as asset_type,
k.id as asset_id,
m.login as owner,
substr(k.key, 1, instr(k.key, ' ') - 1) as algorithm_raw,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' THEN 'RSA'
WHEN substr(k.key, 1, 8) = 'ssh-dss ' THEN 'DSA'
WHEN substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'EdDSA'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 373 THEN '2048'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 545 THEN '3072'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 717 THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' THEN 'Ed25519'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'P-256'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'P-384'
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' THEN 'P-521'
ELSE NULL END as elliptic_curve,
k.title,
k.created_at as creation_date,
CASE
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' OR substr(k.key, 1, 8) = 'ssh-dss ' OR substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN substr(k.key, 1, 20) = 'ecdsa-sha2-nistp384 ' THEN 'cnsa-1.0'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND (instr(substr(k.key, 9) || ' ', ' ') = 545 OR instr(substr(k.key, 9) || ' ', ' ') = 717) THEN 'cnsa-1.0'
WHEN substr(k.key, 1, 8) = 'ssh-rsa ' AND instr(substr(k.key, 9) || ' ', ' ') = 373 THEN 'not-listed'
WHEN substr(k.key, 1, 8) = 'ssh-dss ' OR substr(k.key, 1, 12) = 'ssh-ed25519 ' OR substr(k.key, 1, 27) = 'sk-ssh-ed25519@openssh.com ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp256 ' OR substr(k.key, 1, 20) = 'ecdsa-sha2-nistp521 ' OR substr(k.key, 1, 35) = 'sk-ecdsa-sha2-nistp256@openssh.com ' THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM github.orgs.members m
INNER JOIN github.users.ssh_signing_keys k ON k.username = m.login
WHERE m.org = '{{org}}';
```

## Notes

The join makes one members list call for the organization and then one signing
keys call per member, so a large organization costs one request per member.
The members list shows concealed members only when the token belongs to an
organization member, so run it as a member for a complete result. The API does
not state a key's type or size, so both are read from the public key string:
the type is the prefix before the first space, and an RSA modulus size is
derived from the length of the encoded key (372, 544 and 716 base64 characters
for 2048, 3072 and 4096 bits with the standard exponent 65537), measured up to
the first space so a trailing comment does not matter. An RSA key of any other
length keeps a null parameter_set_identifier and a cnsa_suite of review. The
two verdict columns answer different questions and should not be merged.
crypto_class is classical-public-key for every key type GitHub documents (RSA,
ECDSA, Ed25519 and their security key variants), so all of them are in scope
for post-quantum migration; a type this entry does not recognise returns
review, never a passing value. cnsa_suite says only whether the algorithm and
parameter are listed in the appendix of the NSA Cybersecurity Advisory
Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version 1.0,
December 2026): Table I, CNSA 2.0, lists ML-KEM-1024, ML-DSA-87 and AES-256;
Table II, CNSA 1.0, lists ECDH and ECDSA on P-384 and RSA with a 3072-bit
minimum modulus; anything else is not-listed. So ECDSA on P-384 and RSA of
3072 bits or more are cnsa-1.0 and the other recognised types are not-listed;
the advisory names DSA, EdDSA and elliptic curves other than P-384 or P-521
among its examples to check for, and P-521 is not-listed because neither table
names it. Not visible here: GPG signing keys, for which the provider returns
no algorithm field; S/MIME signing certificates; SSH authentication keys (see
github/users/org-member-ssh-keys-crypto-inventory); whether a repository
requires signed commits; and where the private key is held. Status is draft:
the query executed cleanly with zero rows because no member of the
verification organization has an SSH signing key, so the key parsing was
checked offline against sample keys and against the member SSH keys entry,
which uses the same key format. Run with stackql v1.2.1028 and github provider
v26.08.00448.
