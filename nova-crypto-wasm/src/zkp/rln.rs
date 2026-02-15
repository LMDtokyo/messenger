use ark_bn254::{Bn254, Fr};
use ark_ff::PrimeField;
use ark_groth16::{Groth16, ProvingKey};
use ark_serialize::{CanonicalSerialize, CanonicalDeserialize};
use ark_snark::SNARK;

use super::circuit::RlnCircuit;
use super::mimc;

pub struct ProvingContext {
    pk: ProvingKey<Bn254>,
}

impl ProvingContext {
    pub fn from_bytes(pk_bytes: &[u8]) -> Result<Self, ZkpError> {
        let pk = ProvingKey::<Bn254>::deserialize_compressed(pk_bytes)
            .map_err(|_| ZkpError::InvalidProvingKey)?;
        Ok(Self { pk })
    }
}

pub struct RlnProofResult {
    pub proof_data: Vec<u8>,
    pub nullifier: Vec<u8>,
}

pub fn generate_proof(
    ctx: &ProvingContext,
    identity_secret_bytes: &[u8],
    epoch_id: i64,
    counter: u64,
    rate_limit: u64,
) -> Result<RlnProofResult, ZkpError> {
    let identity_secret = Fr::from_le_bytes_mod_order(identity_secret_bytes);
    let epoch_id_fr = Fr::from(epoch_id as u64);
    let counter_fr = Fr::from(counter);
    let rate_limit_fr = Fr::from(rate_limit);

    let nullifier = mimc::mimc_hash(&[identity_secret, epoch_id_fr]);

    let circuit = RlnCircuit {
        nullifier: Some(nullifier),
        epoch_id: Some(epoch_id_fr),
        identity_secret: Some(identity_secret),
        counter: Some(counter_fr),
        rate_limit: Some(rate_limit_fr),
    };

    let mut rng = ark_std::rand::thread_rng();
    let proof = Groth16::<Bn254>::prove(&ctx.pk, circuit, &mut rng)
        .map_err(|_| ZkpError::ProvingFailed)?;

    let mut proof_bytes = Vec::new();
    proof.serialize_compressed(&mut proof_bytes)
        .map_err(|_| ZkpError::SerializeFailed)?;

    let nullifier_bytes = nullifier_to_bytes(nullifier);

    Ok(RlnProofResult { proof_data: proof_bytes, nullifier: nullifier_bytes })
}

pub fn compute_nullifier(identity_secret_bytes: &[u8], epoch_id: i64) -> Vec<u8> {
    let identity_secret = Fr::from_le_bytes_mod_order(identity_secret_bytes);
    let epoch_id_fr = Fr::from(epoch_id as u64);
    let nullifier = mimc::mimc_hash(&[identity_secret, epoch_id_fr]);
    nullifier_to_bytes(nullifier)
}

fn nullifier_to_bytes(nullifier: Fr) -> Vec<u8> {
    let mut bytes = Vec::new();
    nullifier.serialize_compressed(&mut bytes).expect("serialize Fr");
    bytes
}

#[derive(Debug)]
pub enum ZkpError {
    InvalidProvingKey,
    ProvingFailed,
    SerializeFailed,
}

impl std::fmt::Display for ZkpError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidProvingKey => write!(f, "invalid proving key"),
            Self::ProvingFailed => write!(f, "proof generation failed"),
            Self::SerializeFailed => write!(f, "proof serialization failed"),
        }
    }
}
