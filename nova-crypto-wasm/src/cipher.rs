use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use chacha20poly1305::aead::{Aead, KeyInit};
use rand_core::{OsRng, RngCore};
use sha2::{Sha256, Digest};

use crate::utils;

const PAD_BLOCK: usize = 128;

pub fn pad_message(plaintext: &[u8]) -> Vec<u8> {
    let padded_len = ((plaintext.len() + 1 + PAD_BLOCK - 1) / PAD_BLOCK) * PAD_BLOCK;
    let mut buf = Vec::with_capacity(padded_len);
    buf.extend_from_slice(plaintext);
    buf.push(0x80);
    buf.resize(padded_len, 0x00);
    buf
}

pub fn unpad_message(padded: &[u8]) -> Result<Vec<u8>, CipherError> {
    let idx = padded.iter().rposition(|&b| b == 0x80)
        .ok_or(CipherError::InvalidPadding)?;
    if padded[idx + 1..].iter().any(|&b| b != 0x00) {
        return Err(CipherError::InvalidPadding);
    }
    Ok(padded[..idx].to_vec())
}

pub struct EncryptResult {
    pub ciphertext: Vec<u8>,
    pub nonce: [u8; 24],
}

pub fn encrypt_legacy(
    private_key: &[u8; 32],
    recipient_pub_key: &[u8],
    plaintext: &[u8],
) -> Result<EncryptResult, CipherError> {
    let shared = utils::sha256_concat(private_key, recipient_pub_key);
    let nonce = generate_nonce();

    let cipher = XChaCha20Poly1305::new_from_slice(&shared)
        .map_err(|_| CipherError::InvalidKey)?;
    let xnonce = XNonce::from_slice(&nonce);
    let ciphertext = cipher
        .encrypt(xnonce, plaintext)
        .map_err(|_| CipherError::EncryptFailed)?;

    Ok(EncryptResult { ciphertext, nonce })
}

pub fn decrypt_legacy(
    private_key: &[u8; 32],
    sender_pub_key: &[u8],
    full_ciphertext: &[u8],
) -> Result<Vec<u8>, CipherError> {
    if full_ciphertext.len() < 24 {
        return Err(CipherError::CiphertextTooShort);
    }
    let nonce = &full_ciphertext[..24];
    let data = &full_ciphertext[24..];

    let shared = utils::sha256_concat(sender_pub_key, private_key);

    let cipher = XChaCha20Poly1305::new_from_slice(&shared)
        .map_err(|_| CipherError::InvalidKey)?;
    let xnonce = XNonce::from_slice(nonce);
    cipher
        .decrypt(xnonce, data)
        .map_err(|_| CipherError::DecryptFailed)
}

pub fn compute_pow(nonce: &[u8], difficulty: u32) -> u64 {
    let mut buf = Vec::with_capacity(nonce.len() + 8);
    buf.extend_from_slice(nonce);
    buf.extend_from_slice(&[0u8; 8]);
    let nonce_len = nonce.len();
    let mut counter: u64 = 0;

    loop {
        buf[nonce_len..].copy_from_slice(&counter.to_be_bytes());
        let hash = Sha256::digest(&buf);
        if count_leading_zero_bits(&hash) >= difficulty {
            return counter;
        }
        counter += 1;
    }
}

fn count_leading_zero_bits(data: &[u8]) -> u32 {
    let mut total = 0u32;
    for &b in data {
        if b == 0 {
            total += 8;
        } else {
            total += b.leading_zeros();
            break;
        }
    }
    total
}

fn generate_nonce() -> [u8; 24] {
    let mut nonce = [0u8; 24];
    OsRng.fill_bytes(&mut nonce);
    nonce
}

pub fn aead_encrypt(key: &[u8; 32], plaintext: &[u8], ad: &[u8]) -> Result<Vec<u8>, CipherError> {
    use chacha20poly1305::aead::Payload;
    let cipher = XChaCha20Poly1305::new_from_slice(key)
        .map_err(|_| CipherError::InvalidKey)?;
    let nonce = generate_nonce();
    let xnonce = XNonce::from_slice(&nonce);
    let payload = Payload { msg: plaintext, aad: ad };
    let ct = cipher
        .encrypt(xnonce, payload)
        .map_err(|_| CipherError::EncryptFailed)?;

    let mut result = Vec::with_capacity(24 + ct.len());
    result.extend_from_slice(&nonce);
    result.extend_from_slice(&ct);
    Ok(result)
}

pub fn aead_decrypt(key: &[u8; 32], ciphertext: &[u8], ad: &[u8]) -> Result<Vec<u8>, CipherError> {
    use chacha20poly1305::aead::Payload;
    if ciphertext.len() < 24 {
        return Err(CipherError::CiphertextTooShort);
    }
    let xnonce = XNonce::from_slice(&ciphertext[..24]);
    let data = &ciphertext[24..];
    let cipher = XChaCha20Poly1305::new_from_slice(key)
        .map_err(|_| CipherError::InvalidKey)?;
    let payload = Payload { msg: data, aad: ad };
    cipher
        .decrypt(xnonce, payload)
        .map_err(|_| CipherError::DecryptFailed)
}

pub fn srtp_protect(session_key: &[u8], packet: &[u8], ssrc: u32) -> Result<Vec<u8>, CipherError> {
    use aes_gcm::{Aes128Gcm, Nonce};
    use aes_gcm::aead::{Aead, KeyInit};

    if session_key.len() != 16 {
        return Err(CipherError::InvalidKey);
    }
    let cipher = Aes128Gcm::new_from_slice(session_key)
        .map_err(|_| CipherError::InvalidKey)?;
    let mut nonce_bytes = [0u8; 12];
    nonce_bytes[..4].copy_from_slice(&ssrc.to_be_bytes());
    OsRng.fill_bytes(&mut nonce_bytes[4..]);
    let nonce = Nonce::from_slice(&nonce_bytes);
    let ct = cipher.encrypt(nonce, packet)
        .map_err(|_| CipherError::EncryptFailed)?;
    let mut out = Vec::with_capacity(12 + ct.len());
    out.extend_from_slice(&nonce_bytes);
    out.extend_from_slice(&ct);
    Ok(out)
}

pub fn srtp_unprotect(session_key: &[u8], protected: &[u8]) -> Result<Vec<u8>, CipherError> {
    use aes_gcm::{Aes128Gcm, Nonce};
    use aes_gcm::aead::{Aead, KeyInit};

    if session_key.len() != 16 {
        return Err(CipherError::InvalidKey);
    }
    if protected.len() < 28 {
        return Err(CipherError::CiphertextTooShort);
    }
    let cipher = Aes128Gcm::new_from_slice(session_key)
        .map_err(|_| CipherError::InvalidKey)?;
    let nonce = Nonce::from_slice(&protected[..12]);
    cipher.decrypt(nonce, &protected[12..])
        .map_err(|_| CipherError::DecryptFailed)
}

pub fn pack_payload(plaintext: &[u8], marks: &[u8]) -> Vec<u8> {
    let marks_len = (marks.len() as u32).to_be_bytes();
    let mut buf = Vec::with_capacity(4 + marks.len() + plaintext.len());
    buf.extend_from_slice(&marks_len);
    buf.extend_from_slice(marks);
    buf.extend_from_slice(plaintext);
    buf
}

pub fn unpack_payload(data: &[u8]) -> Result<(Vec<u8>, Vec<u8>), CipherError> {
    if data.len() < 4 {
        return Err(CipherError::CiphertextTooShort);
    }
    let marks_len = u32::from_be_bytes([data[0], data[1], data[2], data[3]]) as usize;
    if data.len() < 4 + marks_len {
        return Err(CipherError::CiphertextTooShort);
    }
    let marks = data[4..4 + marks_len].to_vec();
    let plaintext = data[4 + marks_len..].to_vec();
    Ok((plaintext, marks))
}

#[derive(Debug)]
pub enum CipherError {
    InvalidKey,
    EncryptFailed,
    DecryptFailed,
    CiphertextTooShort,
    InvalidPadding,
}

impl std::fmt::Display for CipherError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidKey => write!(f, "invalid key"),
            Self::EncryptFailed => write!(f, "encryption failed"),
            Self::DecryptFailed => write!(f, "decryption failed"),
            Self::CiphertextTooShort => write!(f, "ciphertext too short"),
            Self::InvalidPadding => write!(f, "invalid padding"),
        }
    }
}
