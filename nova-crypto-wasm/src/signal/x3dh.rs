use x25519_dalek::PublicKey as X25519PublicKey;
use ed25519_dalek::VerifyingKey;
use hkdf::Hkdf;
use sha2::{Sha256, Sha512, Digest};
use zeroize::Zeroize;

use super::keys::{DhKeyPair, SignedPreKey};

const X3DH_INFO: &[u8] = b"NovaX3DH";
const FF_BYTES: [u8; 32] = [0xFF; 32];

pub struct X3dhInitResult {
    pub session_root_key: [u8; 32],
    pub ephemeral_public: [u8; 32],
    pub used_one_time_prekey: bool,
    pub their_signed_prekey_pub: [u8; 32],
}

pub fn x3dh_initiate(
    our_identity_ed_secret: &[u8; 32],
    their_identity_ed_pub: &[u8; 32],
    their_signed_prekey: &SignedPreKey,
    their_one_time_prekey_pub: Option<&[u8; 32]>,
) -> Result<X3dhInitResult, X3dhError> {
    let their_verifying = VerifyingKey::from_bytes(their_identity_ed_pub)
        .map_err(|_| X3dhError::InvalidIdentityKey)?;
    if !their_signed_prekey.verify(&their_verifying) {
        return Err(X3dhError::InvalidSignedPreKey);
    }

    let our_identity_x25519 = ed25519_to_x25519_private(our_identity_ed_secret);
    let their_identity_x25519 = ed25519_pub_to_x25519(their_identity_ed_pub);
    let their_spk = X25519PublicKey::from(their_signed_prekey.public_key);

    let ephemeral = DhKeyPair::generate();

    let mut dh1 = our_identity_x25519.dh(&their_spk);
    let mut dh2 = ephemeral.dh(&their_identity_x25519);
    let mut dh3 = ephemeral.dh(&their_spk);

    let mut ikm = Vec::with_capacity(32 + 32 * 4);
    ikm.extend_from_slice(&FF_BYTES);
    ikm.extend_from_slice(&dh1);
    ikm.extend_from_slice(&dh2);
    ikm.extend_from_slice(&dh3);

    let used_otp = if let Some(otp_pub) = their_one_time_prekey_pub {
        let otp_key = X25519PublicKey::from(*otp_pub);
        let mut dh4 = ephemeral.dh(&otp_key);
        ikm.extend_from_slice(&dh4);
        dh4.zeroize();
        true
    } else {
        false
    };

    dh1.zeroize();
    dh2.zeroize();
    dh3.zeroize();

    let mut root_key = [0u8; 32];
    let hk = Hkdf::<Sha256>::new(None, &ikm);
    hk.expand(X3DH_INFO, &mut root_key)
        .map_err(|_| X3dhError::HkdfFailed)?;
    ikm.zeroize();

    Ok(X3dhInitResult {
        session_root_key: root_key,
        ephemeral_public: ephemeral.public_bytes(),
        used_one_time_prekey: used_otp,
        their_signed_prekey_pub: their_signed_prekey.public_key,
    })
}

pub fn x3dh_respond(
    our_identity_ed_secret: &[u8; 32],
    our_signed_prekey: &DhKeyPair,
    our_one_time_prekey: Option<&DhKeyPair>,
    their_identity_ed_pub: &[u8; 32],
    their_ephemeral_pub: &[u8; 32],
) -> Result<[u8; 32], X3dhError> {
    let their_identity_x25519 = ed25519_pub_to_x25519(their_identity_ed_pub);
    let our_identity_x25519 = ed25519_to_x25519_private(our_identity_ed_secret);
    let their_eph = X25519PublicKey::from(*their_ephemeral_pub);

    let mut dh1 = our_signed_prekey.dh(&their_identity_x25519);
    let mut dh2 = our_identity_x25519.dh(&their_eph);
    let mut dh3 = our_signed_prekey.dh(&their_eph);

    let mut ikm = Vec::with_capacity(32 + 32 * 4);
    ikm.extend_from_slice(&FF_BYTES);
    ikm.extend_from_slice(&dh1);
    ikm.extend_from_slice(&dh2);
    ikm.extend_from_slice(&dh3);

    if let Some(otp) = our_one_time_prekey {
        let mut dh4 = otp.dh(&their_eph);
        ikm.extend_from_slice(&dh4);
        dh4.zeroize();
    }

    dh1.zeroize();
    dh2.zeroize();
    dh3.zeroize();

    let mut root_key = [0u8; 32];
    let hk = Hkdf::<Sha256>::new(None, &ikm);
    hk.expand(X3DH_INFO, &mut root_key)
        .map_err(|_| X3dhError::HkdfFailed)?;
    ikm.zeroize();

    Ok(root_key)
}

fn ed25519_to_x25519_private(ed_secret: &[u8; 32]) -> DhKeyPair {
    let hash = Sha512::digest(ed_secret);
    let mut x_secret = [0u8; 32];
    x_secret.copy_from_slice(&hash[..32]);
    x_secret[0] &= 248;
    x_secret[31] &= 127;
    x_secret[31] |= 64;
    let pair = DhKeyPair::from_secret_bytes(&x_secret);
    x_secret.zeroize();
    pair
}

fn ed25519_pub_to_x25519(ed_pub: &[u8; 32]) -> X25519PublicKey {
    use curve25519_dalek::edwards::CompressedEdwardsY;
    let compressed = CompressedEdwardsY(*ed_pub);
    let point = compressed.decompress().expect("valid ed25519 public key");
    let montgomery = point.to_montgomery();
    X25519PublicKey::from(montgomery.to_bytes())
}

#[derive(Debug)]
pub enum X3dhError {
    InvalidIdentityKey,
    InvalidSignedPreKey,
    HkdfFailed,
}

impl std::fmt::Display for X3dhError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidIdentityKey => write!(f, "invalid identity key"),
            Self::InvalidSignedPreKey => write!(f, "invalid signed prekey"),
            Self::HkdfFailed => write!(f, "HKDF expansion failed"),
        }
    }
}
