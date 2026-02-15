use x25519_dalek::{StaticSecret, PublicKey as X25519PublicKey};
use ed25519_dalek::{SigningKey, Signature, Signer, Verifier, VerifyingKey};
use rand_core::OsRng;
use serde::{Serialize, Deserialize, Serializer, Deserializer};
use zeroize::ZeroizeOnDrop;

mod sig_serde {
    use super::*;

    pub fn serialize<S: Serializer>(bytes: &[u8; 64], s: S) -> Result<S::Ok, S::Error> {
        hex::encode(bytes).serialize(s)
    }

    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<[u8; 64], D::Error> {
        let h = String::deserialize(d)?;
        let v = hex::decode(&h).map_err(serde::de::Error::custom)?;
        let mut arr = [0u8; 64];
        if v.len() != 64 {
            return Err(serde::de::Error::custom("expected 64 bytes"));
        }
        arr.copy_from_slice(&v);
        Ok(arr)
    }
}

#[derive(ZeroizeOnDrop)]
pub struct DhKeyPair {
    #[zeroize(skip)]
    pub public: X25519PublicKey,
    secret: StaticSecret,
}

impl DhKeyPair {
    pub fn generate() -> Self {
        let secret = StaticSecret::random_from_rng(OsRng);
        let public = X25519PublicKey::from(&secret);
        Self { public, secret }
    }

    pub fn dh(&self, their_public: &X25519PublicKey) -> [u8; 32] {
        *self.secret.diffie_hellman(their_public).as_bytes()
    }

    pub fn from_secret_bytes(bytes: &[u8; 32]) -> Self {
        let secret = StaticSecret::from(*bytes);
        let public = X25519PublicKey::from(&secret);
        Self { public, secret }
    }

    pub fn secret_bytes(&self) -> [u8; 32] {
        self.secret.to_bytes()
    }

    pub fn public_bytes(&self) -> [u8; 32] {
        self.public.to_bytes()
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct SignedPreKey {
    pub key_id: u32,
    pub public_key: [u8; 32],
    #[serde(with = "sig_serde")]
    pub signature: [u8; 64],
}

impl SignedPreKey {
    pub fn generate(key_id: u32, identity_signing_key: &SigningKey) -> (Self, DhKeyPair) {
        let dh = DhKeyPair::generate();
        let pub_bytes = dh.public.to_bytes();
        let sig = identity_signing_key.sign(&pub_bytes);
        let spk = Self {
            key_id,
            public_key: pub_bytes,
            signature: sig.to_bytes(),
        };
        (spk, dh)
    }

    pub fn verify(&self, identity_verifying_key: &VerifyingKey) -> bool {
        let sig = match Signature::from_bytes(&self.signature) {
            s => s,
        };
        identity_verifying_key.verify(&self.public_key, &sig).is_ok()
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct OneTimePreKey {
    pub key_id: u32,
    pub public_key: [u8; 32],
}

#[derive(Serialize, Deserialize)]
pub struct PreKeyBundle {
    pub identity_key: [u8; 32],
    pub signed_prekey: SignedPreKey,
    pub one_time_prekeys: Vec<OneTimePreKey>,
}

pub struct LocalPreKeys {
    pub signed_prekey: DhKeyPair,
    pub signed_prekey_id: u32,
    pub one_time_prekeys: Vec<(u32, DhKeyPair)>,
}

impl LocalPreKeys {
    pub fn take_one_time_prekey(&mut self, key_id: u32) -> Option<DhKeyPair> {
        let idx = self.one_time_prekeys.iter().position(|(id, _)| *id == key_id)?;
        Some(self.one_time_prekeys.remove(idx).1)
    }
}
