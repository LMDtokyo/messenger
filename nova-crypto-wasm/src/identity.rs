use ed25519_dalek::{SigningKey, VerifyingKey, Signer, Signature};
use sha2::Sha256;
use pbkdf2::pbkdf2_hmac;
use zeroize::ZeroizeOnDrop;
use bip39::{Mnemonic, Language, MnemonicType};

use crate::utils;

#[derive(ZeroizeOnDrop)]
pub struct IdentityKeyPair {
    #[zeroize(skip)]
    pub verifying_key: VerifyingKey,
    secret_seed: [u8; 32],
}

pub struct DeriveResult {
    pub public_key: [u8; 32],
    pub fingerprint: String,
}

impl IdentityKeyPair {
    pub fn from_seed_phrase(seed_phrase: &str) -> Self {
        let mut seed = [0u8; 32];
        pbkdf2_hmac::<Sha256>(
            seed_phrase.as_bytes(),
            b"mnemonic",
            2048,
            &mut seed,
        );
        let signing_key = SigningKey::from_bytes(&seed);
        let verifying_key = signing_key.verifying_key();
        Self { verifying_key, secret_seed: seed }
    }

    pub fn derive_result(&self) -> DeriveResult {
        let pub_bytes = self.verifying_key.to_bytes();
        let fingerprint = compute_fingerprint(&pub_bytes);
        DeriveResult { public_key: pub_bytes, fingerprint }
    }

    pub fn sign(&self, message: &[u8]) -> Signature {
        let signing_key = SigningKey::from_bytes(&self.secret_seed);
        signing_key.sign(message)
    }

    pub fn secret_seed(&self) -> &[u8; 32] {
        &self.secret_seed
    }

    pub fn public_key_bytes(&self) -> [u8; 32] {
        self.verifying_key.to_bytes()
    }
}

pub fn compute_fingerprint(public_key: &[u8; 32]) -> String {
    let hash = utils::sha256_hash(public_key);
    utils::bytes_to_hex(&hash)
}

pub fn generate_mnemonic_phrase() -> String {
    let mnemonic = Mnemonic::new(MnemonicType::Words24, Language::English);
    mnemonic.phrase().to_string()
}

pub fn validate_mnemonic_phrase(phrase: &str) -> bool {
    Mnemonic::validate(phrase, Language::English).is_ok()
}

pub fn word_suggestions(prefix: &str, limit: usize) -> Vec<String> {
    if prefix.len() < 2 {
        return Vec::new();
    }
    let lower = prefix.to_lowercase();
    let wordlist = Language::English.wordlist();
    let mut results = Vec::new();
    for i in 0..2048 {
        let word = wordlist.get_word(i.into());
        if word.starts_with(lower.as_str()) {
            results.push(word.to_string());
            if results.len() >= limit {
                break;
            }
        }
    }
    results
}
