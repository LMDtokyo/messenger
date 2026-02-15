pub mod identity;
pub mod cipher;
pub mod signal;
pub mod zkp;
pub mod fractal;
pub mod utils;

use std::sync::Mutex;
use wasm_bindgen::prelude::*;

static IDENTITY: Mutex<Option<identity::IdentityKeyPair>> = Mutex::new(None);
static SESSIONS: Mutex<Option<signal::session::SessionManager>> = Mutex::new(None);
static ZKP_PK: Mutex<Option<zkp::rln::ProvingContext>> = Mutex::new(None);

fn get_sessions() -> std::sync::MutexGuard<'static, Option<signal::session::SessionManager>> {
    let mut lock = SESSIONS.lock().unwrap();
    if lock.is_none() {
        *lock = Some(signal::session::SessionManager::new());
    }
    lock
}

fn set_prop(obj: &js_sys::Object, key: &str, val: &JsValue) {
    js_sys::Reflect::set(obj, &key.into(), val).unwrap();
}

#[wasm_bindgen(start)]
pub fn wasm_init() {
    console_error_panic_hook::set_once();
}

#[wasm_bindgen]
pub fn generate_mnemonic() -> Result<String, JsError> {
    Ok(identity::generate_mnemonic_phrase())
}

#[wasm_bindgen]
pub fn validate_mnemonic(phrase: &str) -> bool {
    identity::validate_mnemonic_phrase(phrase)
}

#[wasm_bindgen]
pub fn get_word_suggestions(prefix: &str, limit: usize) -> Result<JsValue, JsError> {
    let words = identity::word_suggestions(prefix, limit);
    Ok(serde_wasm_bindgen::to_value(&words)?)
}

#[wasm_bindgen]
pub fn derive_keys(seed_phrase: &str) -> Result<JsValue, JsError> {
    let kp = identity::IdentityKeyPair::from_seed_phrase(seed_phrase);
    let result = kp.derive_result();
    let mut lock = IDENTITY.lock().unwrap();
    *lock = Some(kp);

    let obj = js_sys::Object::new();
    set_prop(&obj, "publicKey", &js_sys::Uint8Array::from(&result.public_key[..]).into());
    set_prop(&obj, "fingerprint", &result.fingerprint.into());
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn get_public_key() -> Result<JsValue, JsError> {
    let lock = IDENTITY.lock().unwrap();
    let obj = js_sys::Object::new();
    match lock.as_ref() {
        Some(kp) => {
            let result = kp.derive_result();
            set_prop(&obj, "publicKey", &js_sys::Uint8Array::from(&result.public_key[..]).into());
            set_prop(&obj, "fingerprint", &result.fingerprint.into());
        }
        None => {
            set_prop(&obj, "publicKey", &JsValue::NULL);
            set_prop(&obj, "fingerprint", &JsValue::NULL);
        }
    }
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn sign(message: &[u8]) -> Result<Vec<u8>, JsError> {
    let lock = IDENTITY.lock().unwrap();
    let kp = lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;
    let sig = kp.sign(message);
    Ok(sig.to_bytes().to_vec())
}

#[wasm_bindgen]
pub fn clear_keys() {
    let mut lock = IDENTITY.lock().unwrap();
    *lock = None;
}

#[wasm_bindgen]
pub fn encrypt(plaintext: &[u8], recipient_pub_key: &[u8]) -> Result<JsValue, JsError> {
    let lock = IDENTITY.lock().unwrap();
    let kp = lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;
    let result = cipher::encrypt_legacy(kp.secret_seed(), recipient_pub_key, plaintext)
        .map_err(|e| JsError::new(&e.to_string()))?;

    let obj = js_sys::Object::new();
    set_prop(&obj, "ciphertext", &js_sys::Uint8Array::from(&result.ciphertext[..]).into());
    set_prop(&obj, "nonce", &js_sys::Uint8Array::from(&result.nonce[..]).into());
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn decrypt(ciphertext: &[u8], sender_pub_key: &[u8]) -> Result<Vec<u8>, JsError> {
    let lock = IDENTITY.lock().unwrap();
    let kp = lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;
    cipher::decrypt_legacy(kp.secret_seed(), sender_pub_key, ciphertext)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn compute_pow(nonce: &[u8], difficulty: u32) -> u64 {
    cipher::compute_pow(nonce, difficulty)
}

#[wasm_bindgen]
pub fn generate_prekey_bundle() -> Result<JsValue, JsError> {
    let id_lock = IDENTITY.lock().unwrap();
    let kp = id_lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    let bundle = mgr.generate_prekey_bundle(kp);
    Ok(serde_wasm_bindgen::to_value(&bundle)?)
}

#[wasm_bindgen]
pub fn x3dh_initiate(
    their_identity_key: &[u8],
    their_signed_prekey: &[u8],
    their_signed_prekey_sig: &[u8],
    their_one_time_prekey: Option<Vec<u8>>,
) -> Result<JsValue, JsError> {
    let id_lock = IDENTITY.lock().unwrap();
    let kp = id_lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;

    if their_identity_key.len() != 32 || their_signed_prekey.len() != 32 || their_signed_prekey_sig.len() != 64 {
        return Err(JsError::new("invalid key lengths"));
    }
    let mut sig_bytes = [0u8; 64];
    sig_bytes.copy_from_slice(their_signed_prekey_sig);
    let mut spk_pub = [0u8; 32];
    spk_pub.copy_from_slice(their_signed_prekey);

    let spk = signal::keys::SignedPreKey { key_id: 1, public_key: spk_pub, signature: sig_bytes };
    let otp: Option<[u8; 32]> = their_one_time_prekey.as_ref().and_then(|v| {
        if v.len() == 32 { let mut a = [0u8; 32]; a.copy_from_slice(v); Some(a) } else { None }
    });

    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    let mut their_id = [0u8; 32];
    their_id.copy_from_slice(their_identity_key);
    let (session_id, eph_pub) = mgr.initiate_session(kp, &their_id, &spk, otp.as_ref())
        .map_err(|e| JsError::new(&e.to_string()))?;

    let obj = js_sys::Object::new();
    set_prop(&obj, "sessionId", &session_id.into());
    set_prop(&obj, "ephemeralPub", &js_sys::Uint8Array::from(&eph_pub[..]).into());
    set_prop(&obj, "usedOneTimePrekey", &otp.is_some().into());
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn x3dh_respond(
    their_identity_key: &[u8],
    their_ephemeral_key: &[u8],
    used_one_time_prekey_id: Option<u32>,
) -> Result<String, JsError> {
    let id_lock = IDENTITY.lock().unwrap();
    let kp = id_lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;

    if their_identity_key.len() != 32 || their_ephemeral_key.len() != 32 {
        return Err(JsError::new("invalid key lengths"));
    }
    let mut their_id = [0u8; 32];
    their_id.copy_from_slice(their_identity_key);
    let mut their_eph = [0u8; 32];
    their_eph.copy_from_slice(their_ephemeral_key);

    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.respond_to_session(kp, &their_id, &their_eph, used_one_time_prekey_id)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn signal_encrypt(session_id: &str, plaintext: &[u8]) -> Result<JsValue, JsError> {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    let (header, ct) = mgr.encrypt(session_id, plaintext)
        .map_err(|e| JsError::new(&e.to_string()))?;

    let obj = js_sys::Object::new();
    set_prop(&obj, "header", &js_sys::Uint8Array::from(&header[..]).into());
    set_prop(&obj, "ciphertext", &js_sys::Uint8Array::from(&ct[..]).into());
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn signal_decrypt(session_id: &str, header: &[u8], ciphertext: &[u8]) -> Result<Vec<u8>, JsError> {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.decrypt(session_id, header, ciphertext)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn export_session(session_id: &str, export_key: &[u8]) -> Result<Vec<u8>, JsError> {
    let sessions = get_sessions();
    let mgr = sessions.as_ref().unwrap();
    mgr.export_session(session_id, export_key)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn import_session(encrypted_data: &[u8], import_key: &[u8]) -> Result<String, JsError> {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.import_session(encrypted_data, import_key)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn list_sessions() -> Result<JsValue, JsError> {
    let sessions = get_sessions();
    let mgr = sessions.as_ref().unwrap();
    Ok(serde_wasm_bindgen::to_value(&mgr.list_sessions())?)
}

#[wasm_bindgen]
pub fn delete_session(session_id: &str) -> bool {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.delete_session(session_id)
}

#[wasm_bindgen]
pub fn zkp_load_proving_key(pk_bytes: &[u8]) -> Result<(), JsError> {
    let ctx = zkp::rln::ProvingContext::from_bytes(pk_bytes)
        .map_err(|e| JsError::new(&e.to_string()))?;
    let mut lock = ZKP_PK.lock().unwrap();
    *lock = Some(ctx);
    Ok(())
}

#[wasm_bindgen]
pub fn zkp_generate_proof(
    identity_secret: &[u8],
    epoch_id: i64,
    counter: u64,
    rate_limit: u64,
) -> Result<JsValue, JsError> {
    let lock = ZKP_PK.lock().unwrap();
    let ctx = lock.as_ref().ok_or_else(|| JsError::new("proving key not loaded"))?;
    let result = zkp::rln::generate_proof(ctx, identity_secret, epoch_id, counter, rate_limit)
        .map_err(|e| JsError::new(&e.to_string()))?;

    let obj = js_sys::Object::new();
    set_prop(&obj, "proofData", &js_sys::Uint8Array::from(&result.proof_data[..]).into());
    set_prop(&obj, "nullifier", &js_sys::Uint8Array::from(&result.nullifier[..]).into());
    Ok(obj.into())
}

#[wasm_bindgen]
pub fn zkp_compute_nullifier(identity_secret: &[u8], epoch_id: i64) -> Vec<u8> {
    zkp::rln::compute_nullifier(identity_secret, epoch_id)
}

#[wasm_bindgen]
pub fn init_self_session() -> Result<String, JsError> {
    let id_lock = IDENTITY.lock().unwrap();
    let kp = id_lock.as_ref().ok_or_else(|| JsError::new("keys not derived"))?;
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.init_self_session(kp).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn drain_skipped_keys(session_id: &str) -> Result<Vec<u8>, JsError> {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.drain_skipped_keys(session_id).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn load_skipped_keys(session_id: &str, data: &[u8]) -> Result<(), JsError> {
    let mut sessions = get_sessions();
    let mgr = sessions.as_mut().unwrap();
    mgr.load_skipped_keys(session_id, data).map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn pack_message(plaintext: &[u8], marks: &[u8]) -> Vec<u8> { cipher::pack_payload(plaintext, marks) }
#[wasm_bindgen]
pub fn unpack_message(data: &[u8]) -> Result<JsValue, JsError> {
    let (pt, m) = cipher::unpack_payload(data).map_err(|e| JsError::new(&e.to_string()))?;
    let o = js_sys::Object::new();
    set_prop(&o, "plaintext", &js_sys::Uint8Array::from(&pt[..]).into());
    set_prop(&o, "marks", &js_sys::Uint8Array::from(&m[..]).into());
    Ok(o.into())
}
#[wasm_bindgen]
pub fn srtp_protect(session_key: &[u8], packet: &[u8], ssrc: u32) -> Result<Vec<u8>, JsError> {
    cipher::srtp_protect(session_key, packet, ssrc)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn srtp_unprotect(session_key: &[u8], protected_pkt: &[u8]) -> Result<Vec<u8>, JsError> {
    cipher::srtp_unprotect(session_key, protected_pkt)
        .map_err(|e| JsError::new(&e.to_string()))
}

#[wasm_bindgen]
pub fn generate_fractal_avatar(fingerprint: &str, size: u32) -> Vec<u8> {
    fractal::generate_avatar(fingerprint, size)
}
