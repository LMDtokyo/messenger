use std::collections::HashMap;
use sha2::{Sha256, Digest};
use serde::{Serialize, Deserialize};

use super::ratchet::{RatchetState, MessageHeader, SkippedKey};
use super::keys::{DhKeyPair, LocalPreKeys, SignedPreKey, OneTimePreKey, PreKeyBundle};
use super::x3dh;
use crate::identity::IdentityKeyPair;
use crate::cipher;

#[derive(Serialize, Deserialize)]
pub struct Session {
    pub session_id: String,
    pub their_identity_pub: [u8; 32],
    pub ratchet: RatchetState,
    pub created_at: u64,
}

pub struct SessionManager {
    sessions: HashMap<String, Session>,
    local_prekeys: Option<LocalPreKeys>,
}

impl SessionManager {
    pub fn new() -> Self {
        Self { sessions: HashMap::new(), local_prekeys: None }
    }

    pub fn generate_prekey_bundle(&mut self, identity: &IdentityKeyPair) -> PreKeyBundle {
        let signing_key = ed25519_dalek::SigningKey::from_bytes(identity.secret_seed());
        let (spk, spk_dh) = SignedPreKey::generate(1, &signing_key);

        let mut otps = Vec::with_capacity(10);
        let mut otp_dhs = Vec::with_capacity(10);
        for i in 0..10u32 {
            let dh = DhKeyPair::generate();
            otps.push(OneTimePreKey { key_id: i + 1, public_key: dh.public_bytes() });
            otp_dhs.push((i + 1, dh));
        }

        self.local_prekeys = Some(LocalPreKeys {
            signed_prekey: spk_dh,
            signed_prekey_id: 1,
            one_time_prekeys: otp_dhs,
        });

        PreKeyBundle {
            identity_key: identity.public_key_bytes(),
            signed_prekey: spk,
            one_time_prekeys: otps,
        }
    }

    pub fn initiate_session(
        &mut self,
        identity: &IdentityKeyPair,
        their_identity_pub: &[u8; 32],
        their_signed_prekey: &SignedPreKey,
        their_otp_pub: Option<&[u8; 32]>,
    ) -> Result<(String, [u8; 32]), SessionError> {
        let result = x3dh::x3dh_initiate(
            identity.secret_seed(),
            their_identity_pub,
            their_signed_prekey,
            their_otp_pub,
        ).map_err(|e| SessionError::X3dhFailed(e.to_string()))?;

        let ratchet = RatchetState::init_alice(
            result.session_root_key,
            &result.their_signed_prekey_pub,
        );

        let session_id = generate_session_id(
            &identity.public_key_bytes(),
            their_identity_pub,
        );

        let session = Session {
            session_id: session_id.clone(),
            their_identity_pub: *their_identity_pub,
            ratchet,
            created_at: js_sys::Date::now() as u64,
        };

        self.sessions.insert(session_id.clone(), session);
        Ok((session_id, result.ephemeral_public))
    }

    pub fn respond_to_session(
        &mut self,
        identity: &IdentityKeyPair,
        their_identity_pub: &[u8; 32],
        their_ephemeral_pub: &[u8; 32],
        used_otp_id: Option<u32>,
    ) -> Result<String, SessionError> {
        let prekeys = self.local_prekeys.as_mut().ok_or(SessionError::NoPreKeys)?;
        let otp = used_otp_id.and_then(|id| prekeys.take_one_time_prekey(id));

        let root_key = x3dh::x3dh_respond(
            identity.secret_seed(),
            &prekeys.signed_prekey,
            otp.as_ref(),
            their_identity_pub,
            their_ephemeral_pub,
        ).map_err(|e| SessionError::X3dhFailed(e.to_string()))?;

        let ratchet = RatchetState::init_bob(root_key, &prekeys.signed_prekey);
        let session_id = generate_session_id(their_identity_pub, &identity.public_key_bytes());

        let session = Session {
            session_id: session_id.clone(),
            their_identity_pub: *their_identity_pub,
            ratchet,
            created_at: js_sys::Date::now() as u64,
        };

        self.sessions.insert(session_id.clone(), session);
        Ok(session_id)
    }

    pub fn encrypt(
        &mut self,
        session_id: &str,
        plaintext: &[u8],
    ) -> Result<(Vec<u8>, Vec<u8>), SessionError> {
        let session = self.sessions.get_mut(session_id)
            .ok_or(SessionError::SessionNotFound)?;
        let (header, ct) = session.ratchet.encrypt(plaintext)
            .map_err(|e| SessionError::EncryptFailed(e.to_string()))?;
        Ok((header.serialize(), ct))
    }

    pub fn decrypt(
        &mut self,
        session_id: &str,
        header_bytes: &[u8],
        ciphertext: &[u8],
    ) -> Result<Vec<u8>, SessionError> {
        let session = self.sessions.get_mut(session_id)
            .ok_or(SessionError::SessionNotFound)?;
        let header = MessageHeader::deserialize(header_bytes)
            .map_err(|e| SessionError::DecryptFailed(e.to_string()))?;
        session.ratchet.decrypt(&header, ciphertext)
            .map_err(|e| SessionError::DecryptFailed(e.to_string()))
    }

    pub fn export_session(&self, session_id: &str, export_key: &[u8]) -> Result<Vec<u8>, SessionError> {
        let session = self.sessions.get(session_id)
            .ok_or(SessionError::SessionNotFound)?;
        let serialized = serde_json::to_vec(session)
            .map_err(|_| SessionError::SerializeFailed)?;
        let key = crate::utils::sha256_hash(export_key);
        cipher::aead_encrypt(&key, &serialized, b"nova-session-export")
            .map_err(|_| SessionError::EncryptFailed("export encrypt failed".into()))
    }

    pub fn import_session(&mut self, encrypted: &[u8], import_key: &[u8]) -> Result<String, SessionError> {
        let key = crate::utils::sha256_hash(import_key);
        let plaintext = cipher::aead_decrypt(&key, encrypted, b"nova-session-export")
            .map_err(|_| SessionError::DecryptFailed("import decrypt failed".into()))?;
        let session: Session = serde_json::from_slice(&plaintext)
            .map_err(|_| SessionError::DeserializeFailed)?;
        let id = session.session_id.clone();
        self.sessions.insert(id.clone(), session);
        Ok(id)
    }

    pub fn list_sessions(&self) -> Vec<String> {
        self.sessions.keys().cloned().collect()
    }

    pub fn delete_session(&mut self, session_id: &str) -> bool {
        self.sessions.remove(session_id).is_some()
    }

    pub fn init_self_session(&mut self, identity: &IdentityKeyPair) -> Result<String, SessionError> {
        let session_id = format!("self_{}", hex::encode(&identity.public_key_bytes()[..8]));
        if self.sessions.contains_key(&session_id) {
            return Ok(session_id);
        }
        let seed = crate::utils::sha256_concat(identity.secret_seed(), b"nova-self-session");
        let ratchet = RatchetState::init_self(seed);
        let session = Session {
            session_id: session_id.clone(),
            their_identity_pub: identity.public_key_bytes(),
            ratchet,
            created_at: js_sys::Date::now() as u64,
        };
        self.sessions.insert(session_id.clone(), session);
        Ok(session_id)
    }

    pub fn drain_skipped_keys(&mut self, session_id: &str) -> Result<Vec<u8>, SessionError> {
        let session = self.sessions.get_mut(session_id)
            .ok_or(SessionError::SessionNotFound)?;
        let keys = session.ratchet.take_skipped();
        if keys.is_empty() { return Ok(Vec::new()); }
        let serialized = serde_json::to_vec(&keys)
            .map_err(|_| SessionError::SerializeFailed)?;
        let enc_key = crate::utils::sha256_hash(session_id.as_bytes());
        cipher::aead_encrypt(&enc_key, &serialized, b"nova-skipped")
            .map_err(|_| SessionError::EncryptFailed("skipped encrypt failed".into()))
    }

    pub fn load_skipped_keys(&mut self, session_id: &str, data: &[u8]) -> Result<(), SessionError> {
        if data.is_empty() { return Ok(()); }
        let session = self.sessions.get_mut(session_id)
            .ok_or(SessionError::SessionNotFound)?;
        let enc_key = crate::utils::sha256_hash(session_id.as_bytes());
        let serialized = cipher::aead_decrypt(&enc_key, data, b"nova-skipped")
            .map_err(|_| SessionError::DecryptFailed("skipped decrypt failed".into()))?;
        let keys: Vec<SkippedKey> = serde_json::from_slice(&serialized)
            .map_err(|_| SessionError::DeserializeFailed)?;
        session.ratchet.put_skipped(keys);
        Ok(())
    }
}

fn generate_session_id(a_pub: &[u8; 32], b_pub: &[u8; 32]) -> String {
    let (first, second) = if a_pub < b_pub { (a_pub, b_pub) } else { (b_pub, a_pub) };
    let mut hasher = Sha256::new();
    hasher.update(first);
    hasher.update(second);
    hex::encode(hasher.finalize())
}

#[derive(Debug)]
pub enum SessionError {
    SessionNotFound,
    X3dhFailed(String),
    NoPreKeys,
    EncryptFailed(String),
    DecryptFailed(String),
    SerializeFailed,
    DeserializeFailed,
}

impl std::fmt::Display for SessionError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::SessionNotFound => write!(f, "session not found"),
            Self::X3dhFailed(e) => write!(f, "X3DH failed: {e}"),
            Self::NoPreKeys => write!(f, "no prekeys available"),
            Self::EncryptFailed(e) => write!(f, "encrypt failed: {e}"),
            Self::DecryptFailed(e) => write!(f, "decrypt failed: {e}"),
            Self::SerializeFailed => write!(f, "serialize failed"),
            Self::DeserializeFailed => write!(f, "deserialize failed"),
        }
    }
}
