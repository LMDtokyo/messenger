use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use x25519_dalek::PublicKey as X25519PublicKey;
use serde::{Serialize, Deserialize};
use zeroize::{Zeroize, ZeroizeOnDrop};

use super::keys::DhKeyPair;
use crate::cipher;

const MAX_SKIP: u32 = 1000;
const RATCHET_INFO: &[u8] = b"NovaRatchet";

type HmacSha256 = Hmac<Sha256>;

#[derive(Serialize, Deserialize, Clone)]
pub struct MessageHeader {
    pub dh_public: [u8; 32],
    pub prev_chain_len: u32,
    pub message_num: u32,
}

impl MessageHeader {
    pub fn serialize(&self) -> Vec<u8> {
        let mut buf = Vec::with_capacity(40);
        buf.extend_from_slice(&self.dh_public);
        buf.extend_from_slice(&self.prev_chain_len.to_be_bytes());
        buf.extend_from_slice(&self.message_num.to_be_bytes());
        buf
    }

    pub fn deserialize(data: &[u8]) -> Result<Self, RatchetError> {
        if data.len() < 40 {
            return Err(RatchetError::InvalidHeader);
        }
        let mut dh_public = [0u8; 32];
        dh_public.copy_from_slice(&data[..32]);
        let prev_chain_len = u32::from_be_bytes(data[32..36].try_into().unwrap());
        let message_num = u32::from_be_bytes(data[36..40].try_into().unwrap());
        Ok(Self { dh_public, prev_chain_len, message_num })
    }
}

#[derive(Serialize, Deserialize, Clone)]
struct DhKeySer {
    secret: [u8; 32],
    public: [u8; 32],
}

#[derive(Serialize, Deserialize, Clone)]
pub(crate) struct SkippedKey {
    pub(crate) ratchet_pub: [u8; 32],
    pub(crate) message_num: u32,
    pub(crate) message_key: [u8; 32],
}

#[derive(Serialize, Deserialize, ZeroizeOnDrop)]
pub struct RatchetState {
    #[zeroize(skip)]
    dh_self: Option<DhKeySer>,
    #[zeroize(skip)]
    dh_remote: Option<[u8; 32]>,
    root_key: [u8; 32],
    chain_key_send: Option<[u8; 32]>,
    chain_key_recv: Option<[u8; 32]>,
    send_n: u32,
    recv_n: u32,
    prev_send_n: u32,
    #[zeroize(skip)]
    skipped: Vec<SkippedKey>,
}

impl RatchetState {
    pub fn init_alice(root_key: [u8; 32], their_ratchet_pub: &[u8; 32]) -> Self {
        let dh_self = DhKeyPair::generate();
        let dh_remote = X25519PublicKey::from(*their_ratchet_pub);
        let mut dh_output = dh_self.dh(&dh_remote);
        let (new_root, chain_key_send) = kdf_rk(&root_key, &dh_output);
        dh_output.zeroize();

        Self {
            dh_self: Some(DhKeySer {
                secret: dh_self.secret_bytes(),
                public: dh_self.public_bytes(),
            }),
            dh_remote: Some(*their_ratchet_pub),
            root_key: new_root,
            chain_key_send: Some(chain_key_send),
            chain_key_recv: None,
            send_n: 0,
            recv_n: 0,
            prev_send_n: 0,
            skipped: Vec::new(),
        }
    }

    pub fn init_self(seed: [u8; 32]) -> Self {
        let dh = DhKeyPair::generate();
        let dh_pub_hash = crate::utils::sha256_hash(&dh.public_bytes());
        let (root_key, chain_key) = kdf_rk(&seed, &dh_pub_hash);
        Self {
            dh_self: Some(DhKeySer { secret: dh.secret_bytes(), public: dh.public_bytes() }),
            dh_remote: Some(dh.public_bytes()),
            root_key,
            chain_key_send: Some(chain_key),
            chain_key_recv: Some(chain_key),
            send_n: 0, recv_n: 0, prev_send_n: 0,
            skipped: Vec::new(),
        }
    }

    pub fn init_bob(root_key: [u8; 32], our_signed_prekey: &DhKeyPair) -> Self {
        Self {
            dh_self: Some(DhKeySer {
                secret: our_signed_prekey.secret_bytes(),
                public: our_signed_prekey.public_bytes(),
            }),
            dh_remote: None,
            root_key,
            chain_key_send: None,
            chain_key_recv: None,
            send_n: 0,
            recv_n: 0,
            prev_send_n: 0,
            skipped: Vec::new(),
        }
    }

    pub fn encrypt(&mut self, plaintext: &[u8]) -> Result<(MessageHeader, Vec<u8>), RatchetError> {
        let ck = self.chain_key_send.as_ref().ok_or(RatchetError::NoSendingChain)?;
        let dh = self.dh_self.as_ref().ok_or(RatchetError::NoRatchetKey)?;

        let (new_ck, msg_key) = kdf_ck(ck);
        self.chain_key_send = Some(new_ck);

        let header = MessageHeader {
            dh_public: dh.public,
            prev_chain_len: self.prev_send_n,
            message_num: self.send_n,
        };
        self.send_n += 1;

        let ad = header.serialize();
        let padded = cipher::pad_message(plaintext);
        let ciphertext = cipher::aead_encrypt(&msg_key, &padded, &ad)
            .map_err(|_| RatchetError::CryptoFailed)?;
        Ok((header, ciphertext))
    }

    pub fn decrypt(
        &mut self,
        header: &MessageHeader,
        ciphertext: &[u8],
    ) -> Result<Vec<u8>, RatchetError> {
        if let Some(plaintext) = self.try_skipped_keys(header, ciphertext)? {
            return Ok(plaintext);
        }

        let need_ratchet = self.dh_remote.map_or(true, |r| r != header.dh_public);
        if need_ratchet {
            self.skip_messages(header.prev_chain_len)?;
            self.dh_ratchet(&header.dh_public);
        }

        self.skip_messages(header.message_num)?;

        let ck = self.chain_key_recv.as_ref().ok_or(RatchetError::NoReceivingChain)?;
        let (new_ck, msg_key) = kdf_ck(ck);
        self.chain_key_recv = Some(new_ck);
        self.recv_n += 1;

        let ad = header.serialize();
        let padded = cipher::aead_decrypt(&msg_key, ciphertext, &ad)
            .map_err(|_| RatchetError::DecryptFailed)?;
        cipher::unpad_message(&padded).map_err(|_| RatchetError::DecryptFailed)
    }

    fn dh_ratchet(&mut self, their_new_pub: &[u8; 32]) {
        self.prev_send_n = self.send_n;
        self.send_n = 0;
        self.recv_n = 0;
        self.dh_remote = Some(*their_new_pub);

        let their_pub = X25519PublicKey::from(*their_new_pub);
        let dh_self = self.dh_self.as_ref().unwrap();
        let dh_pair = DhKeyPair::from_secret_bytes(&dh_self.secret);
        let mut dh_out = dh_pair.dh(&their_pub);
        let (rk, ck_recv) = kdf_rk(&self.root_key, &dh_out);
        dh_out.zeroize();
        self.root_key = rk;
        self.chain_key_recv = Some(ck_recv);

        let new_dh = DhKeyPair::generate();
        let mut dh_out2 = new_dh.dh(&their_pub);
        let (rk2, ck_send) = kdf_rk(&self.root_key, &dh_out2);
        dh_out2.zeroize();
        self.root_key = rk2;
        self.chain_key_send = Some(ck_send);
        self.dh_self = Some(DhKeySer {
            secret: new_dh.secret_bytes(),
            public: new_dh.public_bytes(),
        });
    }

    fn skip_messages(&mut self, until: u32) -> Result<(), RatchetError> {
        if until > self.recv_n + MAX_SKIP {
            return Err(RatchetError::TooManySkipped);
        }
        if let Some(ck) = &self.chain_key_recv {
            let dh_remote = self.dh_remote.unwrap_or([0; 32]);
            let mut ck = *ck;
            for n in self.recv_n..until {
                let (new_ck, mk) = kdf_ck(&ck);
                self.skipped.push(SkippedKey {
                    ratchet_pub: dh_remote,
                    message_num: n,
                    message_key: mk,
                });
                ck = new_ck;
            }
            self.chain_key_recv = Some(ck);
        }
        Ok(())
    }

    pub(crate) fn take_skipped(&mut self) -> Vec<SkippedKey> {
        std::mem::take(&mut self.skipped)
    }

    pub(crate) fn put_skipped(&mut self, keys: Vec<SkippedKey>) {
        self.skipped.extend(keys);
    }

    fn try_skipped_keys(
        &mut self,
        header: &MessageHeader,
        ciphertext: &[u8],
    ) -> Result<Option<Vec<u8>>, RatchetError> {
        let idx = self.skipped.iter().position(|s|
            s.ratchet_pub == header.dh_public && s.message_num == header.message_num
        );
        if let Some(idx) = idx {
            let sk = self.skipped.remove(idx);
            let ad = header.serialize();
            let padded = cipher::aead_decrypt(&sk.message_key, ciphertext, &ad)
                .map_err(|_| RatchetError::DecryptFailed)?;
            let pt = cipher::unpad_message(&padded).map_err(|_| RatchetError::DecryptFailed)?;
            return Ok(Some(pt));
        }
        Ok(None)
    }
}

fn kdf_rk(root_key: &[u8; 32], dh_output: &[u8; 32]) -> ([u8; 32], [u8; 32]) {
    let hk = Hkdf::<Sha256>::new(Some(root_key), dh_output);
    let mut output = [0u8; 64];
    hk.expand(RATCHET_INFO, &mut output).expect("valid length");
    let mut rk = [0u8; 32];
    let mut ck = [0u8; 32];
    rk.copy_from_slice(&output[..32]);
    ck.copy_from_slice(&output[32..]);
    output.zeroize();
    (rk, ck)
}

fn kdf_ck(chain_key: &[u8; 32]) -> ([u8; 32], [u8; 32]) {
    let mut mac1 = HmacSha256::new_from_slice(chain_key).expect("valid key");
    mac1.update(&[0x01]);
    let mk: [u8; 32] = mac1.finalize().into_bytes().into();

    let mut mac2 = HmacSha256::new_from_slice(chain_key).expect("valid key");
    mac2.update(&[0x02]);
    let ck: [u8; 32] = mac2.finalize().into_bytes().into();

    (ck, mk)
}

#[derive(Debug)]
pub enum RatchetError {
    NoSendingChain,
    NoReceivingChain,
    NoRatchetKey,
    TooManySkipped,
    CryptoFailed,
    DecryptFailed,
    InvalidHeader,
}

impl std::fmt::Display for RatchetError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::NoSendingChain => write!(f, "no sending chain"),
            Self::NoReceivingChain => write!(f, "no receiving chain"),
            Self::NoRatchetKey => write!(f, "no ratchet key"),
            Self::TooManySkipped => write!(f, "too many skipped messages"),
            Self::CryptoFailed => write!(f, "crypto operation failed"),
            Self::DecryptFailed => write!(f, "decryption failed"),
            Self::InvalidHeader => write!(f, "invalid message header"),
        }
    }
}
