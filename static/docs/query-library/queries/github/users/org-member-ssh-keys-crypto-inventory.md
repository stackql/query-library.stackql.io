---
title: GitHub organization member SSH key algorithms
description: Lists the public SSH authentication keys of every visible member of a GitHub organization with key type, curve or RSA size, age and last use, classified as classical public-key or needing review, plus CNSA suite listing.
verb: select
status: stable
last_verified: "2026-12-11"
providers: [github]
services: [users, orgs]
tags: [github, users, orgs, security, identity, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, crypto agility, ssh keys, ed25519, ecdsa, rsa, key age, CNSA 2.0, CBOM, developer credentials]
intent_keywords:
  - crypto inventory of github ssh keys
  - what ssh key types do my github org members use
  - which github members still use rsa ssh keys
  - list ssh keys for github organization members
  - which ssh keys are not post-quantum
  - how old are the ssh keys in my github org
auth: [STACKQL_GITHUB_USERNAME, STACKQL_GITHUB_PASSWORD]
params:
  - name: org
    type: identifier
    required: true
    description: GitHub organization login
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
    description: GitHub id of the SSH key
  - name: owner
    type: string
    description: Login of the member the key belongs to
  - name: algorithm_raw
    type: string
    description: SSH key type exactly as it prefixes the public key, for example ssh-ed25519 or ssh-rsa
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA, DSA, EdDSA or EC; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA modulus size in bits (2048, 3072 or 4096) derived from the public key; null for other key types and for an RSA key of any other size
  - name: elliptic_curve
    type: string
    description: Curve for ECDSA and Ed25519 keys (P-256, P-384, P-521, Ed25519); null otherwise
  - name: creation_date
    type: string
    description: When the key was added to the account
  - name: last_used
    type: string
    description: When the key was last used to authenticate; null if never
  - name: crypto_class
    type: string
    description: classical-public-key for the recognised SSH key types, review for a null or unrecognised type
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 or not-listed against the NSA advisory appendix tables; review when the type or RSA size cannot be determined
cost:
  fan_out: none
  expensive: false
  notes: One members list call plus one keys call per member; a large organization is one request per member against the API rate limit
related:
  - github/orgs/org-security-settings-cis
  - github/repos/org-repos-list
  - aws/kms/keys-crypto-inventory
  - github/repos/deploy-keys-crypto-inventory
  - github/users/org-member-ssh-signing-keys-crypto-inventory
---

Lists the SSH authentication keys registered by the members of a GitHub
organization, one row per key, with the key type, the curve or RSA size, when
the key was added and when it was last used. Use it as the identity-key part
of a control-plane cryptographic inventory, or to find long-lived keys. It
reports the key types in use and does not assess the strength of any
algorithm.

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
k.created_at as creation_date,
k.last_used,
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
INNER JOIN github.users.keys k ON k.username = m.login
WHERE m.org = '{{org}}';
```

## Notes

The join makes one members list call for the organization and then one
public keys call per member, so a large organization costs one request per
member. The keys endpoint is public and returns only verified SSH
authentication keys with their id, public key, creation time and last use;
key titles are not exposed to other users. The members list shows concealed
members only when the token belongs to an organization member, so run it as
a member for a complete result. The API does not state a key's type or size,
so both are read from the public key string: the type is the prefix before
the first space, and an RSA modulus size is derived from the length of the
encoded key (372, 544 and 716 base64 characters for 2048, 3072 and 4096 bits
with the standard exponent 65537), measured up to the first space so a
trailing comment does not matter. An RSA key of any other length keeps a null
parameter_set_identifier and a cnsa_suite of review. The two classification
columns answer different questions and should not be merged. crypto_class is classical-public-key for every
key type GitHub documents (RSA, ECDSA, Ed25519 and their security key
variants), so all of them are in scope for post-quantum migration; a type
this entry does not recognise returns review, never a passing value. The
ssh-dss prefix is recognised in case an old key is still listed, although
GitHub has not supported DSA keys since March 2022. cnsa_suite says only whether the
algorithm and parameter are listed in the appendix of the NSA Cybersecurity
Advisory Immediate Actions to Push Toward Post-Quantum (PP-26-4956, version
1.0, December 2026): ECDSA on P-384 and RSA of 3072 bits or more are in
Table II (CNSA 1.0), and the other recognised types are not-listed. The
advisory names DSA, EdDSA and elliptic curves other than P-384 or P-521
among its examples to check for. P-521 is not-listed because neither table
names it. Not visible here: SSH signing keys and GPG keys (separate
resources), deploy keys (per repository), SSH certificate authorities,
personal access tokens, keys of outside collaborators, and whether a member
holds the matching private key on a hardware token or on disk. Live
verification covered three ed25519 keys and one RSA 4096 key; the other RSA
sizes and the ECDSA branches were checked offline against generated keys.
Verified with stackql v1.2.1028 and github provider v26.08.00448. An empty result
means no visible member has a verified SSH key.
