use ark_bn254::Fr;
use ark_ff::{Field, PrimeField};

const NUM_ROUNDS: usize = 220;

pub fn round_constants() -> Vec<Fr> {
    use sha2::{Sha256, Digest};
    let mut constants = Vec::with_capacity(NUM_ROUNDS);
    let seed = b"seed";
    let mut h = Sha256::digest(seed);
    for _ in 0..NUM_ROUNDS {
        let mut bytes = [0u8; 32];
        bytes.copy_from_slice(&h);
        constants.push(Fr::from_le_bytes_mod_order(&bytes));
        h = Sha256::digest(&h);
    }
    constants
}

pub fn mimc_hash(inputs: &[Fr]) -> Fr {
    let constants = round_constants();
    let mut state = Fr::from(0u64);
    for input in inputs {
        let encrypted = mimc_encrypt(*input, state, &constants);
        state = encrypted + input + state;
    }
    state
}

fn mimc_encrypt(x: Fr, key: Fr, constants: &[Fr]) -> Fr {
    let mut result = x;
    for i in 0..NUM_ROUNDS {
        let t = result + key + constants[i];
        let t2 = t.square();
        let t4 = t2.square();
        result = t4 * t;
    }
    result + key
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mimc_deterministic() {
        let a = Fr::from(42u64);
        let b = Fr::from(100u64);
        let h1 = mimc_hash(&[a, b]);
        let h2 = mimc_hash(&[a, b]);
        assert_eq!(h1, h2);
    }

    #[test]
    fn test_mimc_different_inputs() {
        let h1 = mimc_hash(&[Fr::from(1u64), Fr::from(2u64)]);
        let h2 = mimc_hash(&[Fr::from(2u64), Fr::from(1u64)]);
        assert_ne!(h1, h2);
    }
}
