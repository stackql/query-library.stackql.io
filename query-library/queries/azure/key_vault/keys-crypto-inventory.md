---
title: Key Vault key types and sizes for cryptographic inventory
description: Inventories the keys in one Azure key vault with key type, RSA size or elliptic curve, permitted operations and attributes, classified as classical public-key with a CNSA suite listing.
verb: select
status: draft
providers: [azure]
services: [key_vault]
tags: [azure, key_vault, security, cspm, compliance, encryption, inventory, crypto-inventory, crypto-keys]
keywords: [post-quantum, pqc, quantum-safe, quantum-resistant, harvest now decrypt later, crypto agility, key vault, key type, kty, RSA, elliptic curve, hsm keys, asymmetric keys, CNSA 2.0, CBOM, cryptographic bill of materials]
intent_keywords:
  - crypto inventory of azure key vault keys
  - which key vault keys are rsa 2048
  - list azure key vault key types and sizes
  - which azure keys are not post-quantum
  - cnsa check for azure key vault keys
  - post-quantum readiness inventory for azure
auth: [AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET]
permissions: ["Microsoft.KeyVault/vaults/keys/read"]
params:
  - name: subscription_id
    type: string
    required: true
    pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
    description: Subscription that holds the key vault
    example: 00000000-0000-0000-0000-000000000000
  - name: resource_group_name
    type: string
    required: true
    description: Resource group of the key vault
    example: my-resource-group
  - name: vault_name
    type: string
    required: true
    description: Name of the key vault whose keys are inventoried
    example: my-key-vault
outputs:
  - name: provider
    type: string
    description: Always azure; lets results stack with other families
  - name: asset_type
    type: string
    description: Always related-crypto-material, the CycloneDX CBOM asset type for keys
  - name: asset_id
    type: string
    description: Resource id of the key
  - name: location
    type: string
    description: Azure region of the key vault
  - name: name
    type: string
    description: Key name
  - name: algorithm_raw
    type: string
    description: Key type exactly as reported - RSA, RSA-HSM, EC or EC-HSM
  - name: algorithm
    type: string
    description: Normalised algorithm - RSA or EC; null when the key type is not recognised
  - name: parameter_set_identifier
    type: string
    description: RSA key size in bits (2048, 3072 or 4096); null for elliptic curve keys and for any other size
  - name: elliptic_curve
    type: string
    description: Curve for elliptic curve keys (P-256, P-384, P-521, secp256k1); null otherwise
  - name: key_usage
    type: string
    description: Permitted key operations, as returned
  - name: attributes
    type: string
    description: Key attributes as returned, including enabled, created, not-before and expiry times
  - name: key_uri
    type: string
    description: Data-plane URI of the key
  - name: crypto_class
    type: string
    description: classical-public-key for RSA and elliptic curve key types; review when the key type is null or not recognised
  - name: cnsa_suite
    type: string
    description: cnsa-1.0 for RSA 3072, RSA 4096 and P-384, not-listed for RSA 2048, P-256, P-521 and secp256k1; review when the type, size or curve is null or not recognised
cost:
  fan_out: none
  expensive: false
  notes: One keys list call for the vault, paginated
related:
  - azure/key_vault/vaults-recoverable-cis
  - aws/kms/keys-crypto-inventory
  - google/cloudkms/crypto-keys-crypto-inventory
---

Inventories the keys in a single Azure key vault through the management plane.
Each key returns the key type Key Vault reports next to a normalised
algorithm, size and curve, then two separate classifications: whether the key
is classical public-key cryptography, and whether its algorithm and parameter
appear in the CNSA tables published with the NSA advisory of December 2026.

## Query

```sql
SELECT
'azure' as provider,
'related-crypto-material' as asset_type,
id as asset_id,
location,
name,
kty as algorithm_raw,
CASE
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') THEN 'RSA'
WHEN (kty = 'EC' OR kty = 'EC-HSM') THEN 'EC'
ELSE NULL END as algorithm,
CASE
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') AND key_size = 2048 THEN '2048'
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') AND key_size = 3072 THEN '3072'
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') AND key_size = 4096 THEN '4096'
ELSE NULL END as parameter_set_identifier,
CASE
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND curve_name = 'P-256' THEN 'P-256'
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND curve_name = 'P-384' THEN 'P-384'
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND curve_name = 'P-521' THEN 'P-521'
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND curve_name = 'P-256K' THEN 'secp256k1'
ELSE NULL END as elliptic_curve,
key_ops as key_usage,
attributes,
key_uri,
CASE
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') OR (kty = 'EC' OR kty = 'EC-HSM') THEN 'classical-public-key'
ELSE 'review' END as crypto_class,
CASE
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') AND (key_size = 3072 OR key_size = 4096) THEN 'cnsa-1.0'
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND curve_name = 'P-384' THEN 'cnsa-1.0'
WHEN (kty = 'RSA' OR kty = 'RSA-HSM') AND key_size = 2048 THEN 'not-listed'
WHEN (kty = 'EC' OR kty = 'EC-HSM') AND (curve_name = 'P-256' OR curve_name = 'P-521' OR curve_name = 'P-256K') THEN 'not-listed'
ELSE 'review' END as cnsa_suite
FROM azure.key_vault.keys
WHERE subscription_id = '{{subscription_id}}'
AND resource_group_name = '{{resource_group_name}}'
AND vault_name = '{{vault_name}}';
```

## Notes

Keys are listed per vault, so this is a query for one vault; list the vaults
of a subscription first (azure.key_vault.vaults) and run it for each. The two
verdict columns answer different questions and should not be merged.
crypto_class is classical-public-key for the four key types the provider
schema names for vault keys (RSA, RSA-HSM, EC and EC-HSM), so every key is in
scope for post-quantum migration whatever its size; a null or unrecognised key
type returns review and a null algorithm, never a passing value. cnsa_suite
says only whether the algorithm and parameter are listed in the appendix of
the NSA Cybersecurity Advisory Immediate Actions to Push Toward Post-Quantum
(PP-26-4956, version 1.0, December 2026): Table I, CNSA 2.0, lists
ML-KEM-1024, ML-DSA-87 and AES-256; Table II, CNSA 1.0, lists ECDH and ECDSA
on P-384 and RSA with a 3072-bit minimum modulus; anything else is not-listed.
So RSA of 3072 or 4096 bits and EC on P-384 are cnsa-1.0, and RSA 2048, P-256,
P-521 and P-256K (secp256k1) are not-listed; P-521 is not-listed because
neither table names it. A key whose size or curve is missing from the list
response, or is a value this entry does not list, is review. Not visible here:
keys in a Managed HSM, including symmetric oct keys (a different resource,
azure.key_vault.managed_hsm_keys); older versions of each key; secrets and
certificates held in the vault, whose key material this call does not
describe; how imported key material was generated; and any key on a host or
inside an application. Status is draft: there are no Azure credentials in the
verification environment, so the query was planned by stackql, which resolved
every selected column against the provider schema, but stopped at
authentication and has never been executed; the values the CASE branches on
come from the provider schema. Written against stackql v1.2.1028 and azure
provider v26.07.00420.
