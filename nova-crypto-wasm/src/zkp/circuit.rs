use ark_bn254::Fr;
use ark_relations::r1cs::{ConstraintSynthesizer, ConstraintSystemRef, SynthesisError};
use ark_r1cs_std::prelude::*;
use ark_r1cs_std::fields::fp::FpVar;

use super::mimc;

pub struct RlnCircuit {
    pub nullifier: Option<Fr>,
    pub epoch_id: Option<Fr>,
    pub identity_secret: Option<Fr>,
    pub counter: Option<Fr>,
    pub rate_limit: Option<Fr>,
}

impl ConstraintSynthesizer<Fr> for RlnCircuit {
    fn generate_constraints(self, cs: ConstraintSystemRef<Fr>) -> Result<(), SynthesisError> {
        let nullifier_var = FpVar::new_input(
            cs.clone(),
            || self.nullifier.ok_or(SynthesisError::AssignmentMissing),
        )?;
        let epoch_id_var = FpVar::new_input(
            cs.clone(),
            || self.epoch_id.ok_or(SynthesisError::AssignmentMissing),
        )?;

        let identity_secret_var = FpVar::new_witness(
            cs.clone(),
            || self.identity_secret.ok_or(SynthesisError::AssignmentMissing),
        )?;
        let counter_var = FpVar::new_witness(
            cs.clone(),
            || self.counter.ok_or(SynthesisError::AssignmentMissing),
        )?;
        let rate_limit_var = FpVar::new_witness(
            cs.clone(),
            || self.rate_limit.ok_or(SynthesisError::AssignmentMissing),
        )?;

        let diff = &rate_limit_var - &counter_var;
        let bits = diff.to_bits_le()?;
        for bit in bits.iter().skip(64) {
            bit.enforce_equal(&Boolean::FALSE)?;
        }

        let computed = mimc_hash_gadget(&identity_secret_var, &epoch_id_var)?;
        nullifier_var.enforce_equal(&computed)?;

        Ok(())
    }
}

fn mimc_hash_gadget(x1: &FpVar<Fr>, x2: &FpVar<Fr>) -> Result<FpVar<Fr>, SynthesisError> {
    let constants = mimc::round_constants();
    let mut state = FpVar::zero();

    let enc1 = mimc_encrypt_gadget(&state, x1, &constants)?;
    state = enc1 + x1 + &state;

    let enc2 = mimc_encrypt_gadget(&state, x2, &constants)?;
    state = enc2 + x2 + &state;

    Ok(state)
}

fn mimc_encrypt_gadget(
    key: &FpVar<Fr>,
    x: &FpVar<Fr>,
    constants: &[Fr],
) -> Result<FpVar<Fr>, SynthesisError> {
    let mut result = x.clone();
    for c in constants {
        let c_var = FpVar::Constant(*c);
        let t = &result + key + &c_var;
        let t2 = t.square()?;
        let t4 = t2.square()?;
        result = &t4 * &t;
    }
    Ok(&result + key)
}
