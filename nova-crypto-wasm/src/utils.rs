use sha2::{Sha256, Digest};
use zeroize::Zeroize;

pub fn bytes_to_hex(bytes: &[u8]) -> String {
    hex::encode(bytes)
}

pub fn hex_to_bytes(h: &str) -> Result<Vec<u8>, hex::FromHexError> {
    hex::decode(h)
}

pub fn sha256_hash(data: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hasher.finalize().into()
}

pub fn sha256_concat(a: &[u8], b: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(a);
    hasher.update(b);
    hasher.finalize().into()
}

pub fn zeroize_vec(v: &mut Vec<u8>) {
    v.zeroize();
}

pub fn zeroize_array<const N: usize>(a: &mut [u8; N]) {
    a.zeroize();
}
